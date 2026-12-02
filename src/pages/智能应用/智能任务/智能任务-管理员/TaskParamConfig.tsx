/**
 * 智能任务 · 参数配置（页内子页）
 *
 * 四个分区，与「系统设置 -> 参数配置」同源同构：
 *   1. 运行资源   —— 执行环境申请量 + 执行环境 / 并发 / 回收 / 响应时限
 *   2. 存储管理   —— 数据库与对象存储占用 + 会话清理 / 审计保留
 *   3. 容量与配额 —— 单库文档数 / 单库存储 / 单文件大小 / 单用户建库数
 *   4. 智能任务策略 —— 告警并发 / 定时并发 / 告警恢复联动（平台级防风暴）
 *
 * 持久化复用 localStorage: ikb-platform-settings-v1
 * 任一处（本页或系统设置页）修改后另一处同步生效。
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Check,
  Database,
  Gauge,
  HardDrive,
  Pencil,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react'

// ─── 数据模型与持久化 ────────────────────────────────────────────────────────────

export interface TaskQuota {
  libraryDocLimit: number
  libraryStorageLimit: number
  fileSizeLimit: number
  userLibraryLimit: number
}

export interface TaskPolicy {
  alertConcurrency: number
  scheduledConcurrency: number
  resolveAutoClose: boolean
}

export const DEFAULT_QUOTA: TaskQuota = {
  libraryDocLimit: 5000,
  libraryStorageLimit: 50,
  fileSizeLimit: 100,
  userLibraryLimit: 20,
}

export const DEFAULT_TASK_POLICY: TaskPolicy = {
  alertConcurrency: 5,
  scheduledConcurrency: 2,
  resolveAutoClose: true,
}

const SETTINGS_KEY = 'ikb-platform-settings-v1'
const SYNC_EVENT = 'aiops:platform-settings'

type Stored = { quota?: Partial<TaskQuota>; taskPolicy?: Partial<TaskPolicy> }

function readStored(): Stored {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    return raw ? (JSON.parse(raw) as Stored) : {}
  } catch {
    return {}
  }
}

function writeStored(patch: Stored) {
  try {
    const merged = { ...readStored(), ...patch }
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged))
  } catch {
    /* 存储不可用时仅保留本次会话 */
  }
  window.dispatchEvent(new Event(SYNC_EVENT))
}

// ─── 运行资源 / 存储管理 指标 ────────────────────────────────────────────────────

type MetricKey =
  | 'environmentLimit'
  | 'subagentConcurrency'
  | 'idleReclaim'
  | 'responseTimeout'
  | 'sessionCleanup'
  | 'auditRetention'

interface Metric {
  key: MetricKey
  label: string
  value: number
  unit: string
  description: string
}

const INITIAL_METRICS: Metric[] = [
  {
    key: 'environmentLimit',
    label: '执行环境数量上限',
    value: 50,
    unit: '个',
    description: '所有用户共享，包含预热和清理中的环境。',
  },
  {
    key: 'subagentConcurrency',
    label: '单轮子智能体并发上限',
    value: 4,
    unit: '个',
    description: '同一轮次可同时运行的子智能体数量。',
  },
  {
    key: 'idleReclaim',
    label: '闲置回收时间',
    value: 15,
    unit: '分钟',
    description: '仅回收符合条件的环境，不打断运行中的操作。',
  },
  {
    key: 'responseTimeout',
    label: '用户响应时限',
    value: 30,
    unit: '分钟',
    description: '审批和问题卡片等待用户处理的最长时间。',
  },
  {
    key: 'sessionCleanup',
    label: '会话自动清理',
    value: 30,
    unit: '天',
    description: '超过期限的会话与执行记录将自动清理。',
  },
  {
    key: 'auditRetention',
    label: '审计保留期限',
    value: 180,
    unit: '天',
    description: '审计日志在到期前始终可查询。',
  },
]

const QUOTA_FIELDS: {
  key: keyof TaskQuota
  label: string
  unit: string
  min: number
  max: number
  desc: string
}[] = [
  {
    key: 'libraryDocLimit',
    label: '单库文档数上限',
    unit: '篇',
    min: 100,
    max: 100000,
    desc: '单个知识库可容纳的文档数量，超出后阻止上传。',
  },
  {
    key: 'libraryStorageLimit',
    label: '单库存储上限',
    unit: 'GB',
    min: 1,
    max: 1000,
    desc: '按解析后的原文与切片计算，不含临时文件。',
  },
  {
    key: 'fileSizeLimit',
    label: '单文件大小上限',
    unit: 'MB',
    min: 1,
    max: 500,
    desc: '超过上限的文件在上传前即被拦截，不进入解析队列。',
  },
  {
    key: 'userLibraryLimit',
    label: '单用户可建知识库',
    unit: '个',
    min: 1,
    max: 200,
    desc: '按库创建人计数，被添加为成员的库不占用该配额。',
  },
]

