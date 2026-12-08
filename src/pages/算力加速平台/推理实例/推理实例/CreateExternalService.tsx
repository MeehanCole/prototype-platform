/**
 * 创建外部推理实例 (按截图 1:1 还原)
 * 子视图: 由「外部推理实例」Tab 的「创建」或卡片「编辑」进入，返回箭头/取消回到外部推理实例列表
 */
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, Check, ChevronDown, Eye, EyeOff, Plus, X } from 'lucide-react'
import { AnthropicIcon, OpenAiIcon } from './_shared'
import { cn } from '@/lib/utils'

const LABEL_W = 'w-[88px]'
const FIELD_W = 'w-[400px]'
const INPUT =
  'h-8 rounded-[2px] border border-[#d9dce3] bg-white px-2.5 text-[12px] text-[#1f2329] outline-none placeholder:text-[#c9cdd4] focus:border-[#1668ff]'

const DEFAULT_VENDORS = [
  'DeepSeek',
  'OpenAI',
  '阿里云通义',
  '智谱 AI',
  '月之暗面',
  '百度千帆',
  '火山方舟',
  'Anthropic',
]

const MODEL_TYPES = [
  '对话模型 (Chat)',
  '补全模型 (Completion)',
  '向量模型 (Embedding)',
  '重排模型 (Rerank)',
  '多模态模型 (Multimodal)',
]

const PRESET_TAGS = ['对话', '推理', '代码', '长文本', '工具调用', '多模态', '数学', '视觉理解']

export interface ExternalServicePayload {
  name: string
  description?: string
  vendor: string
  /** 主展示地址（兼容旧字段，优先取 OpenAI 或 Anthropic） */
  endpoint: string
  openaiEndpoint?: string
  anthropicEndpoint?: string
  modelType?: string
  model: string
  modelIntro?: string
  apiKey?: string
  logoUrl?: string
  tags?: string[]
  contextLength?: string
  paramSize?: string
}

/** 分区标题: 蓝色竖条 + 标题 */
function Section({
  title,
  children,
  divider = true,
}: {
  title: string
  children: ReactNode
  divider?: boolean
}) {
  return (
    <section className={cn(divider && 'mt-6 pt-5 border-t border-[#f0f1f3]')}>
      <h2 className="flex items-center gap-1.5 text-[13px] font-medium text-[#1f2329]">
        <span className="h-3 w-[3px] rounded-sm bg-[#1668ff]" />
        {title}
      </h2>
      <div className="mt-3.5 space-y-3">{children}</div>
    </section>
  )
}

