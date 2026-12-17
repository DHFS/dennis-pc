"""
AIDA64 Extreme 纯文本报告解析脚本。

用法：
    python3 scripts/parse-aida64.py <报告文件> <报告ID，如 2026-12-13>

输出：
    web/src/data/reports/<报告ID>.json

NOTE: 只提取工作台需要的字段，并主动丢弃序列号、MAC、UUID、产品 ID 等敏感信息，
      避免敏感数据进入前端打包产物。
"""
from __future__ import annotations

import json
import logging
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Optional

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger("parse-aida64")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = PROJECT_ROOT / "web" / "src" / "data" / "reports"

SECTION_RE = re.compile(r"^-{4,}\[ (.+?) \]-*$")
SUBSECTION_RE = re.compile(r"^\s{2}\[ (.+) \]$")
COLUMN_SPLIT_RE = re.compile(r"\s{2,}")
NUMBER_RE = re.compile(r"-?\d+(?:\.\d+)?")


def readReportText(path: Path) -> str:
    """
    读取报告文本。AIDA64 中文版默认导出 UTF-16 LE（带 BOM），也兼容 UTF-8。
    """
    raw = path.read_bytes()
    if raw.startswith(b"\xff\xfe") or raw.startswith(b"\xfe\xff"):
        text = raw.decode("utf-16")
    else:
        text = raw.decode("utf-8-sig", errors="replace")
    return text.replace("\r\n", "\n").replace("\r", "\n")


class Section:
    """
    一个报告大节（如「传感器」）。保存原始行，并提供 key-value 与表格两种读取方式。
    """

    def __init__(self, name: str) -> None:
        self.name = name
        self.lines: list[str] = []

    def rows(self) -> list[list[str]]:
        """按 2 个以上空格切分出每一行的列（跳过空行与子节标题）。"""
        result: list[list[str]] = []
        for line in self.lines:
            stripped = line.strip()
            if not stripped or SUBSECTION_RE.match(line):
                continue
            result.append(COLUMN_SPLIT_RE.split(stripped))
        return result

    def groups(self) -> dict[str, dict[str, str]]:
        """
        解析「组标题: / 键 值」结构，返回 {子节/组: {键: 值}}。
        同名键保留第一个值（AIDA64 中同组重复键极少，且第一个通常最重要）。
        """
        result: dict[str, dict[str, str]] = defaultdict(dict)
        subsection = ""
        group = ""
        for line in self.lines:
            subMatch = SUBSECTION_RE.match(line)
            if subMatch:
                subsection = subMatch.group(1)
                group = ""
                continue
            stripped = line.strip()
            if not stripped:
                continue
            parts = COLUMN_SPLIT_RE.split(stripped, maxsplit=1)
            if len(parts) == 1 and stripped.endswith(":"):
                group = stripped[:-1]
                continue
            key = parts[0]
            value = parts[1] if len(parts) > 1 else ""
            groupKey = f"{subsection}/{group}" if subsection else group
            result[groupKey].setdefault(key, value)
        return result

    def subsections(self) -> dict[str, list[str]]:
        """按 `[ 子节名 ]` 拆分原始行。"""
        result: dict[str, list[str]] = {}
        current: Optional[str] = None
        for line in self.lines:
            subMatch = SUBSECTION_RE.match(line)
            if subMatch:
                current = subMatch.group(1)
                result[current] = []
            elif current is not None:
                result[current].append(line)
        return result


def splitSections(text: str) -> dict[str, Section]:
    sections: dict[str, Section] = {}
    current: Optional[Section] = None
    for line in text.split("\n"):
        line = line.rstrip()
        match = SECTION_RE.match(line)
        if match:
            name = match.group(1).strip()
            current = Section(name)
            sections[name] = current
        elif current is not None:
            current.lines.append(line)
    return sections


def toNumber(value: Optional[str]) -> Optional[float]:
    if not value:
        return None
    match = NUMBER_RE.search(value.replace(",", ""))
    return float(match.group()) if match else None


def toGb(value: str) -> Optional[float]:
    """把 `205157 MB` / `1863 GB` 统一换算成 GB。"""
    number = toNumber(value)
    if number is None:
        return None
    if "TB" in value:
        return round(number * 1024, 1)
    if "MB" in value:
        return round(number / 1024, 1)
    return round(number, 1)


