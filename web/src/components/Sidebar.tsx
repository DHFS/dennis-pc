import {
  Activity,
  Cpu,
  Flame,
  HardDrive,
  History,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react'
import type { NavTab, ReportSnapshot } from '../types/report'

interface SidebarProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
  reports: ReportSnapshot[]
  selectedReportId: string
  onSelectReport: (id: string) => void
  warnCount: number
  stressCount: number
}

const NAV_ITEMS: Array<{
  id: NavTab
  label: string
  icon: typeof LayoutDashboard
}> = [
  { id: 'overview', label: '体检总览', icon: LayoutDashboard },
  { id: 'hardware', label: '硬件与跑分', icon: Cpu },
  { id: 'sensors', label: '传感器与散热', icon: Activity },
  { id: 'storage', label: '存储与 SMART', icon: HardDrive },
  { id: 'system', label: '系统与日志', icon: ShieldCheck },
  { id: 'stress', label: '水冷烤机对比', icon: Flame },
  { id: 'timeline', label: '历史报告', icon: History },
]

/**
 * DennisPc 左侧导航栏与报告快照切换器
 * @param props 导航状态、报告列表与告警计数
 */
export function Sidebar({
  activeTab,
  onSelectTab,
  reports,
  selectedReportId,
  onSelectReport,
  warnCount,
  stressCount,
}: SidebarProps) {
  const current = reports.find((item) => item.id === selectedReportId)

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-row">
          <span className="brand-dot" aria-hidden="true" />
          <span className="brand-title mono">DennisPc</span>
        </div>
        <div className="brand-sub">Windows 硬件诊断工作台</div>
      </div>

      <div className="report-selector">
        <div className="micro-label">报告快照</div>
        <select
          className="report-select mono"
          value={selectedReportId}
          onChange={(e) => onSelectReport(e.target.value)}
          aria-label="选择报告日期"
        >
          {reports.map((report) => (
            <option key={report.id} value={report.id}>
              {report.meta.reportDate} · {report.meta.reportTime}
            </option>
          ))}
        </select>
        {current && (
          <div className="report-meta-mini mono">
            <span>{current.meta.computerName}</span>
            <span>{reports.length} 份存档</span>
          </div>
        )}
      </div>

      <nav className="nav-list" aria-label="主导航">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onSelectTab(id)}
            >
              <Icon size={15} strokeWidth={1.75} />
              <span>{label}</span>
              {id === 'overview' && warnCount > 0 && (
                <span className="nav-count warn mono">{warnCount}</span>
              )}
              {id === 'stress' && (
                <span className="nav-count mono">
                  {stressCount === 0 ? '0/2' : `${stressCount}/2`}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-footer mono">
        <div>AIDA64 EXTREME</div>
        <div>自动归档 · 历史差异追踪</div>
      </div>
    </aside>
  )
}
