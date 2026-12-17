import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ReportSnapshot } from '../types/report'

interface SensorsPanelProps {
  report: ReportSnapshot
}

/**
 * 温度语义色：仅区分正常 / 偏暖 / 高温 / 危险，不使用装饰性渐变色
 */
function getTempColor(temp: number | null): string {
  if (temp == null) return '#73736c'
  if (temp >= 85) return '#ef4444'
  if (temp >= 65) return '#f59e0b'
  if (temp >= 45) return '#e5e5df'
  return '#10b981'
}

/**
 * 传感器与散热快照面板
 * @param props 当前报告快照
 */
export function SensorsPanel({ report }: SensorsPanelProps) {
  const { sensors } = report

  const coreTemps = useMemo(
    () =>
      sensors.temperatures
        .filter((t) => t.name.includes('核心 #'))
        .map((t) => ({
          name: t.name.replace('CPU #1/', ''),
          value: t.value ?? 0,
        })),
    [sensors.temperatures]
  )

  const otherTemps = useMemo(
    () => sensors.temperatures.filter((t) => !t.name.includes('核心 #')),
    [sensors.temperatures]
  )

  return (
    <div className="stack-40">
      <div className="grid-2">
        <section>
          <div className="section-head">
            <h2 className="section-title">CPU 8 核温度分布</h2>
            <span className="section-sub mono">{sensors.chip.split(' ')[0]}</span>
          </div>
          <div className="panel">
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={coreTemps} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#242421" vertical={false} />
                  <XAxis dataKey="name" stroke="#73736c" fontSize={12} tickLine={false} />
                  <YAxis
                    stroke="#73736c"
                    fontSize={11}
                    domain={[0, 100]}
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
                  <Bar dataKey="value" radius={[2, 2, 0, 0]} name="温度 (°C)">
                    {coreTemps.map((entry) => (
                      <Cell key={entry.name} fill={getTempColor(entry.value)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section>
          <div className="section-head">
            <h2 className="section-title">主板 / 显卡 / 硬盘温度</h2>
            <span className="section-sub mono">单位 °C</span>
          </div>
          <div className="kv-list">
            {otherTemps.map((item) => (
              <div key={item.name} className="kv-row">
                <span className="kv-key">{item.name}</span>
                <span
                  className="kv-val mono"
                  style={{ color: getTempColor(item.value), fontWeight: 600 }}
                >
                  {item.raw}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid-3">
        <section>
          <div className="section-head">
            <h2 className="section-title">冷却风扇 / 水泵</h2>
          </div>
          <div className="kv-list">
            {sensors.fans.map((fan) => (
              <div key={fan.name} className="kv-row">
                <span className="kv-key">{fan.name}</span>
                <span
                  className="kv-val mono"
                  style={{
                    color: (fan.value ?? 0) > 4000 ? 'var(--warn)' : 'var(--text-primary)',
                  }}
                >
                  {fan.raw}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="section-head">
            <h2 className="section-title">功耗读数</h2>
          </div>
          <div className="kv-list">
            {sensors.power.map((item) => (
              <div key={item.name} className="kv-row">
                <span className="kv-key">{item.name}</span>
                <span className="kv-val mono">{item.raw}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="section-head">
            <h2 className="section-title">关键电压</h2>
          </div>
          <div className="kv-list">
            {sensors.voltages.map((v) => (
              <div key={v.name} className="kv-row">
                <span className="kv-key">{v.name}</span>
                <span className="kv-val mono">{v.raw}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
