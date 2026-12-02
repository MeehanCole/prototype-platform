/** 任务计划 Mock 数据：统一「定时任务 / 告警诊断」两类配置（告警规则在告警中心，本页只配触发范围） */
import type { TaskStatus } from './data'

export type ConfigType = 'scheduled' | 'alert'

export interface ConfigLastRun {
  taskId: string
  time: string
  status: TaskStatus
}

interface BaseConfig {
  id: string
  name: string
  enabled: boolean
  channels: string[]
  /** 创建人 / 创建时间 / 最近更新时间，列表用于管理追溯 */
  creator: string
  createdAt: string
  updatedAt: string
  lastRun?: ConfigLastRun
}

/** 定时任务：按周期主动执行分析场景 */
export interface ScheduledConfig extends BaseConfig {
  type: 'scheduled'
  scene: string
  scope: string
  focus?: string
  cron: string
  nextRunAt: string | null
  notifyOnlyOnRisk: boolean
}

export type AlertCategory = '内置告警' | '指标告警' | '日志告警' | '事件告警'

export interface AlertStrategyOption {
  name: string
  category: AlertCategory
}

/** 告警诊断：接收告警中心 Webhook 后自动诊断，按级别 / 类别 / 告警策略筛选 */
export interface AlertConfig extends BaseConfig {
  type: 'alert'
  severities: string[]
  categories: string[]
  scopeMode: 'all' | 'custom'
  scopeTargets: string[]
  /** 告警策略多选列表；空数组表示不过滤，多选之间取并集 (OR) */
  strategyFilter: string[]
  execMode: 'diagnose_and_propose' | 'diagnose_only'
  cooldownMinutes: number
}

export type TaskConfigItem = ScheduledConfig | AlertConfig

/** 管理员专属平台运维场景 (底层映射至技能管理 visibleTo=admin 的可定时只读技能) */
export const ADMIN_SCENE_OPTIONS = [
  '全平台 GPU 闲置算力与回收分析',
  '每日平台告警复盘简报',
  '平台巡检 AI 风险研判',
  '集群容量与配额水位周报',
]

/** 普通用户与管理员均可用的项目业务场景 (底层映射至技能管理 visibleTo=all 的可定时只读技能) */
export const USER_SCENE_OPTIONS = [
  '推理服务性能与异常日报',
  '个人算力实例闲置提醒',
  '模型 API 调用与消耗周报',
  '项目工作负载健康日报',
]

export const SCENE_OPTIONS = [...ADMIN_SCENE_OPTIONS, ...USER_SCENE_OPTIONS]

export const SCOPE_OPTIONS = [
  '全部集群',
  '指定集群：prod-gpu-cluster-01',
  '指定租户 / 命名空间：magic-pd2 / ai-serving',
]

export const CRON_OPTIONS = ['每天 08:00', '每天 08:30', '每周一 09:00', '每周五 17:00', '每月 1 日 09:00', '每 6 小时', '自定义 Cron']

export const CHANNEL_OPTIONS = ['蓝信', '企业微信', '邮件']

export const ALERT_SEVERITY_OPTIONS = ['严重 (Critical)', '重要 (Warning)', '一般 (Info)']
export const ALERT_CATEGORY_OPTIONS: AlertCategory[] = ['内置告警', '指标告警', '日志告警', '事件告警']

/** 告警中心 4 类告警策略候选（与「告警类别」一一对应，支持按类别联动筛选与多选） */
export const ALERT_STRATEGY_OPTIONS: AlertStrategyOption[] = [
  { name: 'KubePodCrashLooping', category: '内置告警' },
  { name: 'KubePodOOMKilled', category: '内置告警' },
  { name: 'NodeDiskUsageHigh', category: '内置告警' },
  { name: 'KubeNodeNotReady', category: '内置告警' },
  { name: 'GatewayP99LatencyHigh', category: '指标告警' },
  { name: 'GPUXidErrorRateHigh', category: '指标告警' },
  { name: 'Inference5xxSpike', category: '指标告警' },
  { name: 'OOMKillerLogBurst', category: '日志告警' },
  { name: 'InferenceTimeoutLogSpike', category: '日志告警' },
  { name: 'EtcdSlowApplyLog', category: '日志告警' },
  { name: 'PodEvictedEvent', category: '事件告警' },
  { name: 'ImagePullBackOffEvent', category: '事件告警' },
  { name: 'NodeOOMEvent', category: '事件告警' },
]
export const ALERT_SCOPE_TARGETS = [
  'prod-gpu-cluster-01',
  'magic-pd2 / modelmagic-service',
  'magic-pd2 / ai-serving',
  'ops-platform / core',
]
export const COOLDOWN_OPTIONS = [10, 15, 30, 60]

export const EXEC_MODE_LABEL: Record<AlertConfig['execMode'], string> = {
  diagnose_and_propose: '诊断 + 生成审批单',
  diagnose_only: '仅自动诊断',
}

/** 告警级别 / 类别短标签，用于列表「触发条件」列 */
export function shortSeverity(value: string): string {
  if (value.startsWith('严重')) return '严重'
  if (value.startsWith('重要')) return '重要'
  return '一般'
}

