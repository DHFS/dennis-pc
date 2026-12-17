import { useCallback, useMemo, useState } from 'react'
import { ALL_REPORTS, ALL_STRESS_RUNS, ANALYSIS_BY_ID } from '../data'
import type { ReportAnalysis, ReportSnapshot, StressTestRun } from '../types/report'

export interface ReportDiffItem {
  label: string
  previous: string
  current: string
  changed: boolean
}

export interface UseReportDataResult {
  reports: ReportSnapshot[]
  selectedId: string
  selectReport: (id: string) => void
  currentReport: ReportSnapshot | undefined
  previousReport: ReportSnapshot | undefined
  currentAnalysis: ReportAnalysis | undefined
  diffItems: ReportDiffItem[]
  stressRuns: StressTestRun[]
}

/**
 * 管理当前选中的 AIDA64 报告快照、对应体检分析及与上一份报告的变化对比
 * @returns 报告列表、当前报告、分析数据、差异项及烤机测试数据
 */
export function useReportData(): UseReportDataResult {
  const [selectedId, setSelectedId] = useState<string>(ALL_REPORTS[0]?.id ?? '')

  const selectReport = useCallback((id: string) => {
    setSelectedId(id)
  }, [])

  const currentIndex = useMemo(
    () => ALL_REPORTS.findIndex((item) => item.id === selectedId),
    [selectedId]
  )

  const currentReport = ALL_REPORTS[currentIndex] ?? ALL_REPORTS[0]
  // ALL_REPORTS 按时间倒序排列，因此 index + 1 为上一份历史报告
  const previousReport = currentIndex >= 0 ? ALL_REPORTS[currentIndex + 1] : undefined
  const currentAnalysis = currentReport ? ANALYSIS_BY_ID[currentReport.id] : undefined

  const diffItems = useMemo<ReportDiffItem[]>(() => {
    if (!currentReport || !previousReport) {
      return []
    }
    const cpuTempNow = currentReport.sensors.temperatures.find((t) => t.name === 'CPU 封装')?.raw ?? '-'
    const cpuTempPrev = previousReport.sensors.temperatures.find((t) => t.name === 'CPU 封装')?.raw ?? '-'
    const cFreeNow = currentReport.storage.partitions.find((p) => p.letter === 'C:')?.freeGB
    const cFreePrev = previousReport.storage.partitions.find((p) => p.letter === 'C:')?.freeGB

    const pairs: Array<[string, string, string]> = [
      ['操作系统版本', previousReport.meta.osVersion, currentReport.meta.osVersion],
      ['BIOS 版本', previousReport.motherboard.biosVersion, currentReport.motherboard.biosVersion],
      ['显卡驱动', previousReport.gpu.driverVersion, currentReport.gpu.driverVersion],
      ['CPU 封装待机温度', cpuTempPrev, cpuTempNow],
      [
        'C 盘剩余空间',
        cFreePrev != null ? `${cFreePrev} GB` : '-',
        cFreeNow != null ? `${cFreeNow} GB` : '-',
      ],
      [
        '已安装程序数量',
        `${previousReport.software.installedCount} 个`,
        `${currentReport.software.installedCount} 个`,
      ],
      [
        '开机自启项数量',
        `${previousReport.software.autostartCount} 个`,
        `${currentReport.software.autostartCount} 个`,
      ],
      [
        '蓝屏统计',
        `${previousReport.system.bsodCount ?? 0} 次`,
        `${currentReport.system.bsodCount ?? 0} 次`,
      ],
    ]

    return pairs.map(([label, previous, current]) => ({
      label,
      previous,
      current,
      changed: previous !== current,
    }))
  }, [currentReport, previousReport])

  return {
    reports: ALL_REPORTS,
    selectedId: currentReport?.id ?? '',
    selectReport,
    currentReport,
    previousReport,
    currentAnalysis,
    diffItems,
    stressRuns: ALL_STRESS_RUNS,
  }
}