def findValue(groups: dict[str, dict[str, str]], key: str, groupContains: str = "") -> str:
    for groupName, items in groups.items():
        if groupContains and groupContains not in groupName:
            continue
        if key in items:
            return items[key]
    return ""


# ---------------------------------------------------------------------------
# 各模块提取
# ---------------------------------------------------------------------------


def parseMeta(sections: dict[str, Section]) -> dict[str, Any]:
    head = sections["AIDA64 Extreme"].groups().get("", {})
    osGroups = sections.get("操作系统", Section("")).groups()
    return {
        "aidaVersion": head.get("版本", ""),
        "reportDate": head.get("日期", ""),
        "reportTime": head.get("时间", ""),
        "computerName": head.get("计算机", ""),
        "os": findValue(osGroups, "操作系统名称"),
        "osVersion": findValue(osGroups, "操作系统版本"),
        "osInstallDate": findValue(osGroups, "操作系统安装日期"),
        "osLanguage": findValue(osGroups, "操作系统语言"),
    }


def parseCpu(sections: dict[str, Section]) -> dict[str, Any]:
    cpuGroups = sections["中央处理器(CPU)"].groups()
    ocGroups = sections["超频"].groups()
    cpu = cpuGroups.get("中央处理器(CPU)", {})
    physical = cpuGroups.get("CPU 物理信息", {})
    threadCount = len(cpuGroups.get("Multi CPU", {}))
    usage = [toNumber(v) or 0 for v in cpuGroups.get("CPU 使用率", {}).values()]
    fullName = cpu.get("处理器名称", "")
    multiplier = cpu.get("最低 / 最高 CPU 倍频", "")
    return {
        "name": fullName.split(",")[0].replace("OctalCore ", ""),
        "fullName": fullName,
        "codename": cpu.get("内部名称", ""),
        "stepping": cpu.get("制程步进", ""),
        "instructionSets": cpu.get("指令集", ""),
        "baseMHz": toNumber(cpu.get("原始频率")),
        "currentMHz": toNumber(findValue(ocGroups, "CPU 核心频率")),
        "reportedTurboMHz": toNumber(fullName.split(",")[1]) if "," in fullName else None,
        "multiplierRange": multiplier,
        "vid": findValue(ocGroups, "CPU VID"),
        "l1Code": cpu.get("L1 代码缓存", ""),
        "l1Data": cpu.get("L1 数据缓存", ""),
        "l2": cpu.get("L2 缓存", ""),
        "l3": cpu.get("L3 缓存", ""),
        "socket": physical.get("封装类型", ""),
        "process": physical.get("工艺技术", ""),
        "tdpW": toNumber(physical.get("典型功耗")),
        "threads": threadCount,
        "cores": threadCount // 2 if threadCount else None,
        "avgUsagePct": round(sum(usage) / len(usage), 1) if usage else None,
    }


def parseMotherboard(sections: dict[str, Section]) -> dict[str, Any]:
    board = sections["主板"].groups()
    bios = sections["BIOS"].groups()
    physical = board.get("主板物理信息", {})
    return {
        "name": findValue(board, "主板名称"),
        "chipset": physical.get("主板芯片组", ""),
        "socket": physical.get("CPU 插座(插槽)", ""),
        "formFactor": physical.get("形状特征", ""),
        "slots": physical.get("扩展插槽", ""),
        "memorySlots": physical.get("内存插槽", ""),
        "integrated": physical.get("主板集成设备", ""),
        "biosVersion": findValue(bios, "BIOS 版本"),
        "biosDate": findValue(bios, "系统 BIOS 日期"),
        "uefiBoot": findValue(bios, "UEFI 启动"),
        "secureBoot": findValue(bios, "安全启动"),
    }


