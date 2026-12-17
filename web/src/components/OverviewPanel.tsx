import { useMemo, useState } from 'react'
import type { FindingLevel, ReportAnalysis, ReportSnapshot } from '../types/report'

interface OverviewPanelProps {
  report: ReportSnapshot
  analysis?: ReportAnalysis
}

const LEVEL_META: Record<FindingLevel, { label: string; className: string }> = {
  warn: { label: '需要关注', className: 'status-warn' },
  info: { label: '观察建议', className: 'status-info' },
  good: { label: '表现良好', className: 'status-good' },
}

/**
 * 体检总览面板：大字号健康读数、无缝 4 列仪器指标带、无嵌套卡片的编辑式诊断列表
 * @param props 当前报告快照与对应体检分析
 */
export function OverviewPanel({ report, analysis }: OverviewPanelProps) {
  const [filter, setFilter] = useState<'all' | FindingLevel>('all')

  const score = analysis?.healthScore ?? 0
  const scoreColor =
    score >= 85 ? 'var(--good)' : score >= 70 ? 'var(--warn)' : 'var(--danger)'

  const cpuPkgTemp = useMemo(
    () => report.sensors.temperatures.find((t) => t.name === 'CPU 封装'),
    [report.sensors.temperatures]
  )
  const gpuTemp = useMemo(
    () =>
      report.sensors.temperatures.find((t) => t.name === 'GPU温度') ??
      report.sensors.temperatures.find((t) => t.name === '图形处理器(GPU)'),
    [report.sensors.temperatures]
  )
  const cpuPower = useMemo(
    () => report.sensors.power.find((p) => p.name === 'CPU 封装'),
    [report.sensors.power]
  )

  const filteredFindings = useMemo(() => {
    const list = analysis?.findings ?? []
    if (filter === 'all') {
      return list
    }
    return list.filter((item) => item.level === filter)
  }, [analysis?.findings, filter])

  const counts = useMemo(() => {
    const list = analysis?.findings ?? []
    return {
      all: list.length,
      warn: list.filter((i) => i.level === 'warn').length,
      info: list.filter((i) => i.level === 'info').length,
      good: list.filter((i) => i.level === 'good').length,
    }
  }, [analysis?.findings])

  return (
    <div className="stack-40">
      {/* 顶部大字号评分 + 结论摘要（无外框、无渐变） */}
      {analysis && (
        <section className="overview-hero">
          <div className="score-block">
            <span className="micro-label">综合健康评分</span>
            <div className="mono" style={{ display: 'flex', alignItems: 'baseline' }}>
              <span className="score-big" style={{ color: scoreColor }}>
                {score}
              </span>
              <span className="score-denom">/100</span>
            </div>
            <span className="status-tag status-good" style={{ marginTop: 4 }}>
              <span className="status-dot" />
              零蓝屏 · 零硬件错误
            </span>
          </div>

          <div>
            <div className="headline-text">{analysis.headline}</div>
            <ul className="summary-list">
              {analysis.summary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* 无缝 4 列仪器读数带 */}
      <section className="metric-strip" aria-label="核心硬件速览">
        <div className="metric-cell">
          <span className="micro-label">处理器 CPU</span>
          <div className="metric-value">{report.cpu.name}</div>
          <div className="metric-sub mono">
            {report.cpu.cores}C/{report.cpu.threads}T · {report.cpu.currentMHz ?? '-'} MHz
          </div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">显卡与显示</span>
          <div className="metric-value">{report.gpu.name.replace(' (MS-V505)', '')}</div>
          <div className="metric-sub mono">
            {report.gpu.vram} · {report.display.resolution} @ {report.display.refreshHz ?? '-'}Hz
          </div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">系统内存</span>
          <div className="metric-value mono">
            {report.memory.totalMB ? `${Math.round(report.memory.totalMB / 1024)} GB` : '-'} DDR4
          </div>
          <div className="metric-sub mono">
            {report.memory.effectiveMHz} MHz · 当前占用 {report.memory.usagePct ?? '-'}%
          </div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">待机热状态 / 硬盘</span>
          <div className="metric-value mono">
            {cpuPkgTemp?.raw ?? '-'} / {gpuTemp?.raw ?? '-'}
          </div>
          <div className="metric-sub mono">
            封装功耗 {cpuPower?.raw ?? '-'} · SMART {report.storage.smartSummary}
          </div>
        </div>
      </section>

      {/* 编辑式诊断清单（无嵌套卡片、无左侧粗色条） */}
      {analysis && (
        <section>
          <div className="section-head">
            <div>
              <h2 className="section-title">体检诊断与优化建议</h2>
            </div>
            <div className="filter-tabs" role="tablist" aria-label="按严重级别筛选">
              {(['all', 'warn', 'info', 'good'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filter === key}
                  className={`filter-btn ${filter === key ? 'active' : ''}`}
                  onClick={() => setFilter(key)}
                >
                  {key === 'all' ? '全部' : LEVEL_META[key].label}{' '}
                  <span className="mono">{counts[key]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="finding-list">
            {filteredFindings.map((item) => {
              const meta = LEVEL_META[item.level]
              return (
                <article key={item.id} className="finding-row">
                  <div className="finding-meta">
                    <span className={`status-tag ${meta.className}`}>
                      <span className="status-dot" />
                      {meta.label}
                    </span>
                    <span className="finding-cat">{item.category}</span>
                  </div>

                  <div>
                    <h3 className="finding-title">{item.title}</h3>
                    <p className="finding-detail">{item.detail}</p>
                    <p className="finding-suggestion">
                      <span className="finding-suggestion-label">建议</span>
                      {item.suggestion}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
