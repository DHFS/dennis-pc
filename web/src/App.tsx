import { useState } from 'react'
import { HardwarePanel } from './components/HardwarePanel'
import { OverviewPanel } from './components/OverviewPanel'
import { SensorsPanel } from './components/SensorsPanel'
import { Sidebar } from './components/Sidebar'
import { StoragePanel } from './components/StoragePanel'
import { StressComparePanel } from './components/StressComparePanel'
import { SystemPanel } from './components/SystemPanel'
import { TimelinePanel } from './components/TimelinePanel'
import { useReportData } from './hooks/useReportData'
import type { NavTab } from './types/report'

const TAB_TITLES: Record<NavTab, { title: string; desc: string }> = {
  overview: {
    title: '体检总览',
    desc: '基于 AIDA64 完整报告生成的软硬件健康评估与优化建议',
  },
  hardware: {
    title: '硬件配置与基准跑分',
    desc: 'CPU、主板/BIOS、内存、显卡、显示器与 AIDA64 跑分成绩',
  },
  sensors: {
    title: '传感器与散热快照',
    desc: '导出报告时刻的温度、风扇/水泵转速、功耗与核心电压读数',
  },
  storage: {
    title: '存储设备与 SMART 健康',
    desc: 'NVMe / 机械硬盘寿命、读写总量、通电时长与逻辑分区空间',
  },
  system: {
    title: '系统稳定性与安全状态',
    desc: 'Windows 运行统计、安全防护、脱敏事件日志汇总与软件体量概况',
  },
  stress: {
    title: '水冷更换前后烤机对比',
    desc: '对比更换 CPU 水冷前后的满载温度曲线、频率稳定性与降频情况',
  },
  timeline: {
    title: '历史报告时间线',
    desc: '查看历次提交的报告快照与相邻版本之间的变化对比',
  },
}

/**
 * DennisPc 工作台根组件
 */
export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview')
  const {
    reports,
    selectedId,
    selectReport,
    currentReport,
    previousReport,
    currentAnalysis,
    diffItems,
    stressRuns,
  } = useReportData()

  if (!currentReport) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)' }}>
        尚未检测到任何 AIDA64 报告数据，请先运行解析脚本导入报告。
      </div>
    )
  }

  const warnCount =
    currentAnalysis?.findings.filter((item) => item.level === 'warn').length ?? 0
  const pageInfo = TAB_TITLES[activeTab]

  return (
    <div className="app-layout">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        reports={reports}
        selectedReportId={selectedId}
        onSelectReport={selectReport}
        warnCount={warnCount}
        stressCount={stressRuns.length}
      />

      <main className="main-content">
        <header className="page-header">
          <div>
            <h1 className="page-title">{pageInfo.title}</h1>
            <p className="page-desc">{pageInfo.desc}</p>
          </div>
          <div className="header-meta mono">
            <span>
              {currentReport.meta.reportDate} {currentReport.meta.reportTime}
            </span>
            <span>·</span>
            <span>{currentReport.meta.aidaVersion}</span>
          </div>
        </header>

        {activeTab === 'overview' && (
          <OverviewPanel report={currentReport} analysis={currentAnalysis} />
        )}
        {activeTab === 'hardware' && <HardwarePanel report={currentReport} />}
        {activeTab === 'sensors' && <SensorsPanel report={currentReport} />}
        {activeTab === 'storage' && <StoragePanel report={currentReport} />}
        {activeTab === 'system' && <SystemPanel report={currentReport} />}
        {activeTab === 'stress' && <StressComparePanel runs={stressRuns} />}
        {activeTab === 'timeline' && (
          <TimelinePanel
            reports={reports}
            selectedId={selectedId}
            onSelectReport={selectReport}
            previousReport={previousReport}
            diffItems={diffItems}
          />
        )}
      </main>
    </div>
  )
}