def parseMemory(sections: dict[str, Section]) -> dict[str, Any]:
    mem = sections["内存"].groups()
    board = sections["主板"].groups()
    oc = sections["超频"].groups()
    physical = mem.get("物理内存", {})
    modules: list[dict[str, Any]] = []
    for name, lines in sections["SPD"].subsections().items():
        temp = Section(name)
        temp.lines = lines
        groups = temp.groups()
        module = groups.get("内存模块", {})
        modules.append(
            {
                "slot": name.split(":")[0],
                "name": module.get("模块名称", ""),
                "size": module.get("模块容量", ""),
                "type": module.get("存取类型", ""),
                "xmpSpeed": module.get("存取速度 (XMP)", ""),
                "jedecSpeed": module.get("存取速度", ""),
                "xmpVoltage": module.get("模块电压 (XMP)", ""),
                "manufactureDate": module.get("制造日期", ""),
                "dramVendor": module.get("DRAM 制造商", ""),
            }
        )
    # NOTE: groups() 会把多个同名「页面文件」组合并，因此直接扫描原始行
    pageFiles: list[dict[str, str]] = []
    for row in sections["内存"].rows():
        if row[0] == "页面文件" and len(row) > 1:
            pageFiles.append({"path": row[1]})
        elif row[0] == "当前大小" and pageFiles:
            pageFiles[-1]["size"] = row[1]
    return {
        "totalMB": toNumber(physical.get("总数")),
        "usedMB": toNumber(physical.get("已用")),
        "usagePct": toNumber(physical.get("使用率")),
        "effectiveMHz": toNumber(findValue(board, "有效频率", "内存总线")),
        "busType": findValue(board, "总线类型", "内存总线"),
        "bandwidth": findValue(board, "带宽", "内存总线"),
        "timings": findValue(oc, "内存时序"),
        "commandRate": findValue(oc, "Command Rate (CR)"),
        "modules": modules,
        "pageFiles": pageFiles,
    }


def parseGpu(sections: dict[str, Section]) -> dict[str, Any]:
    gpuGroups = sections["图形处理器(GPU)"].groups()
    winVideo = sections["Windows 视频"].groups()
    subKey = next((k for k in gpuGroups if k.endswith("/图形处理器(GPU)")), "")
    gpu = gpuGroups.get(subKey, {})
    prefix = subKey.split("/")[0]
    memBus = gpuGroups.get(f"{prefix}/内存总线特性", {})
    arch = gpuGroups.get(f"{prefix}/架构", {})
    usage = gpuGroups.get(f"{prefix}/使用率", {})
    return {
        "name": gpu.get("显示适配器", ""),
        "codename": gpu.get("GPU 代码名称", ""),
        "architecture": arch.get("架构", ""),
        "process": gpu.get("工艺技术", ""),
        "transistors": gpu.get("晶体管数量", ""),
        "vram": gpu.get("显存大小", ""),
        "memoryType": memBus.get("总线类型", ""),
        "memoryBusWidth": memBus.get("总线位宽", ""),
        "busType": gpu.get("总线类型", ""),
        "shaders": gpu.get("统一着色引擎", ""),
        "tensorCores": gpu.get("张量核心", ""),
        "rtCores": gpu.get("光线追踪核心", ""),
        "driverVersion": findValue(winVideo, "驱动程序版本"),
        "driverDate": findValue(winVideo, "驱动程序日期"),
        "vbios": findValue(winVideo, "BIOS 字符串"),
        "usagePct": toNumber(usage.get("图形处理器(GPU)")),
        "vramUsed": usage.get("专用内存", ""),
    }


def parseDisplay(sections: dict[str, Section]) -> dict[str, Any]:
    monitor = sections["显示器"].groups()
    desktop = sections["桌面"].groups()
    return {
        "name": findValue(monitor, "型号") or findValue(monitor, "显示器名称"),
        "size": findValue(monitor, "最大可用屏幕"),
        "aspect": findValue(monitor, "图像宽高比"),
        "refreshRange": findValue(monitor, "垂直扫描频率"),
        "manufactureDate": findValue(monitor, "制造日期"),
        "resolution": findValue(desktop, "分辨率"),
        "refreshHz": toNumber(findValue(desktop, "垂直刷新率")),
        "scaling": findValue(desktop, "字体分辨率"),
    }


