/**
 * 参数配置 · 智能任务策略
 *
 * 平台级防风暴策略，收敛在此处，不进入任务计划业务列表:
 *   - 告警诊断最大并发数（默认 5）
 *   - 定时任务最大并发数（默认 2，与告警池隔离）
 *   - 告警恢复联动（默认开启）
 *
 * 形态与智能任务参数配置保持一致: 指标卡片 + 行内编辑即存。
 * 修改后对已运行任务不受影响，只影响之后触发的任务。
 */
import { useState } from 'react'
import { Check, Pencil, X } from 'lucide-react'
import type { TaskPolicy } from './platform'

type NumKey = 'alertConcurrency' | 'scheduledConcurrency'

const FIELDS: {
  key: NumKey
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

export function TaskPolicySection({
  policy,
  onChange,
}: {
  policy: TaskPolicy
  onChange: (next: TaskPolicy) => void
}) {
  const [editingKey, setEditingKey] = useState<NumKey | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [error, setError] = useState('')

  const beginEdit = (field: (typeof FIELDS)[number]) => {
    setEditingKey(field.key)
    setEditingValue(String(policy[field.key]))
    setError('')
  }

  const saveEdit = () => {
    if (!editingKey) return
    const field = FIELDS.find((item) => item.key === editingKey)
    if (!field) return
    const raw = editingValue.trim()
    const value = Number(raw)
    if (!raw || !Number.isInteger(value) || value < field.min || value > field.max) {
      setError(`请输入 ${field.min}-${field.max} 之间的整数`)
      return
    }
    onChange({ ...policy, [editingKey]: value })
    setEditingKey(null)
    setEditingValue('')
    setError('')
  }

  const renderMetric = (field: (typeof FIELDS)[number]) => (
    <div className="flex min-h-[112px] items-start justify-between gap-[16px] px-[20px] py-[18px]">
      <div className="min-w-0">
        <div className="text-[13px] text-[#4E5969]">{field.label}</div>
        {editingKey === field.key ? (
          <div className="mt-[8px] flex items-center gap-[6px]">
            <input
              autoFocus
              type="number"
              min={field.min}
              max={field.max}
              value={editingValue}
              onChange={(event) => {
                setEditingValue(event.target.value)
                setError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') saveEdit()
                if (event.key === 'Escape') {
                  setEditingKey(null)
                  setError('')
                }
              }}
              className={`h-[30px] w-[90px] rounded-[3px] border px-[8px] text-[14px] text-[#1D2129] outline-none ${
                error ? 'border-[#F53F3F]' : 'border-[#166EFF]'
              }`}
            />
            <span className="text-[12px] text-[#86909C]">{field.unit}</span>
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
              onClick={() => {
                setEditingKey(null)
                setError('')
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
        {error && editingKey === field.key ? (
          <p className="mt-[6px] text-[12px] leading-[18px] text-[#F53F3F]">{error}</p>
        ) : (
          <p className="mt-[6px] text-[12px] leading-[18px] text-[#86909C]">{field.desc}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => beginEdit(field)}
        className="mt-[2px] flex shrink-0 items-center gap-[4px] text-[12px] text-[#166EFF] hover:underline"
      >
        <Pencil className="h-[11px] w-[11px]" />
        编辑
      </button>
    </div>
  )

  return (
    <div>
      <div className="grid grid-cols-1 border-t border-[#E5E6EB] md:grid-cols-2">
        {FIELDS.map((field, index) => (
          <div
            key={field.key}
            className={`border-b border-[#E5E6EB] ${index % 2 === 0 ? 'md:border-r' : ''}`}
          >
            {renderMetric(field)}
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
            onClick={() => onChange({ ...policy, resolveAutoClose: !policy.resolveAutoClose })}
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
    </div>
  )
}
