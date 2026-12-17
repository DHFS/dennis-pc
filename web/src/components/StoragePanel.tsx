import type { ReportSnapshot } from '../types/report'

interface StoragePanelProps {
  report: ReportSnapshot
}

/**
 * 存储设备 SMART 健康状态与逻辑分区空间分布面板
 * @param props 当前报告快照
 */
export function StoragePanel({ report }: StoragePanelProps) {
  const { storage } = report

  return (
    <div className="stack-40">
      {/* 物理硬盘 SMART 健康（单层 panel，不嵌套） */}
      <section>
        <div className="section-head">
          <h2 className="section-title">物理硬盘与 SMART 健康</h2>
          <span className="status-tag status-good">
            <span className="status-dot" />
            全部盘体状态：{storage.smartSummary}
          </span>
        </div>

        <div className="grid-3">
          {storage.drives.map((drive) => {
            const healthPct = drive.healthPct
            const healthColor =
              healthPct == null
                ? 'var(--good)'
                : healthPct >= 90
                  ? 'var(--good)'
                  : healthPct >= 75
                    ? 'var(--warn)'
                    : 'var(--danger)'

            return (
              <div key={drive.model} className="panel">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: 8,
                    marginBottom: 4,
                  }}
                >
                  <strong className="mono" style={{ fontSize: 13, wordBreak: 'break-all' }}>
                    {drive.model}
                  </strong>
                  <span className={`status-tag ${drive.smartOk ? 'status-good' : 'status-danger'}`}>
                    <span className="status-dot" />
                    {drive.smartOk ? '良好' : '异常'}
                  </span>
                </div>

                <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 14 }}>
                  {drive.kind}
                  {drive.detail ? ` · ${drive.detail}` : ''}
                  {drive.external ? ' · USB 外置' : ''}
                </div>

                {healthPct != null && (
                  <div style={{ marginBottom: 14 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 12,
                        marginBottom: 6,
                      }}
                    >
                      <span style={{ color: 'var(--text-secondary)' }}>剩余健康寿命</span>
                      <span className="mono" style={{ color: healthColor, fontWeight: 600 }}>
                        {healthPct}%
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${healthPct}%`, background: healthColor }}
                      />
                    </div>
                  </div>
                )}

                <div className="kv-list">
                  <div className="kv-row">
                    <span className="kv-key">温度</span>
                    <span className="kv-val mono">
                      {drive.temperatureC != null ? `${drive.temperatureC} °C` : '-'}
                    </span>
                  </div>
                  <div className="kv-row">
                    <span className="kv-key">累计通电</span>
                    <span className="kv-val mono">
                      {drive.powerOnHours != null
                        ? `${drive.powerOnHours.toLocaleString()} h (${Math.round(drive.powerOnHours / 24)} 天)`
                        : '-'}
                    </span>
                  </div>
                  <div className="kv-row">
                    <span className="kv-key">通电次数</span>
                    <span className="kv-val mono">{drive.powerCycles?.toLocaleString() ?? '-'}</span>
                  </div>
                  {drive.writtenTB != null && (
                    <div className="kv-row">
                      <span className="kv-key">累计读 / 写</span>
                      <span className="kv-val mono">
                        {drive.readTB} TB / {drive.writtenTB} TB
                      </span>
                    </div>
                  )}
                  {drive.unsafeShutdowns != null && (
                    <div className="kv-row">
                      <span className="kv-key">异常断电</span>
                      <span
                        className="kv-val mono"
                        style={{ color: drive.unsafeShutdowns >= 30 ? 'var(--warn)' : undefined }}
                      >
                        {drive.unsafeShutdowns} 次
                      </span>
                    </div>
                  )}
                  {drive.mediaErrors != null && (
                    <div className="kv-row">
                      <span className="kv-key">介质错误</span>
                      <span className="kv-val mono">{drive.mediaErrors}</span>
                    </div>
                  )}
                  {drive.reallocatedSectors != null && (
                    <div className="kv-row">
                      <span className="kv-key">重映射 / 待映射</span>
                      <span className="kv-val mono">
                        {drive.reallocatedSectors} / {drive.pendingSectors ?? 0}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* 逻辑分区容量 */}
      <section>
        <div className="section-head">
          <h2 className="section-title">逻辑分区容量分布</h2>
          <span className="section-sub mono">
            {storage.partitions.length} 个分区 · 共{' '}
            {storage.partitions.reduce((acc, p) => acc + (p.totalGB ?? 0), 0).toFixed(1)} GB
          </span>
        </div>

        <div className="stack-24">
          {storage.partitions.map((part) => {
            const usedPct =
              part.totalGB && part.usedGB != null
                ? Math.round((part.usedGB / part.totalGB) * 100)
                : 0
            const barColor =
              usedPct >= 85 ? 'var(--danger)' : usedPct >= 70 ? 'var(--warn)' : 'var(--signal)'

            return (
              <div key={part.letter}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 13,
                    marginBottom: 8,
                  }}
                >
                  <span>
                    <strong className="mono">{part.letter}</strong>
                    {part.label && (
                      <span style={{ color: 'var(--text-secondary)', marginLeft: 8 }}>
                        {part.label}
                      </span>
                    )}
                    <span className="mono" style={{ color: 'var(--text-muted)', marginLeft: 10, fontSize: 11 }}>
                      {part.fileSystem}
                    </span>
                  </span>
                  <span className="mono" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                    已用 {part.usedGB} GB / {part.totalGB} GB（剩余 {part.freeGB} GB · {usedPct}%）
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${usedPct}%`, background: barColor }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