def parseSensors(sections: dict[str, Section]) -> dict[str, Any]:
    groups = sections["传感器"].groups()

    def collect(groupName: str, unit: str) -> list[dict[str, Any]]:
        items = []
        for key, value in groups.get(groupName, {}).items():
            if key.startswith("Debug"):
                continue
            items.append({"name": key, "value": toNumber(value), "raw": value, "unit": unit})
        return items

    return {
        "chip": findValue(groups, "传感器类型"),
        "temperatures": collect("温度", "°C"),
        "fans": collect("冷却风扇", "RPM"),
        "voltages": collect("电压", "V"),
        "currents": collect("电流", "A"),
        "power": collect("功耗", "W"),
    }


def parseStorage(sections: dict[str, Section]) -> dict[str, Any]:
    summary = sections["系统概述"].groups()
    summaryDrives: list[dict[str, Any]] = []
    for row in sections["系统概述"].rows():
        if row[0] == "硬盘驱动器" and len(row) > 1:
            text = " ".join(row[1:])
            model = text.split("(")[0].strip()
            detail = text[text.find("(") + 1 : text.rfind(")")] if "(" in text else ""
            summaryDrives.append({"model": model, "detail": detail})

    smartDrives: list[dict[str, Any]] = []
    for title, lines in sections["SMART"].subsections().items():
        model = re.sub(r"\s*\([^)]*\)\s*$", "", title)  # 去掉序列号
        attrs: dict[str, str] = {}
        statusAllGood = True
        for line in lines:
            stripped = line.strip()
            if not stripped:
                continue
            cols = COLUMN_SPLIT_RE.split(stripped)
            if len(cols) == 4:  # NVMe: id 名称 值 状态
                attrs[cols[1]] = cols[2]
            elif len(cols) >= 7:  # ATA: id 名称 阈值 当前 最差 原始值 状态
                attrs[cols[1]] = cols[5]
            if "良好" not in cols[-1]:
                statusAllGood = False
        smartDrives.append({"model": model, "attrs": attrs, "smartOk": statusAllGood})

    drives: list[dict[str, Any]] = []
    unmatched = list(summaryDrives)
    for smart in smartDrives:
        match = next((d for d in unmatched if smart["model"].split()[0] in d["model"]), None)
        if match is None:
            # NOTE: USB 硬盘盒在概述里显示为桥接芯片名，SMART 里才是真实型号，因此兜底匹配 USB 设备
            match = next((d for d in unmatched if "USB" in d["model"] or "USB" in d["detail"]), None)
        if match:
            unmatched.remove(match)
        attrs = smart["attrs"]
        isNvme = "Percentage Used" in attrs
        percentageUsed = toNumber(attrs.get("Percentage Used"))
        drive = {
            "model": smart["model"],
            "displayName": match["model"] if match else smart["model"],
            "detail": match["detail"] if match else "",
            "kind": "NVMe SSD" if isNvme else "HDD",
            "external": bool(match and "USB" in match["model"]),
            "smartOk": smart["smartOk"],
            "temperatureC": toNumber(attrs.get("Temperature")),
            "healthPct": (100 - percentageUsed) if percentageUsed is not None else None,
            "percentageUsed": percentageUsed,
            "readTB": toNumber(attrs.get("Data Units Read")),
            "writtenTB": toNumber(attrs.get("Data Units Written")),
            "powerOnHours": toNumber(attrs.get("Power-On Hours") or attrs.get("Power-On Time Count")),
            "powerCycles": toNumber(attrs.get("Power Cycles") or attrs.get("Power Cycle Count")),
            "unsafeShutdowns": toNumber(attrs.get("Unsafe Shutdowns")),
            "mediaErrors": toNumber(attrs.get("Media Errors")),
            "availableSparePct": toNumber(attrs.get("Available Spare")),
            "reallocatedSectors": toNumber(attrs.get("Reallocated Sector Count")),
            "pendingSectors": toNumber(attrs.get("Current Pending Sector Count")),
            "uncorrectableSectors": toNumber(attrs.get("Offline Uncorrectable Sector Count")),
            "loadCycles": toNumber(attrs.get("Load/Unload Cycle Count")),
        }
        drives.append(drive)

    partitions: list[dict[str, Any]] = []
    for row in sections["逻辑驱动器"].rows():
        if len(row) < 7:
            continue
        letter = row[0].split(" ")[0]
        label = row[0][len(letter) :].strip(" ()")
        partitions.append(
            {
                "letter": letter,
                "label": label,
                "fileSystem": row[2],
                "totalGB": toGb(row[3]),
                "usedGB": toGb(row[4]),
                "freeGB": toGb(row[5]),
                "freePct": toNumber(row[6]),
            }
        )

    # 物理盘与分区的对应关系
    physicalMap: list[dict[str, Any]] = []
    for title in sections["物理驱动器"].subsections():
        model = re.sub(r"\s*\([^)]*\)", "", title.split(" - ", 1)[-1])
        letters = re.findall(r"\b([A-Z]):", title.split("]")[-1] if "]" in title else title)
        size = re.search(r"\[(\d+ GB)\]", title)
        physicalMap.append({"model": model.split("[")[0].strip(), "size": size.group(1) if size else "", "letters": letters})

    return {
        "smartSummary": findValue(summary, "硬盘 SMART 状态"),
        "drives": drives,
        "partitions": partitions,
        "physicalMap": physicalMap,
    }


