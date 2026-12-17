import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ReportSnapshot } from '../types/report'

interface HardwarePanelProps {
  report: ReportSnapshot
}

/**
 * 硬件配置规格与 AIDA64 基准跑分面板（扁平两栏技术手册布局）
 * @param props 当前报告快照
 */
export function HardwarePanel({ report }: HardwarePanelProps) {
  const { cpu, motherboard, memory, gpu, display, network, benchmarks } = report

  const memoryBenchmarks = benchmarks.filter(
    (b) => b.category === 'memory' && !b.lowerIsBetter
  )
  const memoryLatency = benchmarks.find((b) => b.name === '内存延迟')
  const cpuBenchmarks = benchmarks.filter((b) => b.category !== 'memory')

  return (
    <div className="stack-40">
      <div className="grid-2">
        {/* CPU */}
        <section>
          <div className="section-head">
            <h2 className="section-title">处理器 (CPU)</h2>
            <span className="section-sub mono">{cpu.codename}</span>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">型号</span>
              <span className="kv-val mono">{cpu.name}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">核心 / 线程</span>
              <span className="kv-val mono">
                {cpu.cores} 核 / {cpu.threads} 线程 (步进 {cpu.stepping})
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">基准 / 当前 / 睿频</span>
              <span className="kv-val mono">
                {cpu.baseMHz} / {cpu.currentMHz} / {cpu.reportedTurboMHz ?? '-'} MHz
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">制程与功耗</span>
              <span className="kv-val mono">
                {cpu.process.split(',')[0]} · TDP {cpu.tdpW} W · VID {cpu.vid}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">缓存层级</span>
              <span className="kv-val mono">
                L1 {cpu.l1Code} + {cpu.l1Data} · L2 512KB×8 · L3 16MB
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">封装接口</span>
              <span className="kv-val mono">{cpu.socket}</span>
            </div>
          </div>
        </section>

        {/* 主板与 BIOS */}
        <section>
          <div className="section-head">
            <h2 className="section-title">主板与 BIOS</h2>
            <span className="status-tag status-warn mono">
              <span className="status-dot" />
              BIOS {motherboard.biosVersion}
            </span>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">主板型号</span>
              <span className="kv-val">{motherboard.name}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">芯片组 / 板型</span>
              <span className="kv-val mono">
                Intel {motherboard.chipset} · {motherboard.formFactor} ({motherboard.socket})
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">BIOS 版本与日期</span>
              <span className="kv-val mono">
                {motherboard.biosVersion} ({motherboard.biosDate})
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">UEFI / 安全启动</span>
              <span className="kv-val">
                UEFI: {motherboard.uefiBoot} · 安全启动: {motherboard.secureBoot}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">扩展插槽</span>
              <span className="kv-val mono">{motherboard.slots}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">板载特性</span>
              <span className="kv-val">{motherboard.integrated}</span>
            </div>
          </div>
        </section>

        {/* 显卡 */}
        <section>
          <div className="section-head">
            <h2 className="section-title">图形处理器 (GPU)</h2>
            <span className="section-sub mono">{gpu.architecture}</span>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">显卡型号</span>
              <span className="kv-val">{gpu.name}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">核心 / 工艺</span>
              <span className="kv-val mono">
                {gpu.codename} · {gpu.process} · {gpu.transistors} 晶体管
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">显存规格</span>
              <span className="kv-val mono">
                {gpu.vram} {gpu.memoryType} ({gpu.memoryBusWidth})
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">计算单元</span>
              <span className="kv-val mono">
                CUDA {gpu.shaders.split(' ')[0]} · Tensor {gpu.tensorCores} · RT {gpu.rtCores}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">总线接口</span>
              <span className="kv-val mono">{gpu.busType}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">驱动程序</span>
              <span className="kv-val mono">
                {gpu.driverVersion} ({gpu.driverDate})
              </span>
            </div>
          </div>
        </section>

        {/* 显示器与网络 */}
        <section>
          <div className="section-head">
            <h2 className="section-title">显示器与网络</h2>
            <span className="section-sub mono">
              {display.resolution} @ {display.refreshHz}Hz
            </span>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">显示器</span>
              <span className="kv-val">
                {display.name} ({display.size})
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">刷新率 / 缩放</span>
              <span className="kv-val mono">
                {display.refreshRange} · 缩放 {display.scaling}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">生产日期</span>
              <span className="kv-val">{display.manufactureDate}</span>
            </div>
            {network.adapters
              .filter((a) => !a.name.includes('Virtual') && !a.name.includes('Bluetooth'))
              .map((adapter) => (
                <div key={adapter.name} className="kv-row">
                  <span className="kv-key">
                    {adapter.type.includes('Wireless') ? 'Wi-Fi' : '有线网卡'}
                  </span>
                  <span className="kv-val mono">
                    {adapter.name} ·{' '}
                    <span style={{ color: adapter.connected ? 'var(--good)' : 'var(--text-muted)' }}>
                      {adapter.connected ? `已连接 (${adapter.speed})` : '未连接'}
                    </span>
                  </span>
                </div>
              ))}
          </div>
        </section>
      </div>

      {/* 内存条表格（扁平无嵌套卡片） */}
      <section>
        <div className="section-head">
          <h2 className="section-title">内存配置 · {memory.busType}</h2>
          <span className="section-sub mono">
            {memory.effectiveMHz} MHz · {memory.timings.split(' ')[0]} · CR {memory.commandRate}
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>插槽</th>
                <th>型号</th>
                <th>颗粒厂商</th>
                <th>容量与规格</th>
                <th>XMP 配置</th>
                <th>制造日期</th>
              </tr>
            </thead>
            <tbody>
              {memory.modules.map((mod) => (
                <tr key={mod.slot}>
                  <td className="mono">{mod.slot}</td>
                  <td>{mod.name}</td>
                  <td className="mono">{mod.dramVendor}</td>
                  <td className="mono" style={{ color: 'var(--text-secondary)' }}>
                    {mod.size}
                  </td>
                  <td className="mono">
                    {mod.xmpSpeed} @ {mod.xmpVoltage}
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{mod.manufactureDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* AIDA64 基准跑分 */}
      {benchmarks.length > 0 && (
        <section>
          <div className="section-head">
            <h2 className="section-title">AIDA64 基准跑分</h2>
            <span className="section-sub mono">
              内存延迟 {memoryLatency?.value ?? '-'} {memoryLatency?.unit ?? ''}（参考榜 #
              {memoryLatency?.rank ?? '-'}/{memoryLatency?.total ?? '-'}）
            </span>
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="micro-label" style={{ marginBottom: 14 }}>
                内存带宽测试 (MB/秒)
              </div>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={memoryBenchmarks} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke="#242421" vertical={false} />
                    <XAxis dataKey="name" stroke="#73736c" fontSize={12} tickLine={false} />
                    <YAxis stroke="#73736c" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(243, 243, 239, 0.04)' }}
                      contentStyle={{
                        background: '#151513',
                        border: '1px solid #363631',
                        borderRadius: 4,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="value" fill="#e5e5df" radius={[2, 2, 0, 0]} name="带宽 (MB/s)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>CPU / FPU 项目</th>
                    <th>本机得分</th>
                    <th>参考榜排名</th>
                  </tr>
                </thead>
                <tbody>
                  {cpuBenchmarks.map((item) => (
                    <tr key={item.name}>
                      <td>{item.name}</td>
                      <td className="mono">
                        {item.value?.toLocaleString()} {item.unit}
                      </td>
                      <td className="mono" style={{ color: 'var(--text-secondary)' }}>
                        #{item.rank} / {item.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
