"""
AIDA64 Extreme 传感器 CSV 烤机日志解析脚本。

用法：
    python3 scripts/parse-stress-csv.py <csv路径> <stage: before|after> <散热器名称> [输出ID]

输出：
    web/src/data/stress/<输出ID>.json

NOTE: AIDA64 中文版 CSV 中存在多列同名字段（如「中央处理器(CPU)」同时用于频率/占用/温度/风扇），
      因此通过 (列名, 单位) 组合精准匹配目标列，并自动切分出烤机前空闲段与满载烤机段。
"""
from __future__ import annotations

import argparse
import csv
import json
import logging
import statistics
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger("parse-stress-csv")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = PROJECT_ROOT / "web" / "src" / "data" / "stress"


def readCsvLines(path: Path) -> list[str]:
    """兼容 UTF-8-SIG 与 GBK/UTF-16 编码读取 AIDA64 CSV。"""
    raw = path.read_bytes()
    if raw.startswith(b"\xff\xfe") or raw.startswith(b"\xfe\xff"):
        text = raw.decode("utf-16")
    else:
        try:
            text = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = raw.decode("gb18030", errors="replace")
    return text.replace("\r\n", "\n").replace("\r", "\n").split("\n")


def toFloat(val: str) -> Optional[float]:
    try:
        return float(val.strip())
    except (ValueError, AttributeError):
        return None


def findCol(headers: list[str], units: list[str], name: str, unit: str) -> Optional[int]:
    """按 (列名, 单位) 精确查找列索引。"""
    targetName = name.strip()
    targetUnit = unit.strip()
    for idx, (h, u) in enumerate(zip(headers, units)):
        if h.strip() == targetName and u.strip() == targetUnit:
            return idx
    return None