def parseNetwork(sections: dict[str, Section]) -> dict[str, Any]:
    adapters: list[dict[str, Any]] = []
    for name, lines in sections["Windows 网络"].subsections().items():
        temp = Section(name)
        temp.lines = lines
        info = temp.groups()
        hasIp = any(k.startswith("IP 地址") for g in info.values() for k in g)
        adapters.append(
            {
                "name": name,
                "type": findValue(info, "接口类型"),
                "speed": findValue(info, "连接速度"),
                "connected": hasIp,
            }
        )
    return {"adapters": adapters}


def parseUptime(sections: dict[str, Section]) -> dict[str, Any]:
    groups = sections["已运行时间"].groups()
    return {
        "lastBoot": findValue(groups, "上次开机"),
        "uptime": findValue(groups, "已运行时间").split(" - ")[-1].strip("()"),
        "firstBoot": findValue(groups, "首次开机"),
        "totalRuntime": findValue(groups, "总共运行").split(" - ")[-1].strip("()"),
        "longestRuntime": findValue(groups, "最长运行").split(" - ")[-1].strip("()"),
        "restarts": toNumber(findValue(groups, "重启次数")),
        "bsodCount": toNumber(findValue(groups, "蓝屏次数")),
        "processCount": len([r for r in sections["进程"].rows() if r and r[0].lower().endswith(".exe")]),
    }


def parseSecurity(sections: dict[str, Section]) -> dict[str, Any]:
    center = sections["Windows 安全中心"].groups()
    bios = sections["BIOS"].groups()
    antivirus = [r[0] for r in sections["防病毒软件"].rows()]
    firewall = [" ".join(r) for r in sections["防火墙"].rows()]
    updates = sections["Windows 更新"].rows()
    securityUpdates = sorted({r[-1] for r in updates if "安全更新" in r[0] and len(r) >= 3})
    return {
        "uac": findValue(center, "用户帐户控制 (UAC)"),
        "systemRestore": findValue(center, "系统还原"),
        "dep": findValue(center, "启用(保护应用程序)"),
        "secureBoot": findValue(bios, "安全启动"),
        "antivirus": antivirus,
        "firewall": firewall,
        "lastSecurityUpdate": securityUpdates[-1] if securityUpdates else "",
        "updateCount": len(updates),
    }


def parseEventLog(sections: dict[str, Section]) -> dict[str, Any]:
    """
    仅提取事件日志的宏观统计计数与硬件级关键错误标记。
    NOTE: 刻意不保存具体错误文本明细，避免暴露本地用户名、文件路径与个人软件信息。
    """
    counts: Counter[str] = Counter()
    dates: list[str] = []
    criticalHints: Counter[str] = Counter()
    for row in sections["事件日志"].rows():
        if len(row) < 5:
            continue
        log, level = row[0], row[1]
        dateTime = next((c for c in row if re.match(r"\d{4}-\d{2}-\d{2} \d", c)), "")
        if dateTime:
            dates.append(dateTime)
        counts[f"{log}/{level}"] += 1
        joined = " ".join(row)
        for hint in ("WHEA", "Kernel-Power", "BugCheck", "volmgr", "disk"):
            if hint in joined and log == "系统":
                criticalHints[hint] += 1
    return {
        "from": min(dates) if dates else "",
        "to": max(dates) if dates else "",
        "counts": dict(counts),
        "criticalHints": dict(criticalHints),
    }


