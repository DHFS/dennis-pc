import type { ReportAnalysis, ReportSnapshot, StressTestRun } from '../types/report'

/**
 * 利用 Vite 的 import.meta.glob 自动聚合所有报告、分析与烤机 JSON。
 * NOTE: 这样后续每次运行解析脚本生成新的 YYYY-MM-DD.json 后，无需手动修改前端导入代码。
 */
const reportModules = import.meta.glob<{ default: ReportSnapshot }>(
  './reports/*.json',
  { eager: true }
)

const analysisModules = import.meta.glob<{ default: ReportAnalysis }>(
  './analysis/*.json',
  { eager: true }
)

const stressModules = import.meta.glob<{ default: StressTestRun }>(
  './stress/*.json',
  { eager: true }
)

/** 按报告 ID 倒序排列（最新报告在最前） */
export const ALL_REPORTS: ReportSnapshot[] = Object.values(reportModules)
  .map((mod) => mod.default)
  .sort((a, b) => b.id.localeCompare(a.id))

export const ANALYSIS_BY_ID: Record<string, ReportAnalysis> = Object.values(
  analysisModules
).reduce<Record<string, ReportAnalysis>>((acc, mod) => {
  acc[mod.default.reportId] = mod.default
  return acc
}, {})

export const ALL_STRESS_RUNS: StressTestRun[] = Object.values(stressModules)
  .map((mod) => mod.default)
  .sort((a, b) => a.date.localeCompare(b.date))
