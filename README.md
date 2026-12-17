# DennisPc — Windows 硬件监控与水冷烤机对比工作台

- **在线工作台**：https://dhfs.github.io/dennis-pc/

基于 **AIDA64 Extreme** 导出的系统报告与传感器 CSV 日志，自动清洗敏感信息并生成可视化硬件健康与烤机对比工作台。

## 当前主机配置（HOMEPC）

| 硬件 | 型号与规格 |
|---|---|
| CPU | Intel Core i7-11700K（8 核 16 线程，全核 4.6 GHz） |
| 主板 | Asus TUF Gaming Z590-Plus WiFi（BIOS 0405） |
| 内存 | 32 GB DDR4-3200 双通道（G.Skill Trident Z RGB 16GB×2，CL16） |
| 显卡 | MSI GeForce RTX 3070 Ti 8GB |
| 显示器 | 小米 27 寸 4K 120Hz |
| 固态硬盘 | 三星 PM9A1 512GB（系统盘，健康 91%）+ WD Blue SN5000 2TB（健康 100%） |
| 机械硬盘 | 外置 WD Purple 4TB（SMART 良好） |
| 散热器 | 酷冷至尊 G360 龙影 2 代（2026-12-17 由曜越 TT 水冷升级） |

## 水冷更换前后 30 分钟烤机对比（Stress CPU + FPU + Cache）

| 指标 | 换前（曜越 TT 水冷） | 换后（酷冷至尊 G360 龙影 2 代 · AIO_PUMP 全速） | 变化 |
|---|---:|---:|---:|
| 测试室温 | 25.5 °C | 22.3 °C | -3.2 °C |
| 空闲 CPU 封装温度 | 36.7 °C | 34.8 °C | -1.9 °C |
| 满载 CPU 封装均温 | 83.0 °C | 76.5 °C | **-6.5 °C** |
| 满载 CPU 封装峰值 | 87.0 °C | 80.0 °C | **-7.0 °C** |
| 扣室温净温升 · 封装均温 (ΔT) | +57.5 °C | +54.2 °C | **净降 -3.3 °C** |
| 扣室温净温升 · 封装峰值 (ΔT) | +61.5 °C | +57.7 °C | **净降 -3.8 °C** |
| 单核热点峰值（CSV） | 94.0 °C | 89.0 °C | **-5.0 °C** |
| 满载平均功耗 / 全核频率 | 211.9 W / 4600 MHz | 209.1 W / 4600 MHz | 0% 降频 |
| VRM 峰值温度 | 58.0 °C | 56.0 °C | -2.0 °C |

## 本地运行与数据更新

```bash
# 1. 启动网页工作台
cd web && npm install && npm run dev

# 2. 解析新的 AIDA64 完整报告（自动剥离序列号、MAC、UUID 等敏感信息）
python3 scripts/parse-aida64.py reports/raw/<日期>_report.txt <YYYY-MM-DD>

# 3. 解析新的烤机 CSV 日志
python3 scripts/parse-stress-csv.py reports/stress/<日志>.csv after "散热器型号" --ambient <室温>
```

> 隐私说明：`.gitignore` 已自动排除 `reports/raw/` 与 `reports/stress/` 原始文件，仓库中仅保存脱敏后的结构化 JSON 数据。
