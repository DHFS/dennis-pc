import { ANALYSIS_BY_ID } from '../data'
import type { ReportDiffItem } from '../hooks/useReportData'
import type { ReportSnapshot } from '../types/report'

interface TimelinePanelProps {
  reports: ReportSnapshot[]
  selectedId: string
  onSelectReport: (id: string) => void
  previousReport?: ReportSnapshot
  diffItems: ReportDiffItem[]
}

/**
 * 历史报告时间线与相邻版本变化对比面板（扁平表格，无嵌套卡片）
 * @param props 报告列表、当前选中 ID、切换回调及差异数据
 */
export function TimelinePanel({
  reports,
  selectedId,
  onSelectReport,
  previousReport,
  diffItems,
}: TimelinePanelProps) {
  return (
    <div className="stack-40">
      <section>
        <div className="section-head">
          <h2 className="section-title">与上一份报告的变化对比</h2>
          <span className="section-sub mono">
            {previousReport
              ? `${previousReport.id} → ${selectedId}`
              : '仅 1 份报告 · 归档第 2 份后自动计算变化'}
          </span>
        </div>

        {diffItems.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>监控维度</th>
                  <th>上一份 ({previousReport?.id})</th>
                  <th>当前 ({selectedId})</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {diffItems.map((item) => (
                  <tr key={item.label}>
                    <td>{item.label}</td>
                    <td className="mono" style={{ color: 'var(--text-secondary)' }}>
                      {item.previous}
                    </td>
                    <td className="mono">{item.current}</td>
                    <td>
                      <span className={`status-tag ${item.changed ? 'status-warn' : 'status-good'}`}>
                        <span className="status-dot" />
                        {item.changed ? '有变化' : '无变化'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            下次发送新的 AIDA64 报告更新后，这里会自动对比操作系统版本、BIOS、显卡驱动、CPU 待机温度、C 盘余量、软件数量与蓝屏统计的变化。
          </p>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2 className="section-title">全部报告存档</h2>
          <span className="section-sub mono">共 {reports.length} 份</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>日期时间</th>
                <th>健康分</th>
                <th>BIOS</th>
                <th>CPU 待机</th>
                <th>摘要结论</th>
                <th style={{ textAlign: 'right' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => {
                const analysis = ANALYSIS_BY_ID[report.id]
                const isSelected = report.id === selectedId
                const cpuTemp =
                  report.sensors.temperatures.find((t) => t.name === 'CPU 封装')?.raw ?? '-'

                return (
                  <tr key={report.id}>
                    <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                      {report.meta.reportDate} {report.meta.reportTime}
                    </td>
                    <td className="mono">{analysis ? `${analysis.healthScore}/100` : '-'}</td>
                    <td className="mono">{report.motherboard.biosVersion}</td>
                    <td className="mono">{cpuTemp}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {analysis?.headline ?? `${report.cpu.name} · ${report.gpu.name}`}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className={`action-btn ${isSelected ? 'active' : ''}`}
                        onClick={() => onSelectReport(report.id)}
                      >
                        {isSelected ? '当前查看' : '切换'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