def parseSoftware(sections: dict[str, Section]) -> dict[str, Any]:
    """
    仅统计已安装程序与开机自启项数量，不导出具体软件名与本地路径以保护隐私。
    """
    installed = sorted({r[0] for r in sections["已安装程序"].rows() if r and r[0]})
    autostartCount = len([r for r in sections["自动启动"].rows() if r and r[0]])
    return {"installedCount": len(installed), "autostartCount": autostartCount}


BENCHMARK_SECTIONS = [
    ("内存读取", "memory"), ("内存写入", "memory"), ("内存复制", "memory"), ("内存延迟", "memory"),
    ("CPU CheckMate", "cpu"), ("CPU PhotoWorxx", "cpu"), ("CPU ZLib", "cpu"), ("CPU AES", "cpu"),
    ("CPU SHA3", "cpu"), ("FPU Julia", "fpu"), ("FPU Mandel", "fpu"), ("FPU SinJulia", "fpu"),
    ("FP32 Ray-Trace", "fpu"), ("FP64 Ray-Trace", "fpu"),
]


def parseBenchmarks(sections: dict[str, Section], boardName: str) -> list[dict[str, Any]]:
    """
    基准测试大节里混有 AIDA64 自带的参考机型数据。
    本机结果通过「主板名」所在行识别。
    """
    boardKey = boardName.split("(")[0].strip()
    results = []
    for name, category in BENCHMARK_SECTIONS:
        section = sections.get(name)
        if not section:
            continue
        rows = section.rows()
        ranking = [r for r in rows if len(r) >= 5]
        ownIndex = next((i for i, r in enumerate(ranking) if boardKey and boardKey in " ".join(r)), None)
        if ownIndex is None:
            continue
        own = ranking[ownIndex]
        valueText = own[-1]
        value = toNumber(valueText)
        unit = re.sub(r"^[\d.,]+\s*", "", valueText)
        lowerIsBetter = name == "内存延迟"
        results.append(
            {
                "name": name,
                "category": category,
                "value": value,
                "unit": unit,
                "rank": ownIndex + 1,
                "total": len(ranking),
                "lowerIsBetter": lowerIsBetter,
                "reference": [
                    {"cpu": r[0], "value": toNumber(r[-1])}
                    for r in ranking[max(0, ownIndex - 2): ownIndex + 3]
                    if r is not own
                ],
            }
        )
    return results


def buildSnapshot(text: str, reportId: str) -> dict[str, Any]:
    sections = splitSections(text)
    logger.info("共识别 %d 个报告大节", len(sections))
    motherboard = parseMotherboard(sections)
    return {
        "id": reportId,
        "meta": parseMeta(sections),
        "cpu": parseCpu(sections),
        "motherboard": motherboard,
        "memory": parseMemory(sections),
        "gpu": parseGpu(sections),
        "display": parseDisplay(sections),
        "sensors": parseSensors(sections),
        "storage": parseStorage(sections),
        "network": parseNetwork(sections),
        "system": parseUptime(sections),
        "security": parseSecurity(sections),
        "eventLog": parseEventLog(sections),
        "software": parseSoftware(sections),
        "benchmarks": parseBenchmarks(sections, motherboard["name"]),
    }


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        logger.error("用法: python3 scripts/parse-aida64.py <报告文件> <报告ID>")
        return 1
    reportPath = Path(argv[1])
    reportId = argv[2]
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}(-\d+)?", reportId):
        logger.error("报告ID 格式应为 YYYY-MM-DD 或 YYYY-MM-DD-N")
        return 1
    snapshot = buildSnapshot(readReportText(reportPath), reportId)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    outPath = OUTPUT_DIR / f"{reportId}.json"
    outPath.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")
    logger.info("已输出 %s", outPath)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