type PolicyNumKey = 'alertConcurrency' | 'scheduledConcurrency'

const POLICY_FIELDS: {
  key: PolicyNumKey
  label: string
  unit: string
  min: number
  max: number
  desc: string
}[] = [
  {
    key: 'alertConcurrency',
    label: '告警诊断最大并发数',
    unit: '个',
    min: 1,
    max: 50,
    desc: '超出上限的告警任务排队或降级跳过，保护推理算力。',
  },
  {
    key: 'scheduledConcurrency',
    label: '定时任务最大并发数',
    unit: '个',
    min: 1,
    max: 20,
    desc: '与告警诊断池隔离，定时任务高峰不挤占告警算力。',
  },
]

// ─── 页面 ────────────────────────────────────────────────────────────────────────

export function TaskParamConfigPage() {
  const [metrics, setMetrics] = useState<Metric[]>(INITIAL_METRICS)
  const [editingKey, setEditingKey] = useState<MetricKey | null>(null)
  const [editingValue, setEditingValue] = useState('')

  const [quota, setQuota] = useState<TaskQuota>(() => ({ ...DEFAULT_QUOTA, ...readStored().quota }))
  const [editingQuotaKey, setEditingQuotaKey] = useState<keyof TaskQuota | null>(null)
  const [editingQuotaValue, setEditingQuotaValue] = useState('')
  const [quotaError, setQuotaError] = useState('')

  const [policy, setPolicy] = useState<TaskPolicy>(() => ({
    ...DEFAULT_TASK_POLICY,
    ...readStored().taskPolicy,
  }))
  const [editingPolicyKey, setEditingPolicyKey] = useState<PolicyNumKey | null>(null)
  const [editingPolicyValue, setEditingPolicyValue] = useState('')
  const [policyError, setPolicyError] = useState('')

  // 任一处修改后同步到本页
  useEffect(() => {
    const sync = () => {
      const stored = readStored()
      const nextQuota = { ...DEFAULT_QUOTA, ...stored.quota }
      const nextPolicy = { ...DEFAULT_TASK_POLICY, ...stored.taskPolicy }
      setQuota(nextQuota)
      setPolicy(nextPolicy)
      setQuotaError('')
      setPolicyError('')
    }
    window.addEventListener(SYNC_EVENT, sync)
    return () => window.removeEventListener(SYNC_EVENT, sync)
  }, [])

  // ── 运行资源 / 存储管理 的卡片级编辑 ──
  const beginEdit = (metric: Metric) => {
    setEditingKey(metric.key)
    setEditingValue(String(metric.value))
  }

  const saveEdit = () => {
    if (!editingKey || !editingValue.trim()) return
    const value = Number(editingValue)
    if (!Number.isFinite(value) || value < 1) return
    setMetrics((current) =>
      current.map((metric) => (metric.key === editingKey ? { ...metric, value } : metric)),
    )
    setEditingKey(null)
    setEditingValue('')
  }

  const runMetrics = metrics.filter((item) =>
    ['environmentLimit', 'subagentConcurrency', 'idleReclaim', 'responseTimeout'].includes(item.key),
  )
  const retentionMetrics = metrics.filter((item) =>
    ['sessionCleanup', 'auditRetention'].includes(item.key),
  )

  const renderMetric = (item: Metric) => (
    <div key={item.key} className="flex min-h-[112px] items-start justify-between gap-[16px] px-[20px] py-[18px]">
      <div className="min-w-0">
        <div className="text-[13px] text-[#4E5969]">{item.label}</div>
        {editingKey === item.key ? (
          <div className="mt-[8px] flex items-center gap-[6px]">
            <input
              autoFocus
              type="number"
              min={1}
              value={editingValue}
              onChange={(event) => setEditingValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') saveEdit()
                if (event.key === 'Escape') setEditingKey(null)
              }}
              className="h-[30px] w-[90px] rounded-[3px] border border-[#166EFF] px-[8px] text-[14px] text-[#1D2129] outline-none"
            />
            <span className="text-[12px] text-[#86909C]">{item.unit}</span>
            <button
              type="button"
              onClick={saveEdit}
              className="ml-[2px] flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[#00B42A] hover:bg-[#E8FFEA]"
              title="保存"
            >
              <Check className="h-[14px] w-[14px]" />
            </button>
            <button
              type="button"
              onClick={() => setEditingKey(null)}
              className="flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[#86909C] hover:bg-[#F2F3F5]"
              title="取消"
            >
              <X className="h-[14px] w-[14px]" />
            </button>
          </div>
        ) : (
          <div className="mt-[6px] text-[20px] font-medium leading-[26px] text-[#1D2129]">
            {item.value}
            <span className="ml-[4px] text-[13px] font-normal text-[#4E5969]">{item.unit}</span>
          </div>
        )}
        <p className="mt-[6px] text-[12px] leading-[18px] text-[#86909C]">{item.description}</p>
      </div>
      <button
        type="button"
        onClick={() => beginEdit(item)}
        className="mt-[2px] flex shrink-0 items-center gap-[4px] text-[12px] text-[#166EFF] hover:underline"
      >
        <Pencil className="h-[11px] w-[11px]" />
        编辑
      </button>
    </div>
  )

  // ── 容量与配额 ──
  const beginQuotaEdit = (field: (typeof QUOTA_FIELDS)[number]) => {
    setEditingQuotaKey(field.key)
    setEditingQuotaValue(String(quota[field.key]))
    setQuotaError('')
  }

  const saveQuotaEdit = () => {
    if (!editingQuotaKey) return
    const field = QUOTA_FIELDS.find((item) => item.key === editingQuotaKey)
    if (!field) return
    const raw = editingQuotaValue.trim()
    const value = Number(raw)
    if (!raw || !Number.isInteger(value) || value < field.min || value > field.max) {
      setQuotaError(`请输入 ${field.min}-${field.max} 之间的整数`)
      return
    }
    const merged: TaskQuota = { ...quota, [editingQuotaKey]: value }
    writeStored({ quota: merged })
    setQuota(merged)
    setEditingQuotaKey(null)
    setEditingQuotaValue('')
    setQuotaError('')
  }

  const renderQuotaMetric = (field: (typeof QUOTA_FIELDS)[number]) => (
    <div
      key={field.key}
      className="flex min-h-[112px] items-start justify-between gap-[16px] px-[20px] py-[18px]"
    >
      <div className="min-w-0">
        <div className="text-[13px] text-[#4E5969]">{field.label}</div>
        {editingQuotaKey === field.key ? (
          <div className="mt-[8px] flex items-center gap-[6px]">
            <input
              autoFocus
              type="number"
              min={field.min}
              max={field.max}
              value={editingQuotaValue}
              onChange={(event) => {
                setEditingQuotaValue(event.target.value)
                setQuotaError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') saveQuotaEdit()
                if (event.key === 'Escape') {
                  setEditingQuotaKey(null)
                  setQuotaError('')
                }
              }}
              className={`h-[30px] w-[110px] rounded-[3px] border px-[8px] text-[14px] text-[#1D2129] outline-none ${
                quotaError ? 'border-[#F53F3F]' : 'border-[#166EFF]'
              }`}
            />
            <span className="text-[12px] text-[#86909C]">{field.unit}</span>
            <button
              type="button"
              onClick={saveQuotaEdit}
              className="ml-[2px] flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[#00B42A] hover:bg-[#E8FFEA]"
              title="保存"
            >
              <Check className="h-[14px] w-[14px]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingQuotaKey(null)
                setQuotaError('')
              }}
              className="flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[#86909C] hover:bg-[#F2F3F5]"
              title="取消"
            >
              <X className="h-[14px] w-[14px]" />
            </button>
          </div>
        ) : (
          <div className="mt-[6px] text-[20px] font-medium leading-[26px] text-[#1D2129]">
            {quota[field.key]}
            <span className="ml-[4px] text-[13px] font-normal text-[#4E5969]">{field.unit}</span>
          </div>
        )}
        {quotaError && editingQuotaKey === field.key ? (
          <p className="mt-[6px] text-[12px] leading-[18px] text-[#F53F3F]">{quotaError}</p>
        ) : (
          <p className="mt-[6px] text-[12px] leading-[18px] text-[#86909C]">{field.desc}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => beginQuotaEdit(field)}
        className="mt-[2px] flex shrink-0 items-center gap-[4px] text-[12px] text-[#166EFF] hover:underline"
      >
        <Pencil className="h-[11px] w-[11px]" />
        编辑
      </button>
    </div>
  )

  // ── 智能任务策略 ──
  const beginPolicyEdit = (field: (typeof POLICY_FIELDS)[number]) => {
    setEditingPolicyKey(field.key)
    setEditingPolicyValue(String(policy[field.key]))
    setPolicyError('')
  }

  const savePolicyEdit = () => {
    if (!editingPolicyKey) return
    const field = POLICY_FIELDS.find((item) => item.key === editingPolicyKey)
    if (!field) return
    const raw = editingPolicyValue.trim()
    const value = Number(raw)
    if (!raw || !Number.isInteger(value) || value < field.min || value > field.max) {
      setPolicyError(`请输入 ${field.min}-${field.max} 之间的整数`)
      return
    }
    const merged: TaskPolicy = { ...policy, [editingPolicyKey]: value }
    writeStored({ taskPolicy: merged })
    setPolicy(merged)
    setEditingPolicyKey(null)
    setEditingPolicyValue('')
    setPolicyError('')
  }

  const toggleResolve = () => {
    const merged = { ...policy, resolveAutoClose: !policy.resolveAutoClose }
    writeStored({ taskPolicy: merged })
    setPolicy(merged)
  }

  const renderPolicyMetric = (field: (typeof POLICY_FIELDS)[number]) => (
    <div
      key={field.key}
      className="flex min-h-[112px] items-start justify-between gap-[16px] px-[20px] py-[18px]"
    >
      <div className="min-w-0">
        <div className="text-[13px] text-[#4E5969]">{field.label}</div>
        {editingPolicyKey === field.key ? (
          <div className="mt-[8px] flex items-center gap-[6px]">
            <input
              autoFocus
              type="number"
              min={field.min}
              max={field.max}
              value={editingPolicyValue}
              onChange={(event) => {
                setEditingPolicyValue(event.target.value)
                setPolicyError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') savePolicyEdit()
                if (event.key === 'Escape') {
                  setEditingPolicyKey(null)
                  setPolicyError('')
                }
              }}
              className={`h-[30px] w-[90px] rounded-[3px] border px-[8px] text-[14px] text-[#1D2129] outline-none ${
                policyError ? 'border-[#F53F3F]' : 'border-[#166EFF]'
              }`}
            />
            <span className="text-[12px] text-[#86909C]">{field.unit}</span>
            <button
              type="button"
              onClick={savePolicyEdit}
              className="ml-[2px] flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[#00B42A] hover:bg-[#E8FFEA]"
              title="保存"
            >
              <Check className="h-[14px] w-[14px]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingPolicyKey(null)
                setPolicyError('')
              }}
              className="flex h-[24px] w-[24px] items-center justify-center rounded-[3px] text-[#86909C] hover:bg-[#F2F3F5]"
              title="取消"
            >
              <X className="h-[14px] w-[14px]" />
            </button>
          </div>
        ) : (
          <div className="mt-[6px] text-[20px] font-medium leading-[26px] text-[#1D2129]">
            {policy[field.key]}
            <span className="ml-[4px] text-[13px] font-normal text-[#4E5969]">{field.unit}</span>
          </div>
        )}
        {policyError && editingPolicyKey === field.key ? (
          <p className="mt-[6px] text-[12px] leading-[18px] text-[#F53F3F]">{policyError}</p>
        ) : (
          <p className="mt-[6px] text-[12px] leading-[18px] text-[#86909C]">{field.desc}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => beginPolicyEdit(field)}
        className="mt-[2px] flex shrink-0 items-center gap-[4px] text-[12px] text-[#166EFF] hover:underline"
      >
        <Pencil className="h-[11px] w-[11px]" />
        编辑
      </button>
    </div>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="shrink-0 border-b border-[#E5E6EB] px-[24px] pt-[18px] pb-[14px]">
        <h1 className="text-[17px] font-semibold text-[#1D2129]">参数配置</h1>
        <p className="mt-[4px] text-[12px] text-[#86909C]">
          管理运行资源、存储留存、容量配额与智能任务防风暴策略
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-[#F5F7FA] px-[24px] py-[18px]">
        <div className="space-y-[16px]">
          {/* 1 运行资源 */}
          <section className="overflow-hidden rounded-[5px] border border-[#E5E6EB] bg-white">
            <div className="flex items-center gap-[8px] border-b border-[#E5E6EB] px-[20px] py-[14px]">
              <SlidersHorizontal className="h-[16px] w-[16px] text-[#166EFF]" />
              <h2 className="text-[14px] font-medium text-[#1D2129]">运行资源</h2>
            </div>
            <div className="px-[20px] pt-[14px]">
              <div className="flex flex-wrap items-center gap-x-[28px] gap-y-[8px] rounded-[3px] bg-[#F7F8FA] px-[14px] py-[11px] text-[12px]">
                <span className="text-[#4E5969]">每个执行环境的申请量</span>
                <span className="text-[#86909C]">
                  CPU <span className="text-[#1D2129]">0.2</span> 核
                </span>
                <span className="text-[#86909C]">
                  内存 <span className="text-[#1D2129]">256</span> MiB
                </span>
              </div>
            </div>
            <div className="mt-[14px] grid grid-cols-1 border-t border-[#E5E6EB] md:grid-cols-2">
              {runMetrics.map((item, index) => (
                <div
                  key={item.key}
                  className={`border-b border-[#E5E6EB] ${index % 2 === 0 ? 'md:border-r' : ''}`}
                >
                  {renderMetric(item)}
                </div>
              ))}
            </div>
          </section>

          {/* 2 存储管理 */}
          <section className="overflow-hidden rounded-[5px] border border-[#E5E6EB] bg-white">
            <div className="flex items-center gap-[8px] border-b border-[#E5E6EB] px-[20px] py-[14px]">
              <Database className="h-[16px] w-[16px] text-[#166EFF]" />
              <h2 className="text-[14px] font-medium text-[#1D2129]">存储管理</h2>
            </div>

            <div className="grid grid-cols-1 gap-[16px] px-[20px] py-[18px] xl:grid-cols-2">
              <StorageCard
                icon={<Database className="h-[16px] w-[16px] text-[#166EFF]" />}
                title="数据库"
                used="89.4 MiB"
                other="233.94 GiB"
                free="56.96 GiB"
                ownUsed="201.44 MiB"
                ownLabel="数据库占用"
                barWidth="w-[37%]"
                barColor="bg-[#1D4ED8]"
              />
              <StorageCard
                icon={<HardDrive className="h-[16px] w-[16px] text-[#166EFF]" />}
                title="对象存储"
                used="18.47 MiB"
                other="234.11 GiB"
                free="56.96 GiB"
                ownUsed="31.54 MiB"
                ownLabel="对象存储占用"
                barWidth="w-[79%]"
                barColor="bg-[#7DA6FF]"
              />
            </div>

            <div className="grid grid-cols-1 border-t border-[#E5E6EB] md:grid-cols-2">
              {retentionMetrics.map((item, index) => (
                <div key={item.key} className={`border-b border-[#E5E6EB] ${index === 0 ? 'md:border-r' : ''}`}>
                  {renderMetric(item)}
                </div>
              ))}
            </div>
          </section>

          {/* 3 容量与配额 */}
          <section className="overflow-hidden rounded-[5px] border border-[#E5E6EB] bg-white">
            <div className="flex items-center gap-[8px] border-b border-[#E5E6EB] px-[20px] py-[14px]">
              <Gauge className="h-[16px] w-[16px] text-[#166EFF]" />
              <h2 className="text-[14px] font-medium text-[#1D2129]">容量与配额</h2>
            </div>
            <div className="grid grid-cols-1 border-t border-[#E5E6EB] md:grid-cols-2">
              {QUOTA_FIELDS.map((field, index) => (
                <div
                  key={field.key}
                  className={`border-b border-[#E5E6EB] ${
                    index % 2 === 0 ? 'md:border-r' : ''
                  }`}
                >
                  {renderQuotaMetric(field)}
                </div>
              ))}
            </div>

            <div className="px-[20px] py-[18px]">
              <p className="rounded-[4px] bg-[#FFF7E8] px-[10px] py-[8px] text-[12px] leading-[18px] text-[#8A4B00]">
                降低配额不会删除已有内容；已超出部分保持只读，仅阻止新增。修改仅影响之后的上传与建库。
              </p>
            </div>
          </section>

          {/* 4 智能任务策略 */}
          <section className="overflow-hidden rounded-[5px] border border-[#E5E6EB] bg-white">
            <div className="flex items-center gap-[8px] border-b border-[#E5E6EB] px-[20px] py-[14px]">
              <ShieldAlert className="h-[16px] w-[16px] text-[#166EFF]" />
              <h2 className="text-[14px] font-medium text-[#1D2129]">智能任务策略</h2>
            </div>
            <div className="grid grid-cols-1 border-t border-[#E5E6EB] md:grid-cols-2">
              {POLICY_FIELDS.map((field, index) => (
                <div
                  key={field.key}
                  className={`border-b border-[#E5E6EB] ${index % 2 === 0 ? 'md:border-r' : ''}`}
                >
                  {renderPolicyMetric(field)}
                </div>
              ))}
            </div>

            <div className="px-[20px] py-[18px]">
              <div className="flex items-start justify-between gap-[16px]">
                <div className="min-w-0">
                  <div className="flex items-center gap-[8px]">
                    <span className="text-[13px] text-[#4E5969]">告警恢复联动</span>
                    <span
                      className={`rounded-[3px] px-[7px] py-[1px] text-[11px] ${
                        policy.resolveAutoClose
                          ? 'bg-[#E8FFEA] text-[#00B42A]'
                          : 'bg-[#F2F3F5] text-[#86909C]'
                      }`}
                    >
                      {policy.resolveAutoClose ? '已开启' : '已关闭'}
                    </span>
                  </div>
                  <p className="mt-[6px] text-[12px] leading-[18px] text-[#86909C]">
                    收到 resolved 事件时，自动作废对应的待确认变更单；已完成记录不受影响。
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={policy.resolveAutoClose}
                  aria-label="告警恢复联动"
                  onClick={toggleResolve}
                  className={`relative mt-[2px] h-[20px] w-[36px] shrink-0 cursor-pointer rounded-full transition-colors ${
                    policy.resolveAutoClose ? 'bg-[#166EFF]' : 'bg-[#C9CDD4]'
                  }`}
                >
                  <span
                    className={`absolute top-[2px] h-[16px] w-[16px] rounded-full bg-white transition-all ${
                      policy.resolveAutoClose ? 'left-[18px]' : 'left-[2px]'
                    }`}
                  />
                </button>
              </div>

              <p className="mt-[16px] rounded-[4px] bg-[#FFF7E8] px-[10px] py-[8px] text-[12px] leading-[18px] text-[#8A4B00]">
                修改后对已运行任务不受影响，只影响之后触发的任务。
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

// ─── 存储卡片 ────────────────────────────────────────────────────────────────────

function StorageCard({
  icon,
  title,
  used,
  ownLabel,
  ownUsed,
  other,
  free,
  barWidth,
  barColor,
}: {
  icon: ReactNode
  title: string
  used: string
  ownLabel: string
  ownUsed: string
  other: string
  free: string
  barWidth: string
  barColor: string
}) {
  return (
    <div className="rounded-[5px] border border-[#E5E6EB] p-[16px]">
      <div className="flex items-center gap-[7px]">
        {icon}
        <span className="text-[13px] font-medium text-[#1D2129]">{title}</span>
      </div>
      <div className="mt-[10px] text-[21px] font-semibold leading-[28px] text-[#1D2129]">{used}</div>
      <div className="mt-[14px] h-[10px] overflow-hidden rounded-full bg-[#E8F0FF]">
        <div className={`h-full rounded-full ${barWidth} ${barColor}`} />
      </div>
      <div className="mt-[7px] flex items-center justify-between text-[11px] text-[#86909C]">
        <span>{ownLabel}</span>
        <span>总容量 291.1 GiB</span>
      </div>
      <div className="mt-[14px] flex flex-wrap items-center gap-x-[18px] gap-y-[6px] text-[12px] text-[#4E5969]">
        <LegendDot className="bg-[#1D4ED8]" label={ownLabel} value={ownUsed} />
        <LegendDot className="bg-[#E8F0FF]" label="其他占用" value={other} />
        <LegendDot className="bg-[#F2F3F5] border border-[#D9DEE7]" label="可用空间" value={free} />
      </div>
    </div>
  )
}

function LegendDot({
  className,
  label,
  value,
}: {
  className: string
  label: string
  value: string
}) {
  return (
    <span className="inline-flex items-center gap-[5px]">
      <span className={`h-[7px] w-[7px] rounded-full ${className}`} />
      <span className="text-[#86909C]">{label}</span>
      <span className="text-[#1D2129]">{value}</span>
    </span>
  )
}
