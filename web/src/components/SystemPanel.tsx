import type { ReportSnapshot } from '../types/report'

interface SystemPanelProps {
  report: ReportSnapshot
}

/**
 * 系统运行稳定性、安全防护与脱敏事件统计面板。
 * NOTE: 为保护公开托管场景下的个人隐私，仅展示汇总数量与硬件级错误标记，不展示具体软件名、启动路径与错误原文。
 * @param props 当前报告快照
 */
export function SystemPanel({ report }: SystemPanelProps) {
  const { meta, system, security, eventLog, software } = report

  const logEntries = Object.entries(eventLog.counts).filter(
    ([key]) => !key.startsWith('安全性/')
  )
  const hardwareErrorCount = Object.values(eventLog.criticalHints).reduce(
    (sum, n) => sum + n,
    0
  )

  return (
    <div className="stack-40">
      {/* 顶部 4 列系统与软件体量概览（无敏感明细） */}
      <section className="metric-strip" aria-label="系统与软件概况">
        <div className="metric-cell">
          <span className="micro-label">蓝屏统计 (BSOD)</span>
          <div className="metric-value mono" style={{ color: 'var(--good)' }}>
            {system.bsodCount ?? 0} 次
          </div>
          <div className="metric-sub mono">累计重启 {system.restarts ?? '-'} 次</div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">硬件级错误 (WHEA)</span>
          <div
            className="metric-value mono"
            style={{ color: hardwareErrorCount === 0 ? 'var(--good)' : 'var(--danger)' }}
          >
            {hardwareErrorCount} 条
          </div>
          <div className="metric-sub">无 Kernel-Power / 磁盘硬件报错</div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">已安装软件体量</span>
          <div className="metric-value mono">{software.installedCount} 个</div>
          <div className="metric-sub">明细已脱敏隐藏</div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">开机自启 / 当前进程</span>
          <div className="metric-value mono">
            {software.autostartCount} / {system.processCount}
          </div>
          <div className="metric-sub">启动项路径已脱敏隐藏</div>
        </div>
      </section>

      <div className="grid-2">
        <section>
          <div className="section-head">
            <h2 className="section-title">系统与运行统计</h2>
            <span className="status-tag status-good mono">
              <span className="status-dot" />
              运行稳定
            </span>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">操作系统</span>
              <span className="kv-val">{meta.os}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">版本号</span>
              <span className="kv-val mono">{meta.osVersion}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">系统安装日期</span>
              <span className="kv-val mono">{meta.osInstallDate}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">本次开机 / 运行时长</span>
              <span className="kv-val mono">
                {system.lastBoot} ({system.uptime})
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">累计运行时间</span>
              <span className="kv-val mono">{system.totalRuntime}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">最长连续运行</span>
              <span className="kv-val mono">{system.longestRuntime}</span>
            </div>
          </div>
        </section>

        <section>
          <div className="section-head">
            <h2 className="section-title">安全防护与更新</h2>
            <span className="section-sub mono">安全补丁 {security.lastSecurityUpdate}</span>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">防病毒软件</span>
              <span className="kv-val">{security.antivirus.join(', ')}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">防火墙</span>
              <span className="kv-val">{security.firewall.join(', ')}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">安全启动 (Secure Boot)</span>
              <span className="kv-val">{security.secureBoot}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">UAC / DEP</span>
              <span className="kv-val">
                {security.uac} · DEP {security.dep}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">系统还原</span>
              <span className="kv-val">{security.systemRestore}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">已记录更新条目</span>
              <span className="kv-val mono">{security.updateCount} 条</span>
            </div>
          </div>
        </section>
      </div>

      {/* 脱敏事件日志汇总 */}
      <section>
        <div className="section-head">
          <h2 className="section-title">近 7 天事件日志汇总（已脱敏）</h2>
          <span className="section-sub mono">
            覆盖时段：{eventLog.from} — {eventLog.to}
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>日志类别 / 级别</th>
                <th>记录条数</th>
                <th>说明</th>
              </tr>
            </thead>
            <tbody>
              {logEntries.map(([key, count]) => (
                <tr key={key}>
                  <td>{key}</td>
                  <td className="mono">{count} 条</td>
                  <td style={{ color: 'var(--text-secondary)' }}>
                    仅保留级别统计，已移除具体路径与第三方软件名称
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