/** 行内灰色实心圆 i 提示 */
function InlineTip({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-[#8f959e]">
      <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[#646a73] text-[9px] font-bold leading-none text-white">
        i
      </span>
      <span>{text}</span>
    </span>
  )
}

/** 表单行 */
function Field({
  label,
  required,
  tip,
  error,
  alignTop,
  children,
}: {
  label: string
  required?: boolean
  tip?: string
  error?: string
  alignTop?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        className={cn(
          'shrink-0 whitespace-nowrap text-right text-[12px] text-[#1f2329]',
          LABEL_W,
          alignTop ? 'pt-1.5 leading-5' : 'leading-8',
        )}
      >
        {label}
        {required && <span className="text-[#f53f3f]"> *</span>}
      </span>
      <div className="min-w-0 flex-1">
        <div className={cn('flex flex-wrap gap-3', alignTop ? 'items-start' : 'items-center')}>
          {children}
          {tip && (
            <div className={cn(alignTop && 'flex h-8 items-center')}>
              <InlineTip text={tip} />
            </div>
          )}
        </div>
        {error && <p className="mt-1 text-[11px] text-[#f53f3f]">{error}</p>}
      </div>
    </div>
  )
}

/** 默认蓝色 3D 立方体模型 Logo */
function DefaultCubeLogo() {
  return (
    <svg width="52" height="52" viewBox="0 0 64 64" fill="none" aria-hidden>
      <path d="M32 6L56 19.5V44.5L32 58L8 44.5V19.5L32 6Z" fill="#2B52F5" />
      <path d="M32 6L56 19.5L32 33L8 19.5L32 6Z" fill="#3B63FF" />
      <path d="M32 33L56 19.5V44.5L32 58V33Z" fill="#2346E8" />
      <path
        d="M32 33V58M32 33L8 19.5M32 33L56 19.5"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CreateExternalService({
  mode = 'create',
  initial,
  onBack,
  onSubmit,
}: {
  mode?: 'create' | 'edit'
  initial?: ExternalServicePayload | null
  onBack: () => void
  onSubmit: (payload: ExternalServicePayload) => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [vendor, setVendor] = useState(initial?.vendor && initial.vendor !== '-' ? initial.vendor : '')
  const [vendorOpen, setVendorOpen] = useState(false)
  const [vendorInput, setVendorInput] = useState('')
  const [vendors, setVendors] = useState<string[]>(DEFAULT_VENDORS)

  const initOpenai = initial?.openaiEndpoint ?? (initial?.anthropicEndpoint ? '' : initial?.endpoint ?? '')
  const initAnthropic = initial?.anthropicEndpoint ?? ''
  const [enableOpenai, setEnableOpenai] = useState(
    initial ? Boolean(initOpenai) || !initAnthropic : true,
  )
  const [enableAnthropic, setEnableAnthropic] = useState(Boolean(initAnthropic))
  const [openaiEndpoint, setOpenaiEndpoint] = useState(initOpenai)
  const [anthropicEndpoint, setAnthropicEndpoint] = useState(initAnthropic)
  const [modelType, setModelType] = useState(initial?.modelType ?? '')
  const [modelTypeOpen, setModelTypeOpen] = useState(false)

  const [model, setModel] = useState(initial?.model ?? '')
  const [modelIntro, setModelIntro] = useState(initial?.modelIntro ?? '')
  const [apiKey, setApiKey] = useState(initial?.apiKey ?? '')
  const [showKey, setShowKey] = useState(false)
  const [logoUrl, setLogoUrl] = useState(initial?.logoUrl ?? '')

  const [tags, setTags] = useState<string[]>(initial?.tags ?? [])
  const [tagOpen, setTagOpen] = useState(false)
  const [tagInput, setTagInput] = useState('')

  const [contextLength, setContextLength] = useState(initial?.contextLength ?? '')
  const [paramSize, setParamSize] = useState(initial?.paramSize ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoUrl(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  const handleSubmit = () => {
    const nextErr: Record<string, string> = {}
    if (!name.trim()) nextErr.name = '请输入实例名称'
    if (!vendor.trim()) nextErr.vendor = '请选择或输入模型厂商'
    if (!enableOpenai && !enableAnthropic) {
      nextErr.endpoint = '请至少启用并配置一种协议的访问地址'
    } else {
      if (enableOpenai && !openaiEndpoint.trim()) {
        nextErr.openaiEndpoint = '请输入 OpenAI 协议访问地址'
      }
      if (enableAnthropic && !anthropicEndpoint.trim()) {
        nextErr.anthropicEndpoint = '请输入 Anthropic 协议访问地址'
      }
    }
    if (!modelType.trim()) nextErr.modelType = '请选择模型类型'
    if (!model.trim()) nextErr.model = '请输入模型名称'
    if (!modelIntro.trim()) nextErr.modelIntro = '请输入模型介绍'

    if (Object.keys(nextErr).length > 0) {
      setErrors(nextErr)
      return
    }

    const nextOpenai = enableOpenai ? openaiEndpoint.trim() : undefined
    const nextAnthropic = enableAnthropic ? anthropicEndpoint.trim() : undefined

    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      vendor: vendor.trim() || '-',
      endpoint: nextOpenai ?? nextAnthropic ?? '',
      openaiEndpoint: nextOpenai,
      anthropicEndpoint: nextAnthropic,
      modelType,
      model: model.trim(),
      modelIntro: modelIntro.trim(),
      apiKey: apiKey.trim() || undefined,
      logoUrl: logoUrl || undefined,
      tags,
      contextLength: contextLength.trim() || undefined,
      paramSize: paramSize.trim() || undefined,
    })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {/* 页头 */}
      <div className="flex h-10 shrink-0 items-center gap-2.5 border-b border-[#e5e6eb] px-6">
        <button
          type="button"
          onClick={onBack}
          className="text-[#646a73] transition-colors hover:text-[#1668ff]"
          title="返回外部推理实例"
        >
          <ArrowLeft size={15} />
        </button>
        <span className="h-3.5 w-px bg-[#d9dce3]" />
        <h1 className="text-[14px] font-medium text-[#1f2329]">
          {mode === 'edit' ? '编辑外部推理实例' : '创建外部推理实例'}
        </h1>
      </div>

      {/* 表单主体 */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {/* 基本信息 */}
        <Section title="基本信息" divider={false}>
          <Field label="实例名称" required error={errors.name}>
            <div className={cn('relative', FIELD_W)}>
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value.slice(0, 56))
                  clearError('name')
                }}
                placeholder="请输入实例名称"
                className={cn(INPUT, 'w-full pr-14', errors.name && 'border-[#f53f3f]')}
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#c9cdd4]">
                {name.length} / 56
              </span>
            </div>
          </Field>

          <Field label="实例描述" alignTop>
            <div className={cn('relative', FIELD_W)}>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value.slice(0, 500))}
                className="h-[84px] w-full resize-y rounded-[2px] border border-[#d9dce3] bg-white px-2.5 py-1.5 text-[12px] text-[#1f2329] outline-none placeholder:text-[#c9cdd4] focus:border-[#1668ff]"
              />
              <span className="pointer-events-none absolute bottom-1.5 right-3 text-[11px] text-[#c9cdd4]">
                {description.length} / 500
              </span>
            </div>
          </Field>
        </Section>

        {/* 模型信息 */}
        <Section title="模型信息">
          {/* 模型厂商（支持选择与手动输入回车） */}
          <Field
            label="模型厂商"
            required
            tip="如果未找到选项，请手动输入并回车确认"
            error={errors.vendor}
          >
            <div className={cn('relative', FIELD_W)}>
              <button
                type="button"
                onClick={() => setVendorOpen((v) => !v)}
                className={cn(
                  'flex h-8 w-full items-center justify-between rounded-[2px] border bg-white px-2.5 text-left text-[12px]',
                  errors.vendor ? 'border-[#f53f3f]' : vendorOpen ? 'border-[#1668ff]' : 'border-[#d9dce3] hover:border-[#1668ff]',
                )}
              >
                <span className={cn('truncate', !vendor && 'text-[#c9cdd4]')}>
                  {vendor || '请选择厂商'}
                </span>
                <ChevronDown
                  size={13}
                  className={cn('shrink-0 text-[#8f959e] transition-transform', vendorOpen && 'rotate-180')}
                />
              </button>

              {vendorOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setVendorOpen(false)} />
                  <div className="absolute left-0 right-0 top-[34px] z-20 rounded-[2px] border border-[#e5e6eb] bg-white py-1 shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
                    <div className="border-b border-[#f0f1f3] px-2 pb-1.5 pt-1">
                      <input
                        value={vendorInput}
                        onChange={(e) => setVendorInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && vendorInput.trim()) {
                            e.preventDefault()
                            const val = vendorInput.trim()
                            if (!vendors.includes(val)) setVendors((prev) => [val, ...prev])
                            setVendor(val)
                            setVendorInput('')
                            setVendorOpen(false)
                            clearError('vendor')
                          }
                        }}
                        placeholder="搜索或输入新厂商后回车"
                        className="h-7 w-full rounded-[2px] border border-[#d9dce3] px-2 text-[12px] text-[#1f2329] outline-none focus:border-[#1668ff]"
                      />
                    </div>
                    <div className="max-h-[180px] overflow-y-auto">
                      {vendors
                        .filter((v) => !vendorInput.trim() || v.toLowerCase().includes(vendorInput.trim().toLowerCase()))
                        .map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => {
                              setVendor(v)
                              setVendorOpen(false)
                              clearError('vendor')
                            }}
                            className={cn(
                              'flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] hover:bg-[#f7f8fa]',
                              vendor === v ? 'text-[#1668ff]' : 'text-[#1f2329]',
                            )}
                          >
                            <span>{v}</span>
                            {vendor === v && <Check size={12} />}
                          </button>
                        ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </Field>

          {/* 访问地址：仅保留 OpenAI 与 Anthropic 两类协议胶囊开关 */}
          <Field
            label="访问地址"
            required
            alignTop
            tip="填写模型服务的完整访问 URL，如 OpenAI 的 /v1/chat/completions、/v1/responses 或 Anthropic 的 /v1/messages"
            error={errors.endpoint}
          >
            <div className={cn('space-y-2', FIELD_W)}>
              <div className="flex h-8 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (enableOpenai && !enableAnthropic) return
                    setEnableOpenai(!enableOpenai)
                    clearError('endpoint')
                    clearError('openaiEndpoint')
                  }}
                  title={enableOpenai && !enableAnthropic ? '至少保留一种接口协议' : '点击启用/关闭 OpenAI 协议'}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-[12px] transition-all',
                    enableOpenai
                      ? 'border-[#1668ff] bg-[#f2f7ff] font-medium text-[#1f2329]'
                      : 'border-dashed border-[#d0d5dd] bg-white text-[#8f959e] hover:border-[#8f959e] hover:text-[#4e5969]',
                    enableOpenai && !enableAnthropic && 'cursor-not-allowed',
                  )}
                >
                  <OpenAiIcon size={13} className={enableOpenai ? 'text-[#4e5969]' : 'text-[#a8adb7]'} />
                  <span>OpenAI</span>
                  {enableOpenai ? (
                    <Check size={12} strokeWidth={2.5} className="text-[#1668ff]" />
                  ) : (
                    <Plus size={12} className="text-[#a8adb7]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (enableAnthropic && !enableOpenai) return
                    setEnableAnthropic(!enableAnthropic)
                    clearError('endpoint')
                    clearError('anthropicEndpoint')
                  }}
                  title={enableAnthropic && !enableOpenai ? '至少保留一种接口协议' : '点击启用/关闭 Anthropic 协议'}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-[12px] transition-all',
                    enableAnthropic
                      ? 'border-[#1668ff] bg-[#f2f7ff] font-medium text-[#1f2329]'
                      : 'border-dashed border-[#d0d5dd] bg-white text-[#8f959e] hover:border-[#8f959e] hover:text-[#4e5969]',
                    enableAnthropic && !enableOpenai && 'cursor-not-allowed',
                  )}
                >
                  <AnthropicIcon size={12} className={enableAnthropic ? 'text-[#4e5969]' : 'text-[#a8adb7]'} />
                  <span>Anthropic</span>
                  {enableAnthropic ? (
                    <Check size={12} strokeWidth={2.5} className="text-[#1668ff]" />
                  ) : (
                    <Plus size={12} className="text-[#a8adb7]" />
                  )}
                </button>
              </div>

              {enableOpenai && (
                <div>
                  <div
                    className={cn(
                      'flex h-8 w-full items-center gap-2 rounded-[2px] border bg-white pl-2 pr-2.5 transition-colors focus-within:border-[#1668ff]',
                      errors.openaiEndpoint ? 'border-[#f53f3f]' : 'border-[#d9dce3]',
                    )}
                  >
                    <span
                      title="OpenAI 协议地址"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-[#f2f3f5] text-[#4e5969]"
                    >
                      <OpenAiIcon size={12} />
                    </span>
                    <input
                      value={openaiEndpoint}
                      onChange={(e) => {
                        setOpenaiEndpoint(e.target.value)
                        clearError('openaiEndpoint')
                      }}
                      placeholder="请输入 OpenAI 协议访问地址"
                      className="min-w-0 flex-1 bg-transparent text-[12px] text-[#1f2329] outline-none placeholder:text-[#c9cdd4]"
                    />
                    <span className="shrink-0 select-none text-[10px] text-[#a8adb7]">OpenAI</span>
                  </div>
                  {errors.openaiEndpoint && (
                    <p className="mt-1 text-[11px] text-[#f53f3f]">{errors.openaiEndpoint}</p>
                  )}
                </div>
              )}

              {enableAnthropic && (
                <div>
                  <div
                    className={cn(
                      'flex h-8 w-full items-center gap-2 rounded-[2px] border bg-white pl-2 pr-2.5 transition-colors focus-within:border-[#1668ff]',
                      errors.anthropicEndpoint ? 'border-[#f53f3f]' : 'border-[#d9dce3]',
                    )}
                  >
                    <span
                      title="Anthropic 协议地址"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-[#f2f3f5] text-[#4e5969]"
                    >
                      <AnthropicIcon size={11} />
                    </span>
                    <input
                      value={anthropicEndpoint}
                      onChange={(e) => {
                        setAnthropicEndpoint(e.target.value)
                        clearError('anthropicEndpoint')
                      }}
                      placeholder="请输入 Anthropic 协议访问地址"
                      className="min-w-0 flex-1 bg-transparent text-[12px] text-[#1f2329] outline-none placeholder:text-[#c9cdd4]"
                    />
                    <span className="shrink-0 select-none text-[10px] text-[#a8adb7]">Anthropic</span>
                  </div>
                  {errors.anthropicEndpoint && (
                    <p className="mt-1 text-[11px] text-[#f53f3f]">{errors.anthropicEndpoint}</p>
                  )}
                </div>
              )}
            </div>
          </Field>

          {/* 模型类型 */}
          <Field label="模型类型" required error={errors.modelType}>
            <div className={cn('relative', FIELD_W)}>
              <button
                type="button"
                onClick={() => setModelTypeOpen((v) => !v)}
                className={cn(
                  'flex h-8 w-full items-center justify-between rounded-[2px] border bg-white px-2.5 text-left text-[12px]',
                  errors.modelType
                    ? 'border-[#f53f3f]'
                    : modelTypeOpen
                      ? 'border-[#1668ff]'
                      : 'border-[#d9dce3] hover:border-[#1668ff]',
                )}
              >
                <span className={cn('truncate', !modelType && 'text-[#c9cdd4]')}>
                  {modelType || '请选择模型类型'}
                </span>
                <ChevronDown
                  size={13}
                  className={cn('shrink-0 text-[#8f959e] transition-transform', modelTypeOpen && 'rotate-180')}
                />
              </button>

              {modelTypeOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setModelTypeOpen(false)} />
                  <div className="absolute left-0 right-0 top-[34px] z-20 rounded-[2px] border border-[#e5e6eb] bg-white py-1 shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
                    {MODEL_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setModelType(t)
                          setModelTypeOpen(false)
                          clearError('modelType')
                        }}
                        className={cn(
                          'flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] hover:bg-[#f7f8fa]',
                          modelType === t ? 'text-[#1668ff]' : 'text-[#1f2329]',
                        )}
                      >
                        <span>{t}</span>
                        {modelType === t && <Check size={12} />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </Field>

          {/* 模型名称 */}
          <Field
            label="模型名称"
            required
            tip="填写模型服务提供的模型名称"
            error={errors.model}
          >
            <div className={cn('relative', FIELD_W)}>
              <input
                value={model}
                onChange={(e) => {
                  setModel(e.target.value.slice(0, 56))
                  clearError('model')
                }}
                placeholder="请输入模型名称"
                className={cn(INPUT, 'w-full pr-14', errors.model && 'border-[#f53f3f]')}
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#c9cdd4]">
                {model.length} / 56
              </span>
            </div>
          </Field>

          {/* 模型介绍 */}
          <Field label="模型介绍" required alignTop error={errors.modelIntro}>
            <textarea
              value={modelIntro}
              onChange={(e) => {
                setModelIntro(e.target.value)
                clearError('modelIntro')
              }}
              placeholder="请输入模型介绍"
              className={cn(
                'h-[116px] resize-y rounded-[2px] border border-[#d9dce3] bg-white px-2.5 py-2 text-[12px] text-[#1f2329] outline-none placeholder:text-[#c9cdd4] focus:border-[#1668ff]',
                FIELD_W,
                errors.modelIntro && 'border-[#f53f3f]',
              )}
            />
          </Field>

          {/* 访问凭证 */}
          <Field label="访问凭证" tip="填写模型服务的鉴权密钥">
            <div className={cn('relative', FIELD_W)}>
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="请输入访问凭证(如果是本系统提供的服务，可不填写)"
                className={cn(INPUT, 'w-full pr-8')}
              />
              <button
                type="button"
                aria-label={showKey ? '隐藏访问凭证' : '显示访问凭证'}
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8f959e] hover:text-[#1f2329]"
              >
                {showKey ? <Eye size={13} /> : <EyeOff size={13} />}
              </button>
            </div>
          </Field>

          {/* 模型 Logo */}
          <Field label="模型 Logo" alignTop>
            <div className="space-y-1.5">
              <div className="flex items-center gap-3">
                {/* 预览框 */}
                <div className="flex h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-[2px] border border-[#e5e6eb] bg-white">
                  {logoUrl ? (
                    <img src={logoUrl} alt="模型 Logo" className="h-full w-full object-contain p-1.5" />
                  ) : (
                    <DefaultCubeLogo />
                  )}
                </div>

                {/* 上传按钮框 */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-[88px] w-[88px] items-center justify-center rounded-[2px] border border-dashed border-[#d9dce3] bg-[#fafbfc] text-[#646a73] transition-colors hover:border-[#1668ff] hover:text-[#1668ff]"
                  title="点击上传模型 Logo"
                >
                  <Plus size={20} strokeWidth={1.5} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleUploadLogo}
                  className="hidden"
                />
              </div>
              <p className="text-[11px] text-[#8f959e]">
                点击上传模型 Logo，支持 PNG、JPG 格式，建议不小于40*40
              </p>
            </div>
          </Field>

          {/* 模型标签 */}
          <Field label="模型标签" tip="支持多选标签，按回车键确认输入">
            <div className={cn('relative', FIELD_W)}>
              <div
                onClick={() => setTagOpen((v) => !v)}
                className={cn(
                  'flex min-h-8 w-full cursor-pointer flex-wrap items-center gap-1 rounded-[2px] border bg-white px-2 py-1 text-[12px]',
                  tagOpen ? 'border-[#1668ff]' : 'border-[#d9dce3] hover:border-[#1668ff]',
                )}
              >
                {tags.length === 0 ? (
                  <span className="px-0.5 text-[#c9cdd4]">请选择模型标签</span>
                ) : (
                  tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-[2px] bg-[#eef4ff] px-1.5 py-0.5 text-[11px] leading-none text-[#1668ff]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleTag(tag)
                        }}
                        className="hover:text-[#0e42d2]"
                      >
                        <X size={10} />
                      </button>
                    </span>
                  ))
                )}
                <ChevronDown
                  size={13}
                  className={cn(
                    'ml-auto shrink-0 text-[#8f959e] transition-transform',
                    tagOpen && 'rotate-180',
                  )}
                />
              </div>

              {tagOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setTagOpen(false)} />
                  <div className="absolute left-0 right-0 top-[calc(100%+2px)] z-20 rounded-[2px] border border-[#e5e6eb] bg-white py-1 shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
                    <div className="border-b border-[#f0f1f3] px-2 pb-1.5 pt-1">
                      <input
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && tagInput.trim()) {
                            e.preventDefault()
                            const val = tagInput.trim()
                            if (!tags.includes(val)) setTags((prev) => [...prev, val])
                            setTagInput('')
                          }
                        }}
                        placeholder="输入自定义标签后按回车确认"
                        className="h-7 w-full rounded-[2px] border border-[#d9dce3] px-2 text-[12px] text-[#1f2329] outline-none focus:border-[#1668ff]"
                      />
                    </div>
                    <div className="max-h-[160px] overflow-y-auto">
                      {PRESET_TAGS.map((tag) => {
                        const checked = tags.includes(tag)
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            className={cn(
                              'flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] hover:bg-[#f7f8fa]',
                              checked ? 'text-[#1668ff]' : 'text-[#1f2329]',
                            )}
                          >
                            <span>{tag}</span>
                            {checked && <Check size={12} />}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </Field>

          {/* 上下文长度 */}
          <Field label="上下文长度">
            <div
              className={cn(
                'flex h-8 items-stretch overflow-hidden rounded-[2px] border border-[#d9dce3] bg-white focus-within:border-[#1668ff]',
                FIELD_W,
              )}
            >
              <input
                value={contextLength}
                onChange={(e) => setContextLength(e.target.value.replace(/[^\d.]/g, ''))}
                placeholder="请输入上下文长度"
                className="min-w-0 flex-1 px-2.5 text-[12px] text-[#1f2329] outline-none placeholder:text-[#c9cdd4]"
              />
              <span className="flex w-9 shrink-0 items-center justify-center border-l border-[#d9dce3] bg-[#f5f6f8] text-[12px] text-[#646a73]">
                K
              </span>
            </div>
          </Field>

          {/* 模型参数 */}
          <Field label="模型参数">
            <div
              className={cn(
                'flex h-8 items-stretch overflow-hidden rounded-[2px] border border-[#d9dce3] bg-white focus-within:border-[#1668ff]',
                FIELD_W,
              )}
            >
              <input
                value={paramSize}
                onChange={(e) => setParamSize(e.target.value.replace(/[^\d.]/g, ''))}
                placeholder="请输入模型参数"
                className="min-w-0 flex-1 px-2.5 text-[12px] text-[#1f2329] outline-none placeholder:text-[#c9cdd4]"
              />
              <span className="flex w-9 shrink-0 items-center justify-center border-l border-[#d9dce3] bg-[#f5f6f8] text-[12px] text-[#646a73]">
                B
              </span>
            </div>
          </Field>

          {/* 操作按钮：紧跟表单项下方、与输入框左边缘对齐 */}
          <div className="flex items-center gap-2.5 pt-2 pl-[100px]">
            <button
              type="button"
              onClick={onBack}
              className="h-8 rounded-[2px] border border-[#d9dce3] bg-white px-5 text-[12px] text-[#1f2329] transition-colors hover:border-[#1668ff] hover:text-[#1668ff]"
            >
              取 消
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="h-8 rounded-[2px] bg-[#1668ff] px-5 text-[12px] text-white transition-colors hover:bg-[#3c7eff]"
            >
              {mode === 'edit' ? '确 定' : '创 建'}
            </button>
          </div>
        </Section>
      </div>
    </div>
  )
}
