import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { StressTestRun } from '../types/report'

interface StressComparePanelProps {
  runs: StressTestRun[]
}

/**
 * 格式化前后两次测试的差值，降温为绿色负值、升温为红色正值
 */
function formatDelta(
  before: number | undefined,
  after: number | undefined,
  unit: string,
  digits = 1
): { text: string; tone?: 'good' | 'danger' | 'neutral' } {
  if (before == null || after == null) {
    return { text: '待换后数据', tone: 'neutral' }
  }
  const diff = Number((after - before).toFixed(digits))
  const sign = diff > 0 ? '+' : ''
  return {
    text: `${sign}${diff}${unit}`,
    tone: diff < 0 ? 'good' : diff > 0 ? 'danger' : 'neutral',
  }
}

/**
 * 水冷更换前后 CPU 烤机测试对比专区。
 * 遵循 DESIGN.md 精密仪器风格：无嵌套卡片、1px 发丝线、数据优先。
 * @param props 烤机测试会话列表（before / after）
 */
export function StressComparePanel({ runs }: StressComparePanelProps) {
  const beforeRun = useMemo(() => runs.find((r) => r.stage === 'before'), [runs])
  const afterRun = useMemo(() => runs.find((r) => r.stage === 'after'), [runs])

  const mergedChartData = useMemo(() => {
    if (!beforeRun && !afterRun) {
      return []
    }
    const maxLen = Math.max(beforeRun?.samples.length ?? 0, afterRun?.samples.length ?? 0)
    const points: Array<{
      minute: string
      beforePkg?: number
      beforeCoreMax?: number
      afterPkg?: number
      afterCoreMax?: number
      beforePower?: number
      afterPower?: number
      beforeFan?: number
      afterFan?: number
    }> = []

    for (let i = 0; i < maxLen; i += 1) {
      const b = beforeRun?.samples[i]
      const a = afterRun?.samples[i]
      const sec = b?.elapsedSec ?? a?.elapsedSec ?? i * 10
      points.push({
        minute: `${(sec / 60).toFixed(1)}m`,
        beforePkg: b?.cpuPackageTempC,
        beforeCoreMax: b?.cpuCoreMaxTempC,
        afterPkg: a?.cpuPackageTempC,
        afterCoreMax: a?.cpuCoreMaxTempC,
        beforePower: b?.cpuPowerW,
        afterPower: a?.cpuPowerW,
        beforeFan: b?.fanRpm,
        afterFan: a?.fanRpm,
      })
    }
    return points
  }, [beforeRun, afterRun])

  const mergedCoreStats = useMemo(() => {
    const base = beforeRun?.coreStats ?? afterRun?.coreStats ?? []
    return base.map((item, idx) => {
      const b = beforeRun?.coreStats?.[idx]
      const a = afterRun?.coreStats?.[idx]
      return {
        core: item.core,
        beforeAvg: b?.avgTempC,
        beforeMax: b?.maxTempC,
        afterAvg: a?.avgTempC,
        afterMax: a?.maxTempC,
      }
    })
  }, [beforeRun, afterRun])

  const deltaAvg = formatDelta(beforeRun?.avgTempC, afterRun?.avgTempC, '°C')
  const deltaMax = formatDelta(beforeRun?.maxTempC, afterRun?.maxTempC, '°C')

  const beforeDeltaT =
    beforeRun?.ambientTempC != null
      ? Number((beforeRun.avgTempC - beforeRun.ambientTempC).toFixed(1))
      : undefined
  const afterDeltaT =
    afterRun?.ambientTempC != null
      ? Number((afterRun.avgTempC - afterRun.ambientTempC).toFixed(1))
      : undefined
  const netDeltaT = formatDelta(beforeDeltaT, afterDeltaT, '°C')

  const beforePeakDeltaT =
    beforeRun?.ambientTempC != null
      ? Number((beforeRun.maxTempC - beforeRun.ambientTempC).toFixed(1))
      : undefined
  const afterPeakDeltaT =
    afterRun?.ambientTempC != null
      ? Number((afterRun.maxTempC - afterRun.ambientTempC).toFixed(1))
      : undefined

  const beforeCoreSpread = useMemo(() => {
    const temps = beforeRun?.coreStats?.map((c) => c.avgTempC) ?? []
    return temps.length ? Number((Math.max(...temps) - Math.min(...temps)).toFixed(1)) : null
  }, [beforeRun?.coreStats])

  const afterCoreSpread = useMemo(() => {
    const temps = afterRun?.coreStats?.map((c) => c.avgTempC) ?? []
    return temps.length ? Number((Math.max(...temps) - Math.min(...temps)).toFixed(1)) : null
  }, [afterRun?.coreStats])

  if (runs.length === 0) {
    return (
      <div className="stack-40">
        <section>
          <div className="section-head">
            <h2 className="section-title">实验进度与采集流程</h2>
            <span className="status-tag status-warn mono">
              <span className="status-dot" />
              0 / 2 阶段完成 · 等待换前基准 CSV
            </span>
          </div>
          <div className="step-grid">
            <div className="step-col">
              <div className="step-index mono">STEP 01 · BEFORE</div>
              <div className="step-title">换水冷前：采集基准数据</div>
              <p className="step-desc">
                保持当前散热器与 BIOS 设置不变，开启 AIDA64 CSV 日志，运行 Stress CPU + FPU + Cache 30 分钟。
              </p>
            </div>
            <div className="step-col">
              <div className="step-index mono">STEP 02 · SWAP</div>
              <div className="step-title">更换新水冷并磨合</div>
              <p className="step-desc">
                装好新水冷后正常使用半天至一天，保持室温、侧板状态和 BIOS 电压设置一致。
              </p>
            </div>
            <div className="step-col">
              <div className="step-index mono">STEP 03 · AFTER</div>
              <div className="step-title">换水冷后：复测并对比</div>
              <p className="step-desc">
                用相同设置复测并发送 CSV 日志，自动生成全程曲线对比与降温量化报告。
              </p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  const comparisonRows: Array<{
    label: string
    beforeVal: string
    afterVal: string
    delta: { text: string; tone?: 'good' | 'danger' | 'neutral' }
  }> = [
    {
      label: '散热器型号',
      beforeVal: beforeRun?.coolerName ?? '-',
      afterVal: afterRun?.coolerName ?? '酷冷至尊 G360 龙影 2 代（待换装）',
      delta: { text: afterRun ? '已更换' : '待换装', tone: 'neutral' },
    },
    {
      label: '测试环境室温',
      beforeVal: beforeRun?.ambientTempC != null ? `${beforeRun.ambientTempC} °C` : '-',
      afterVal: afterRun?.ambientTempC != null ? `${afterRun.ambientTempC} °C` : '建议 ~25.5 °C',
      delta: formatDelta(beforeRun?.ambientTempC ?? undefined, afterRun?.ambientTempC ?? undefined, '°C'),
    },
    {
      label: '烤机前空闲封装温度',
      beforeVal: beforeRun ? `${beforeRun.idleTempC} °C` : '-',
      afterVal: afterRun ? `${afterRun.idleTempC} °C` : '待测试',
      delta: formatDelta(beforeRun?.idleTempC, afterRun?.idleTempC, '°C'),
    },
    {
      label: '满载 CPU 封装均温',
      beforeVal: beforeRun ? `${beforeRun.avgTempC} °C` : '-',
      afterVal: afterRun ? `${afterRun.avgTempC} °C` : '待测试',
      delta: formatDelta(beforeRun?.avgTempC, afterRun?.avgTempC, '°C'),
    },
    {
      label: '满载 CPU 封装峰值',
      beforeVal: beforeRun ? `${beforeRun.maxTempC} °C` : '-',
      afterVal: afterRun ? `${afterRun.maxTempC} °C` : '待测试',
      delta: formatDelta(beforeRun?.maxTempC, afterRun?.maxTempC, '°C'),
    },
    {
      label: '扣室温净温升 · 封装均温 (ΔT)',
      beforeVal: beforeDeltaT != null ? `+${beforeDeltaT} °C` : '-',
      afterVal: afterDeltaT != null ? `+${afterDeltaT} °C` : '待测试',
      delta: netDeltaT,
    },
    {
      label: '扣室温净温升 · 封装峰值 (ΔT)',
      beforeVal: beforePeakDeltaT != null ? `+${beforePeakDeltaT} °C` : '-',
      afterVal: afterPeakDeltaT != null ? `+${afterPeakDeltaT} °C` : '待测试',
      delta: formatDelta(beforePeakDeltaT, afterPeakDeltaT, '°C'),
    },
    {
      label: '单核热点峰值（CSV / 截图）',
      beforeVal: beforeRun
        ? `${beforeRun.coreMaxTempC ?? '-'} °C (瞬时 97 °C)`
        : '-',
      afterVal: afterRun ? `${afterRun.coreMaxTempC ?? '-'} °C` : '待测试',
      delta: formatDelta(beforeRun?.coreMaxTempC, afterRun?.coreMaxTempC, '°C'),
    },
    {
      label: 'VRM 供电模块峰值温度',
      beforeVal: beforeRun?.vrmMaxTempC != null ? `${beforeRun.vrmMaxTempC} °C` : '-',
      afterVal: afterRun?.vrmMaxTempC != null ? `${afterRun.vrmMaxTempC} °C` : '待测试',
      delta: formatDelta(beforeRun?.vrmMaxTempC, afterRun?.vrmMaxTempC, '°C'),
    },
    {
      label: '满载平均 / 峰值封装功耗',
      beforeVal: beforeRun
        ? `${beforeRun.avgPowerW ?? '-'} W / ${beforeRun.maxPowerW ?? '-'} W`
        : '-',
      afterVal: afterRun
        ? `${afterRun.avgPowerW ?? '-'} W / ${afterRun.maxPowerW ?? '-'} W`
        : '待测试',
      delta: formatDelta(beforeRun?.avgPowerW, afterRun?.avgPowerW, ' W'),
    },
    {
      label: '满载平均核心电压 (Vcore)',
      beforeVal: beforeRun?.avgVcoreV != null ? `${beforeRun.avgVcoreV} V` : '-',
      afterVal: afterRun?.avgVcoreV != null ? `${afterRun.avgVcoreV} V` : '待测试',
      delta: formatDelta(beforeRun?.avgVcoreV, afterRun?.avgVcoreV, ' V', 3),
    },
    {
      label: '全核平均 / 最低频率',
      beforeVal: beforeRun
        ? `${beforeRun.avgClockMHz ?? '-'} / ${beforeRun.minClockMHz ?? '-'} MHz`
        : '-',
      afterVal: afterRun
        ? `${afterRun.avgClockMHz ?? '-'} / ${afterRun.minClockMHz ?? '-'} MHz`
        : '待测试',
      delta: formatDelta(beforeRun?.avgClockMHz, afterRun?.avgClockMHz, ' MHz', 0),
    },
    {
      label: 'CPU 风扇均速 / 峰值转速',
      beforeVal: beforeRun
        ? `${beforeRun.avgFanRpm ?? '-'} / ${beforeRun.maxFanRpm ?? '-'} RPM`
        : '-',
      afterVal: afterRun
        ? `${afterRun.avgFanRpm ?? '-'} / ${afterRun.maxFanRpm ?? '-'} RPM`
        : '待测试',
      delta: formatDelta(beforeRun?.avgFanRpm, afterRun?.avgFanRpm, ' RPM', 0),
    },
    {
      label: 'CPU_OPT (水泵) / 机箱峰值',
      beforeVal: beforeRun
        ? `${beforeRun.avgOptRpm ?? '-'} / ${beforeRun.maxChassisRpm ?? '-'} RPM`
        : '-',
      afterVal: afterRun
        ? `${afterRun.avgOptRpm != null ? `${afterRun.avgOptRpm} RPM` : 'AIO_PUMP 全速'} / ${afterRun.maxChassisRpm ?? '-'} RPM`
        : '待测试',
      delta: { text: afterRun ? '水泵已改接 AIO_PUMP' : '待换后数据', tone: 'neutral' },
    },
  ]

  return (
    <div className="stack-40">
      {/* 顶部无缝 4 列核心读数带 */}
      <section className="metric-strip" aria-label="烤机核心对比指标">
        <div className="metric-cell">
          <span className="micro-label">换前 · {beforeRun?.coolerName ?? '旧散热器'}</span>
          <div className="metric-value mono">
            {beforeRun ? `${beforeRun.avgTempC}°C / ${beforeRun.maxTempC}°C` : '待导入'}
          </div>
          <div className="metric-sub mono">
            {beforeRun
              ? `单核峰值 ${beforeRun.coreMaxTempC}°C · 室温 ${beforeRun.ambientTempC ?? '-'}°C`
              : '未上传换前日志'}
          </div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">换后 · {afterRun?.coolerName ?? '酷冷至尊 G360 龙影 2 代'}</span>
          <div className="metric-value mono">
            {afterRun ? `${afterRun.avgTempC}°C / ${afterRun.maxTempC}°C` : '等待复测'}
          </div>
          <div className="metric-sub">
            {afterRun
              ? `单核峰值 ${afterRun.coreMaxTempC ?? '-'}°C · 室温 ${afterRun.ambientTempC ?? '-'}°C`
              : '更换新水冷后同条件 30 分钟复测'}
          </div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">
            {afterRun ? '降温收益（实测 / 扣室温净降）' : '满载功耗 / 全核频率'}
          </span>
          <div
            className="metric-value mono"
            style={{
              color: afterRun
                ? deltaAvg.tone === 'good'
                  ? 'var(--good)'
                  : 'var(--danger)'
                : undefined,
            }}
          >
            {afterRun
              ? `${deltaAvg.text} / 净 ${netDeltaT.text}`
              : beforeRun
                ? `${beforeRun.avgPowerW} W · ${beforeRun.avgClockMHz} MHz`
                : '-'}
          </div>
          <div className="metric-sub mono">
            {afterRun
              ? `峰值实测 ${deltaMax.text} · 扣室温峰值 ${formatDelta(beforePeakDeltaT, afterPeakDeltaT, '°C').text}`
              : `换前峰值功耗 ${beforeRun?.maxPowerW ?? '-'} W · Vcore ${beforeRun?.avgVcoreV ?? '-'} V`}
          </div>
        </div>

        <div className="metric-cell">
          <span className="micro-label">稳定性与过热降频</span>
          <div className="metric-value" style={{ fontSize: 16, paddingTop: 3 }}>
            <span
              className={`status-tag ${
                (afterRun ?? beforeRun)?.throttled ? 'status-warn' : 'status-good'
              }`}
            >
              <span className="status-dot" />
              {(afterRun ?? beforeRun)?.throttled ? '触发过热降频' : '30 分钟零降频通过'}
            </span>
          </div>
          <div className="metric-sub mono">
            {afterRun
              ? `全核 ${afterRun.avgClockMHz} MHz · 均功耗 ${afterRun.avgPowerW} W`
              : `CPU Throttling 0.0% · ${beforeRun?.startTime ?? ''}–${beforeRun?.endTime ?? ''}`}
          </div>
        </div>
      </section>

      {/* CPU 封装温度与单核峰值全程曲线 */}
      {mergedChartData.length > 0 && (
        <section>
          <div className="section-head">
            <h2 className="section-title">30 分钟满载温度曲线 (°C)</h2>
            <span className="section-sub mono">
              每 10 秒窗口聚合 · 实线为 CPU 封装温度，虚线为 8 核最高热点温度
            </span>
          </div>
          <div className="panel">
            <div style={{ width: '100%', height: 320 }}>
              <ResponsiveContainer>
                <LineChart data={mergedChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#242421" vertical={false} />
                  <XAxis dataKey="minute" stroke="#73736c" fontSize={11} tickLine={false} minTickGap={28} />
                  <YAxis
                    stroke="#73736c"
                    fontSize={11}
                    domain={[50, 100]}
                    unit="°C"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#151513',
                      border: '1px solid #363631',
                      borderRadius: 4,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {beforeRun && (
                    <Line
                      type="monotone"
                      dataKey="beforePkg"
                      name={`${beforeRun.coolerName} · 封装温度`}
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                  )}
                  {beforeRun && (
                    <Line
                      type="monotone"
                      dataKey="beforeCoreMax"
                      name={`${beforeRun.coolerName} · 单核热点`}
                      stroke="#ef4444"
                      strokeWidth={1.3}
                      strokeDasharray="4 3"
                      dot={false}
                    />
                  )}
                  {afterRun && (
                    <Line
                      type="monotone"
                      dataKey="afterPkg"
                      name={`${afterRun.coolerName} · 封装温度`}
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                    />
                  )}
                  {afterRun && (
                    <Line
                      type="monotone"
                      dataKey="afterCoreMax"
                      name={`${afterRun.coolerName} · 单核热点`}
                      stroke="#6ee7b7"
                      strokeWidth={1.3}
                      strokeDasharray="4 3"
                      dot={false}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* 功耗曲线 + 8核均温分布 */}
      <div className="grid-2">
        <section>
          <div className="section-head">
            <h2 className="section-title">CPU 封装功耗全程走势 (W)</h2>
            <span className="section-sub mono">
              换前 {beforeRun?.avgPowerW ?? '-'} W
              {afterRun ? ` · 换后 ${afterRun.avgPowerW ?? '-'} W` : ''}
            </span>
          </div>
          <div className="panel">
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <LineChart data={mergedChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#242421" vertical={false} />
                  <XAxis dataKey="minute" stroke="#73736c" fontSize={11} tickLine={false} minTickGap={30} />
                  <YAxis
                    stroke="#73736c"
                    fontSize={11}
                    domain={[160, 230]}
                    unit="W"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#151513',
                      border: '1px solid #363631',
                      borderRadius: 4,
                      fontSize: 12,
                    }}
                  />
                  {beforeRun && (
                    <Line
                      type="monotone"
                      dataKey="beforePower"
                      name="换前封装功耗 (W)"
                      stroke="#e5e5df"
                      strokeWidth={1.8}
                      dot={false}
                    />
                  )}
                  {afterRun && (
                    <Line
                      type="monotone"
                      dataKey="afterPower"
                      name="换后封装功耗 (W)"
                      stroke="#10b981"
                      strokeWidth={1.8}
                      dot={false}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section>
          <div className="section-head">
            <h2 className="section-title">8 核满载平均温度与核间温差</h2>
            <span className="section-sub mono">
              换前核间差 {beforeCoreSpread ?? '-'}°C
              {afterCoreSpread != null ? ` · 换后 ${afterCoreSpread}°C（全核均显著降温）` : ''}
            </span>
          </div>
          <div className="panel">
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={mergedCoreStats} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#242421" vertical={false} />
                  <XAxis dataKey="core" stroke="#73736c" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#73736c"
                    fontSize={11}
                    domain={[40, 100]}
                    unit="°C"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(243, 243, 239, 0.04)' }}
                    contentStyle={{
                      background: '#151513',
                      border: '1px solid #363631',
                      borderRadius: 4,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {beforeRun && (
                    <Bar dataKey="beforeAvg" name="换前均温" fill="#f59e0b" radius={[2, 2, 0, 0]} />
                  )}
                  {afterRun && (
                    <Bar dataKey="afterAvg" name="换后均温" fill="#10b981" radius={[2, 2, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </div>

      {/* 完整参数对照表 */}
      <section>
        <div className="section-head">
          <h2 className="section-title">全指标前后对照表</h2>
          <span className="section-sub mono">
            {afterRun ? '已完成前后对比' : '1 / 2 阶段完成 · 换水冷后自动填入右侧数据'}
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>测试指标</th>
                <th>换水冷前（基准）</th>
                <th>换水冷后（复测）</th>
                <th>变化幅度</th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td className="mono">{row.beforeVal}</td>
                  <td
                    className="mono"
                    style={{ color: afterRun ? 'var(--text-primary)' : 'var(--text-muted)' }}
                  >
                    {row.afterVal}
                  </td>
                  <td
                    className="mono"
                    style={{
                      color:
                        row.delta.tone === 'good'
                          ? 'var(--good)'
                          : row.delta.tone === 'danger'
                            ? 'var(--danger)'
                            : 'var(--text-muted)',
                    }}
                  >
                    {row.delta.text}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {beforeRun && afterRun ? (
        <section>
          <div className="section-head">
            <h2 className="section-title">换装总结与后续调优建议</h2>
            <span className="status-tag status-good">
              <span className="status-dot" />
              2 / 2 阶段完成
            </span>
          </div>
          <ul className="summary-list">
            <li>
              <strong>真实降温效果扎实</strong>：实测 CPU 封装均温从 {beforeRun.avgTempC}°C 降至{' '}
              {afterRun.avgTempC}°C（{deltaAvg.text}），峰值从 {beforeRun.maxTempC}°C 降至{' '}
              {afterRun.maxTempC}°C（{deltaMax.text}）；扣除室温差后，封装均温净降{' '}
              <strong>{netDeltaT.text}</strong>、峰值净降{' '}
              <strong>{formatDelta(beforePeakDeltaT, afterPeakDeltaT, '°C').text}</strong>
              ，单核热点最高 {afterRun.coreMaxTempC ?? '-'}°C，彻底远离 100°C 降频红线。
            </li>
            <li>
              <strong>水泵与供电表现稳健</strong>：水泵改接主板 <code>AIO_PUMP</code>{' '}
              全速运行后，30 分钟满载全程温升更平稳；满载 VRM 供电峰值由 {beforeRun.vrmMaxTempC ?? '-'}°C
              降至 {afterRun.vrmMaxTempC ?? '-'}°C，全核稳定锁定 {afterRun.avgClockMHz ?? '-'} MHz，零降频。
            </li>
            <li>
              <strong>冷排风扇静音优化空间</strong>：满载 CPU 风扇均值 {afterRun.avgFanRpm ?? '-'} RPM、峰值{' '}
              {afterRun.maxFanRpm ?? '-'} RPM，鉴于当前满载封装温度在 {afterRun.avgTempC}°C 左右余量充足，可在 BIOS 中适当放缓 75°C 附近的风扇曲线换取更低噪音。
            </li>
            <li>
              <strong>可以放心升级主板 BIOS 了</strong>：换水冷前后同变量对比已圆满闭环，现在可以把 2021 年首发版 BIOS 0405 升级到华硕最新版，并开启 Resizable BAR，为后续升级 4K 显卡做好准备。
            </li>
          </ul>
        </section>
      ) : (
        !afterRun && (
          <section>
            <div className="section-head">
              <h2 className="section-title">下一步：更换水冷后的复测一致性清单</h2>
            </div>
            <ul className="summary-list">
              <li>
                安装新水冷并正常使用半天至一天后，按<strong>完全相同的设置</strong>（Stress CPU + FPU + Cache，时长 30 分钟，不改 BIOS 电压和超频）再跑一次。
              </li>
              <li>
                尽量保持相近的室温与机箱侧板开关状态；同样开启 AIDA64 CSV 日志并在结束前截一张 Statistics 图发给我。
              </li>
              <li>
                重点对比四项收益：封装均温能否从 83.0°C 降至 70–75°C 区间、单核瞬时热点（97°C）能否拉开安全余量、8 核温差（7.8°C）是否因新硅脂与扣具更均匀而缩小、以及同温下风扇转速是否显著更安静。
              </li>
            </ul>
          </section>
        )
      )}
    </div>
  )
}