export const TASK_CONFIGS: TaskConfigItem[] = [
  {
    id: 'CFG-20261120-01',
    creator: '张虎',
    createdAt: '2026-11-20 10:12',
    updatedAt: '2026-11-29 09:40',
    type: 'scheduled',
    name: '全平台 GPU 闲置算力周报',
    scene: '全平台 GPU 闲置算力与回收分析',
    scope: 'prod-gpu-cluster-01',
    focus: '重点关注 7 天利用率低于 5% 的开发机与显存碎片',
    cron: '每周一 09:00',
    nextRunAt: '2026-12-07 09:00',
    enabled: true,
    channels: ['蓝信', '邮件'],
    notifyOnlyOnRisk: false,
    lastRun: { taskId: 'TASK-20261129-02', time: '2026-11-29 08:00', status: 'completed' },
  },
  {
    id: 'CFG-20261118-02',
    creator: '张虎',
    createdAt: '2026-11-18 15:03',
    updatedAt: '2026-11-30 08:21',
    type: 'scheduled',
    name: '每日值班告警复盘简报',
    scene: '每日平台告警复盘简报',
    scope: '全部集群',
    focus: '归纳高频告警 Top 5 与未闭环事项',
    cron: '每天 08:30',
    nextRunAt: '2026-12-02 08:30',
    enabled: true,
    channels: ['蓝信'],
    notifyOnlyOnRisk: true,
    lastRun: { taskId: 'TASK-20261128-09', time: '2026-11-28 08:30', status: 'failed' },
  },
  {
    id: 'CFG-20261125-03',
    creator: '李振',
    createdAt: '2026-11-25 11:47',
    updatedAt: '2026-11-30 09:12',
    type: 'scheduled',
    name: '推理服务 P99 延迟与异常日报',
    scene: '推理服务性能与异常日报',
    scope: 'magic-pd2 / ai-serving',
    focus: '重点跟踪 vllm-qwen-72b 晚高峰 P99 时延与 5xx 错误率',
    cron: '每天 09:00',
    nextRunAt: '2026-12-03 09:00',
    enabled: true,
    channels: ['企业微信'],
    notifyOnlyOnRisk: false,
    lastRun: { taskId: 'TASK-20261130-05', time: '2026-11-30 09:00', status: 'completed' },
  },
  {
    id: 'CFG-20261115-04',
    creator: '李振',
    createdAt: '2026-11-15 17:26',
    updatedAt: '2026-11-29 18:05',
    type: 'scheduled',
    name: '下班前开发机 GPU 闲置提醒',
    scene: '个人算力实例闲置提醒',
    scope: 'magic-pd2 / dev-workspace',
    focus: '排查连续 24 小时 GPU 利用率低于 5% 的容器实例',
    cron: '每天 18:00',
    nextRunAt: '2026-12-02 18:00',
    enabled: true,
    channels: ['蓝信'],
    notifyOnlyOnRisk: true,
    lastRun: { taskId: 'TASK-20261129-06', time: '2026-11-29 18:00', status: 'completed' },
  },
  {
    id: 'CFG-20261126-08',
    creator: '王倩',
    createdAt: '2026-11-26 14:20',
    updatedAt: '2026-11-26 14:20',
    type: 'scheduled',
    name: '项目模型 API 调用与消耗周报',
    scene: '模型 API 调用与消耗周报',
    scope: 'magic-pd2 / ai-serving',
    focus: '按 API Key 统计周 Token 消耗 Top 5 与限流明细',
    cron: '每周一 09:00',
    nextRunAt: null,
    enabled: false,
    channels: [],
    notifyOnlyOnRisk: false,
  },
  {
    id: 'CFG-20261126-05',
    creator: '张虎',
    createdAt: '2026-11-26 09:15',
    updatedAt: '2026-11-30 16:32',
    type: 'alert',
    name: '生产 GPU 集群严重告警自动诊断',
    severities: ['严重 (Critical)'],
    categories: ['内置告警', '指标告警'],
    scopeMode: 'custom',
    scopeTargets: ['prod-gpu-cluster-01'],
    strategyFilter: ['KubePodCrashLooping', 'KubePodOOMKilled'],
    execMode: 'diagnose_and_propose',
    cooldownMinutes: 30,
    enabled: true,
    channels: ['蓝信'],
    lastRun: { taskId: 'TASK-20261129-01', time: '2026-11-29 16:53', status: 'pending' },
  },
  {
    id: 'CFG-20261127-06',
    creator: '王倩',
    createdAt: '2026-11-27 13:58',
    updatedAt: '2026-11-28 10:11',
    type: 'alert',
    name: '推理服务日志告警根因分析',
    severities: ['严重 (Critical)', '重要 (Warning)'],
    categories: ['日志告警'],
    scopeMode: 'custom',
    scopeTargets: ['magic-pd2 / modelmagic-service', 'magic-pd2 / ai-serving'],
    strategyFilter: ['OOMKillerLogBurst'],
    execMode: 'diagnose_and_propose',
    cooldownMinutes: 15,
    enabled: true,
    channels: ['蓝信', '企业微信'],
    lastRun: { taskId: 'TASK-20261129-03', time: '2026-11-29 14:15', status: 'completed' },
  },
  {
    id: 'CFG-20261128-07',
    creator: '张虎',
    createdAt: '2026-11-28 20:04',
    updatedAt: '2026-11-28 20:04',
    type: 'alert',
    name: '全平台一般事件告警巡检诊断',
    severities: ['一般 (Info)'],
    categories: ['事件告警'],
    scopeMode: 'all',
    scopeTargets: [],
    strategyFilter: [],
    execMode: 'diagnose_only',
    cooldownMinutes: 60,
    enabled: false,
    channels: ['邮件'],
    lastRun: { taskId: 'TASK-20261129-04', time: '2026-11-29 16:58', status: 'running' },
  },
]

/** 简单由周期文案推导下次执行时间，仅用于原型演示 */
export function nextRunLabel(cron: string): string {
  if (cron.startsWith('每天')) return `明天 ${cron.replace('每天', '').trim()}`
  if (cron.startsWith('每周')) return '下周一 09:00'
  if (cron.startsWith('每月')) return '12 月 1 日 09:00'
  if (cron.startsWith('每 6 小时')) return '6 小时后'
  return '按自定义 Cron 计算'
}