/**
 * 参数配置 · 容量与配额
 *
 * 平台对单库、单文件与用户建库数量设上限。
 * 降低配额不会删除已有内容，只阻止后续新增超出部分。
 * 形态与智能任务参数配置保持一致: 指标卡片 + 行内编辑即存。
 */
import { useState } from 'react'
import { Check, Pencil, X } from 'lucide-react'
import type { PlatformConfig } from './platform'

type QuotaKey = 'libraryDocLimit' | 'libraryStorageLimit' | 'fileSizeLimit' | 'userLibraryLimit'

const FIELDS: {
  key: QuotaKey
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

export function QuotaConfigSection({
  config,
  onChange,
}: {
  config: PlatformConfig
  onChange: (next: PlatformConfig) => void
}) {
  const [editingKey, setEditingKey] = useState<QuotaKey | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [error, setError] = useState('')

  const beginEdit = (field: (typeof FIELDS)[number]) => {
    setEditingKey(field.key)
    setEditingValue(String(config[field.key]))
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
    onChange({ ...config, [editingKey]: value })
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
              className={`h-[30px] w-[110px] rounded-[3px] border px-[8px] text-[14px] text-[#1D2129] outline-none ${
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
            {config[field.key]}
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
        <p className="rounded-[4px] bg-[#FFF7E8] px-[10px] py-[8px] text-[12px] leading-[18px] text-[#8A4B00]">
          降低配额不会删除已有内容；已超出部分保持只读，仅阻止新增。修改仅影响之后的上传与建库。
        </p>
      </div>
    </div>
  )
}
