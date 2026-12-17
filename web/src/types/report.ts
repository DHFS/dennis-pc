/**
 * DennisPc 工作台核心数据结构定义
 * 与 scripts/parse-aida64.py 输出格式保持一致
 */

export interface ReportMeta {
  aidaVersion: string
  reportDate: string
  reportTime: string
  computerName: string
  os: string
  osVersion: string
  osInstallDate: string
  osLanguage: string
}

export interface CpuInfo {
  name: string
  fullName: string
  codename: string
  stepping: string
  instructionSets: string
  baseMHz: number | null
  currentMHz: number | null
  reportedTurboMHz: number | null
  multiplierRange: string
  vid: string
  l1Code: string
  l1Data: string
  l2: string
  l3: string
  socket: string
  process: string
  tdpW: number | null
  threads: number
  cores: number | null
  avgUsagePct: number | null
}

export interface MotherboardInfo {
  name: string
  chipset: string
  socket: string
  formFactor: string
  slots: string
  memorySlots: string
  integrated: string
  biosVersion: string
  biosDate: string
  uefiBoot: string
  secureBoot: string
}

export interface MemoryModule {
  slot: string
  name: string
  size: string
  type: string
  xmpSpeed: string
  jedecSpeed: string
  xmpVoltage: string
  manufactureDate: string
  dramVendor: string
}

export interface PageFile {
  path: string
  size?: string
}

export interface MemoryInfo {
  totalMB: number | null
  usedMB: number | null
  usagePct: number | null
  effectiveMHz: number | null
  busType: string
  bandwidth: string
  timings: string
  commandRate: string
  modules: MemoryModule[]
  pageFiles: PageFile[]
}

export interface GpuInfo {
  name: string
  codename: string
  architecture: string
  process: string
  transistors: string
  vram: string
  memoryType: string
  memoryBusWidth: string
  busType: string
  shaders: string
  tensorCores: string
  rtCores: string
  driverVersion: string
  driverDate: string
  vbios: string
  usagePct: number | null
  vramUsed: string
}

export interface DisplayInfo {
  name: string
  size: string
  aspect: string
  refreshRange: string
  manufactureDate: string
  resolution: string
  refreshHz: number | null
  scaling: string
}

export interface SensorItem {
  name: string
  value: number | null
  raw: string
  unit: string
}

export interface SensorsInfo {
  chip: string
  temperatures: SensorItem[]
  fans: SensorItem[]
  voltages: SensorItem[]
  currents: SensorItem[]
  power: SensorItem[]
}

export interface DriveInfo {
  model: string
  displayName: string
  detail: string
  kind: string
  external: boolean
  smartOk: boolean
  temperatureC: number | null
  healthPct: number | null
  percentageUsed: number | null
  readTB: number | null
  writtenTB: number | null
  powerOnHours: number | null
  powerCycles: number | null
  unsafeShutdowns: number | null
  mediaErrors: number | null
  availableSparePct: number | null
  reallocatedSectors: number | null
  pendingSectors: number | null
  uncorrectableSectors: number | null
  loadCycles: number | null
}

export interface PartitionInfo {
  letter: string
  label: string
  fileSystem: string
  totalGB: number | null
  usedGB: number | null
  freeGB: number | null
  freePct: number | null
}

export interface PhysicalDriveMap {
  model: string
  size: string
  letters: string[]
}

export interface StorageInfo {
  smartSummary: string
  drives: DriveInfo[]
  partitions: PartitionInfo[]
  physicalMap: PhysicalDriveMap[]
}

export interface NetworkAdapter {
  name: string
  type: string
  speed: string
  connected: boolean
}

export interface NetworkInfo {
  adapters: NetworkAdapter[]
}

export interface SystemRuntimeInfo {
  lastBoot: string
  uptime: string
  firstBoot: string
  totalRuntime: string
  longestRuntime: string
  restarts: number | null
  bsodCount: number | null
  processCount: number
}

export interface SecurityInfo {
  uac: string
  systemRestore: string
  dep: string
  secureBoot: string
  antivirus: string[]
  firewall: string[]
  lastSecurityUpdate: string
  updateCount: number
}

export interface EventLogInfo {
  from: string
  to: string
  counts: Record<string, number>
  criticalHints: Record<string, number>
}

export interface SoftwareInfo {
  installedCount: number
  autostartCount: number
}

export interface BenchmarkReference {
  cpu: string
  value: number | null
}

export interface BenchmarkItem {
  name: string
  category: 'memory' | 'cpu' | 'fpu'
  value: number | null
  unit: string
  rank: number
  total: number
  lowerIsBetter: boolean
  reference: BenchmarkReference[]
}

export interface ReportSnapshot {
  id: string
  meta: ReportMeta
  cpu: CpuInfo
  motherboard: MotherboardInfo
  memory: MemoryInfo
  gpu: GpuInfo
  display: DisplayInfo
  sensors: SensorsInfo
  storage: StorageInfo
  network: NetworkInfo
  system: SystemRuntimeInfo
  security: SecurityInfo
  eventLog: EventLogInfo
  software: SoftwareInfo
  benchmarks: BenchmarkItem[]
}

export type FindingLevel = 'warn' | 'info' | 'good'

export interface AnalysisFinding {
  id: string
  level: FindingLevel
  category: string
  title: string
  detail: string
  suggestion: string
}

export interface ReportAnalysis {
  reportId: string
  healthScore: number
  headline: string
  summary: string[]
  findings: AnalysisFinding[]
}

/** 烤机测试单次采样点，用于绘制水冷更换前后温度/频率/功耗曲线 */
export interface StressSamplePoint {
  elapsedSec: number
  cpuPackageTempC: number
  cpuCoreMaxTempC?: number
  cpuPowerW?: number
  cpuClockMHz?: number
  fanRpm?: number
  vrmTempC?: number
  throttlingPct?: number
}

export interface CoreThermalStat {
  core: string
  avgTempC: number
  maxTempC: number
}

/** 单次烤机测试会话数据结构（供更换水冷前后对比使用） */
export interface StressTestRun {
  id: string
  stage: 'before' | 'after'
  label: string
  coolerName: string
  date: string
  startTime?: string
  endTime?: string
  ambientTempC?: number | null
  durationMin: number
  sampleCount?: number
  stressItems: string[]
  idleTempC: number
  avgTempC: number
  maxTempC: number
  coreMaxTempC?: number
  surfaceMaxTempC?: number
  vrmMaxTempC?: number
  moboAvgTempC?: number
  avgPowerW?: number
  maxPowerW?: number
  avgVcoreV?: number
  maxVcoreV?: number
  avgClockMHz?: number
  minClockMHz?: number
  avgFanRpm?: number
  maxFanRpm?: number
  avgOptRpm?: number
  maxChassisRpm?: number
  throttled: boolean
  notes?: string
  coreStats?: CoreThermalStat[]
  samples: StressSamplePoint[]
}

export type NavTab =
  | 'overview'
  | 'hardware'
  | 'sensors'
  | 'storage'
  | 'system'
  | 'stress'
  | 'timeline'