def parseTimestamp(dateStr: str, timeStr: str) -> Optional[datetime]:
    for fmt in ("%Y/%m/%d %H:%M:%S", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(f"{dateStr.strip()} {timeStr.strip()}", fmt)
        except ValueError:
            continue
    return None


def parseStressCsv(
    csvPath: Path,
    stage: str,
    coolerName: str,
    runId: str,
    throttled: bool,
    ambientTempC: Optional[float],
    notes: str,
) -> dict[str, Any]:
    lines = readCsvLines(csvPath)

    # 定位表头行（以「日期,」开头）与紧随其后的单位行
    headerIdx = next((i for i, line in enumerate(lines) if line.startswith("日期,")), None)
    if headerIdx is None or headerIdx + 1 >= len(lines):
        raise ValueError("未在 CSV 中找到 AIDA64 表头行")

    headers = next(csv.reader([lines[headerIdx]]))
    units = next(csv.reader([lines[headerIdx + 1]]))

    colDate = 0
    colTime = findCol(headers, units, "时间", "")
    colCpuUsage = findCol(headers, units, "中央处理器(CPU)", "%")
    colCpuClock = findCol(headers, units, "中央处理器(CPU)", "MHz")
    colCpuPkgTemp = findCol(headers, units, "CPU 封装", "°C")
    colCpuSurfaceTemp = findCol(headers, units, "中央处理器(CPU)", "°C")
    colMoboTemp = findCol(headers, units, "主板", "°C")
    colVrmTemp = findCol(headers, units, "VRM", "°C")
    colPchTemp = findCol(headers, units, "PCH", "°C")
    colCpuFan = findCol(headers, units, "中央处理器(CPU)", "RPM")
    colCpuOpt = findCol(headers, units, "CPU OPT", "RPM")
    colChassisFan = findCol(headers, units, "#2 机箱", "RPM")
    colVcore = findCol(headers, units, "CPU 核心", "V")
    colCpuPower = findCol(headers, units, "CPU 封装", "W")
    colIaPower = findCol(headers, units, "CPU架构核心", "W")

    coreTempCols = [
        idx
        for idx, (h, u) in enumerate(zip(headers, units))
        if "CPU 核心" in h and u.strip() == "°C"
    ]
    coreClockCols = [
        idx
        for idx, (h, u) in enumerate(zip(headers, units))
        if "CPU 核心频率" in h and u.strip() == "MHz"
    ]

    records: list[dict[str, Any]] = []
    for rawLine in lines[headerIdx + 2 :]:
        stripped = rawLine.strip()
        if not stripped or stripped.startswith("*"):
            continue
        row = next(csv.reader([stripped]))
        if len(row) < 20 or colTime is None:
            continue
        ts = parseTimestamp(row[colDate], row[colTime])
        if ts is None:
            continue

        def get(idx: Optional[int]) -> Optional[float]:
            if idx is None or idx >= len(row):
                return None
            return toFloat(row[idx])

        coreTemps = [v for v in (get(i) for i in coreTempCols) if v is not None]
        coreClocks = [v for v in (get(i) for i in coreClockCols) if v is not None]

        records.append(
            {
                "ts": ts,
                "usage": get(colCpuUsage),
                "clock": round(sum(coreClocks) / len(coreClocks), 1)
                if coreClocks
                else get(colCpuClock),
                "pkgTemp": get(colCpuPkgTemp),
                "surfaceTemp": get(colCpuSurfaceTemp),
                "coreTemps": coreTemps,
                "coreMaxTemp": max(coreTemps) if coreTemps else None,
                "moboTemp": get(colMoboTemp),
                "vrmTemp": get(colVrmTemp),
                "pchTemp": get(colPchTemp),
                "fanRpm": get(colCpuFan),
                "optRpm": get(colCpuOpt),
                "chassisRpm": get(colChassisFan),
                "vcore": get(colVcore),
                "powerW": get(colCpuPower),
                "iaPowerW": get(colIaPower),
            }
        )

    if not records:
        raise ValueError("CSV 中未解析出有效采样行")

    # 切分满载烤机区间：找到 CPU 占用 >= 90% 的首尾索引
    loadIndices = [i for i, r in enumerate(records) if (r["usage"] or 0) >= 90]
    if not loadIndices:
        raise ValueError("未检测到 CPU 满载区间（占用 >= 90%）")

    startIdx = loadIndices[0]
    endIdx = loadIndices[-1]
    idleRecords = records[:startIdx]
    loadRecords = records[startIdx : endIdx + 1]
    startTs = loadRecords[0]["ts"]
    endTs = loadRecords[-1]["ts"]
    durationMin = round((endTs - startTs).total_seconds() / 60, 1)

    def avgOf(items: list[dict[str, Any]], key: str, digits: int = 1) -> Optional[float]:
        vals = [r[key] for r in items if r[key] is not None]
        return round(statistics.mean(vals), digits) if vals else None

    def maxOf(items: list[dict[str, Any]], key: str, digits: int = 1) -> Optional[float]:
        vals = [r[key] for r in items if r[key] is not None]
        return round(max(vals), digits) if vals else None

    def minOf(items: list[dict[str, Any]], key: str, digits: int = 1) -> Optional[float]:
        vals = [r[key] for r in items if r[key] is not None]
        return round(min(vals), digits) if vals else None

    # 8 核各自平均与峰值温度
    coreStats: list[dict[str, Any]] = []
    numCores = len(coreTempCols)
    for coreIdx in range(numCores):
        vals = [
            r["coreTemps"][coreIdx]
            for r in loadRecords
            if len(r["coreTemps"]) > coreIdx
        ]
        if vals:
            coreStats.append(
                {
                    "core": f"核心 #{coreIdx + 1}",
                    "avgTempC": round(statistics.mean(vals), 1),
                    "maxTempC": round(max(vals), 1),
                }
            )

    # 按 10 秒窗口降采样，生成约 180 个平滑曲线点，减小前端渲染负担
    bucketSec = 10
    buckets: dict[int, list[dict[str, Any]]] = {}
    for r in loadRecords:
        elapsed = int((r["ts"] - startTs).total_seconds())
        bucket = (elapsed // bucketSec) * bucketSec
        buckets.setdefault(bucket, []).append(r)

    samples: list[dict[str, Any]] = []
    for sec in sorted(buckets):
        chunk = buckets[sec]
        samples.append(
            {
                "elapsedSec": sec,
                "cpuPackageTempC": avgOf(chunk, "pkgTemp"),
                "cpuCoreMaxTempC": maxOf(chunk, "coreMaxTemp"),
                "cpuPowerW": avgOf(chunk, "powerW"),
                "cpuClockMHz": avgOf(chunk, "clock", 0),
                "fanRpm": avgOf(chunk, "fanRpm", 0),
                "vrmTempC": avgOf(chunk, "vrmTemp"),
            }
        )

    idleTemp = avgOf(idleRecords, "pkgTemp") if idleRecords else minOf(records, "pkgTemp")

    result: dict[str, Any] = {
        "id": runId,
        "stage": stage,
        "label": "换水冷前（基准）" if stage == "before" else "换水冷后（复测）",
        "coolerName": coolerName,
        "date": startTs.strftime("%Y-%m-%d"),
        "startTime": startTs.strftime("%H:%M:%S"),
        "endTime": endTs.strftime("%H:%M:%S"),
        "ambientTempC": ambientTempC,
        "durationMin": durationMin,
        "sampleCount": len(loadRecords),
        "stressItems": ["Stress CPU", "Stress FPU", "Stress Cache"],
        "idleTempC": idleTemp,
        "avgTempC": avgOf(loadRecords, "pkgTemp"),
        "maxTempC": maxOf(loadRecords, "pkgTemp"),
        "coreMaxTempC": maxOf(loadRecords, "coreMaxTemp"),
        "surfaceMaxTempC": maxOf(loadRecords, "surfaceTemp"),
        "vrmMaxTempC": maxOf(loadRecords, "vrmTemp"),
        "moboAvgTempC": avgOf(loadRecords, "moboTemp"),
        "avgPowerW": avgOf(loadRecords, "powerW"),
        "maxPowerW": maxOf(loadRecords, "powerW"),
        "avgVcoreV": avgOf(loadRecords, "vcore", 3),
        "maxVcoreV": maxOf(loadRecords, "vcore", 3),
        "avgClockMHz": avgOf(loadRecords, "clock", 0),
        "minClockMHz": minOf(loadRecords, "clock", 0),
        "avgFanRpm": avgOf(loadRecords, "fanRpm", 0),
        "maxFanRpm": maxOf(loadRecords, "fanRpm", 0),
        "avgOptRpm": avgOf(loadRecords, "optRpm", 0),
        "maxChassisRpm": maxOf(loadRecords, "chassisRpm", 0),
        "throttled": throttled,
        "notes": notes,
        "coreStats": coreStats,
        "samples": samples,
    }
    return result


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="解析 AIDA64 烤机 CSV 日志")
    parser.add_argument("csv_path", type=Path, help="CSV 文件路径")
    parser.add_argument("stage", choices=["before", "after"], help="测试阶段")
    parser.add_argument("cooler_name", help="散热器名称")
    parser.add_argument("--id", dest="run_id", default="", help="输出 JSON ID")
    parser.add_argument("--throttled", action="store_true", help="是否出现过热降频")
    parser.add_argument("--ambient", type=float, default=None, help="室温 (°C)")
    parser.add_argument("--notes", default="", help="补充说明")
    args = parser.parse_args(argv[1:])

    data = parseStressCsv(
        csvPath=args.csv_path,
        stage=args.stage,
        coolerName=args.cooler_name,
        runId=args.run_id or f"{args.stage}-run",
        throttled=args.throttled,
        ambientTempC=args.ambient,
        notes=args.notes,
    )
    if not args.run_id:
        data["id"] = f"{data['date']}_{args.stage}"

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    outPath = OUTPUT_DIR / f"{data['id']}.json"
    outPath.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    logger.info(
        "已输出 %s | 满载 %s 分钟 (%d 采样) | 封装均温 %s°C / 峰值 %s°C | 单核峰值 %s°C | 均功耗 %sW / 峰值 %sW",
        outPath,
        data["durationMin"],
        data["sampleCount"],
        data["avgTempC"],
        data["maxTempC"],
        data["coreMaxTempC"],
        data["avgPowerW"],
        data["maxPowerW"],
    )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
