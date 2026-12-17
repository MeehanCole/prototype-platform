import { useState, useRef, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PlatformHeader, SideNav } from '../../在线服务/_shared'
import { DETAILS, DEFAULT_DETAIL, type ServiceDetail, type DocCategory } from '../data'
import { DocPanel, DocProvider, FEATURES, NewTag } from '../feature-tags'

const USAGE_CARDS = [
  'Token总量',
  '服务调用总次数',
  'Token输入量',
  '服务调用成功次数',
  'Token输出量',
  '服务调用失败次数',
]

function EmptyIllustration() {
  return (
    <svg width="240" height="200" viewBox="0 0 240 200" fill="none" aria-hidden className="mx-auto">
      <circle cx="120" cy="88" r="52" stroke="#9EC3F5" strokeWidth="14" fill="none" />
      <path d="M60 60c-8-10-4-26 8-30" stroke="#B9D6F8" strokeWidth="8" strokeLinecap="round" />
      <path d="M180 60c8-10 4-26-8-30" stroke="#B9D6F8" strokeWidth="8" strokeLinecap="round" />
      <path d="M52 130c-14 4-22 18-14 30" stroke="#B9D6F8" strokeWidth="10" strokeLinecap="round" />
      <ellipse cx="120" cy="168" rx="70" ry="10" fill="#F5E9D6" />
      <circle cx="150" cy="66" r="13" fill="#F7C592" />
      <path d="M138 118c2-16 20-16 24 0" stroke="#E8833A" strokeWidth="10" strokeLinecap="round" fill="none" />
      <path d="M120 116c4-10 24-10 30 2l-8 6" stroke="#F7A34B" strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M120 118v34M138 122v30" stroke="#4A4A55" strokeWidth="8" strokeLinecap="round" />
      <text x="176" y="60" fontSize="18" fill="#B9D6F8" fontStyle="italic">?</text>
      <text x="188" y="76" fontSize="12" fill="#CFE2FA" fontStyle="italic">?</text>
    </svg>
  )
}

const OPENAI_BASE_URL = 'http://kgateway.10.4.13.17.nip.io/uat/v1'
const ANTHROPIC_BASE_URL = 'http://kgateway.10.4.13.17.nip.io/uat'

type DocLang = 'curl' | 'python'

function OpenAiIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-[#1f2329]" aria-hidden>
      <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
    </svg>
  )
}

function AnthropicIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-[#1f2329]" aria-hidden>
      <path d="M17.304 3.541h-3.672l6.696 16.918H24Zm-10.608 0L0 20.459h3.744l1.37-3.553h7.005l1.369 3.553h3.744L10.536 3.541Zm-.371 10.223L8.616 7.82l2.291 5.945Z" />
    </svg>
  )
}

function RerankIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#1f2329]" aria-hidden>
      <path d="M3 6h11M3 12h8M3 18h5" />
      <path d="m17 8 3-3 3 3M20 5v14M17 16l3 3 3-3" />
    </svg>
  )
}

function buildApiDocLines(
  category: DocCategory,
  lang: DocLang,
  modelName: string,
): string[] {
  if (category === 'chat') {
    if (lang === 'curl') {
      return [
        `curl -X POST "${OPENAI_BASE_URL}/chat/completions" \\`,
        '  -H "Content-Type: application/json" \\',
        '  -H "Authorization: Bearer YOUR_API_KEY" \\',
        "  -d '{",
        `    "model": "${modelName}",`,
        '    "messages": [',
        '      {"role": "system", "content": "你是一个AI智能聊天机器人"},',
        '      {"role": "user", "content": "你好"}',
        '    ],',
        '    "temperature": 0.7',
        "  }'",
      ]
    }
    return [
      'from openai import OpenAI',
      '',
      'client = OpenAI(',
      '    api_key="YOUR_API_KEY",',
      `    base_url="${OPENAI_BASE_URL}",`,
      ')',
      '',
      'completion = client.chat.completions.create(',
      `    model="${modelName}",`,
      '    messages=[',
      '        {"role": "system", "content": "你是一个AI智能聊天机器人"},',
      '        {"role": "user", "content": "你好"},',
      '    ],',
      '    temperature=0.7,',
      ')',
      'print(completion.choices[0].message.content)',
    ]
  }

  if (category === 'responses') {
    if (lang === 'curl') {
      return [
        `curl -X POST "${OPENAI_BASE_URL}/responses" \\`,
        '  -H "Content-Type: application/json" \\',
        '  -H "Authorization: Bearer YOUR_API_KEY" \\',
        "  -d '{",
        `    "model": "${modelName}",`,
        '    "input": "你好"',
        "  }'",
      ]
    }
    return [
      'from openai import OpenAI',
      '',
      'client = OpenAI(',
      '    api_key="YOUR_API_KEY",',
      `    base_url="${OPENAI_BASE_URL}",`,
      ')',
      '',
      'response = client.responses.create(',
      `    model="${modelName}",`,
      '    input="你好",',
      ')',
      'print(response.output_text)',
    ]
  }

  if (category === 'embeddings') {
    if (lang === 'curl') {
      return [
        `curl -X POST "${OPENAI_BASE_URL}/embeddings" \\`,
        '  -H "Content-Type: application/json" \\',
        '  -H "Authorization: Bearer YOUR_API_KEY" \\',
        "  -d '{",
        `    "model": "${modelName}",`,
        '    "input": "你好"',
        "  }'",
      ]
    }
    return [
      'from openai import OpenAI',
      '',
      'client = OpenAI(',
      '    api_key="YOUR_API_KEY",',
      `    base_url="${OPENAI_BASE_URL}",`,
      ')',
      '',
      'response = client.embeddings.create(',
      `    model="${modelName}",`,
      '    input="你好",',
      ')',
      'print(response.data[0].embedding)',
    ]
  }

  if (category === 'rerank') {
    if (lang === 'curl') {
      return [
        `curl -X POST "${OPENAI_BASE_URL}/rerank" \\`,
        '  -H "Content-Type: application/json" \\',
        '  -H "Authorization: Bearer YOUR_API_KEY" \\',
        "  -d '{",
        `    "model": "${modelName}",`,
        '    "query": "什么是大模型推理加速？",',
        '    "documents": [',
        '      "大模型推理加速通过量化、KV Cache 等技术提升吞吐并降低延迟。",',
        '      "今天北京天气晴朗，最高气温 25 度。"',
        '    ],',
        '    "top_n": 2',
        "  }'",
      ]
    }
    return [
      'import requests',
      '',
      `url = "${OPENAI_BASE_URL}/rerank"`,
      'headers = {',
      '    "Content-Type": "application/json",',
      '    "Authorization": "Bearer YOUR_API_KEY",',
      '}',
      'payload = {',
      `    "model": "${modelName}",`,
      '    "query": "什么是大模型推理加速？",',
      '    "documents": [',
      '        "大模型推理加速通过量化、KV Cache 等技术提升吞吐并降低延迟。",',
      '        "今天北京天气晴朗，最高气温 25 度。",',
      '    ],',
      '    "top_n": 2,',
      '}',
      '',
      'response = requests.post(url, headers=headers, json=payload)',
      'print(response.json())',
    ]
  }

  // Anthropic Messages
  if (lang === 'curl') {
    return [
      `curl -X POST "${ANTHROPIC_BASE_URL}/v1/messages" \\`,
      '  -H "Content-Type: application/json" \\',
      '  -H "Authorization: Bearer YOUR_API_KEY" \\',
      "  -d '{",
      `    "model": "${modelName}",`,
      '    "max_tokens": 1024,',
      '    "messages": [',
      '      {"role": "user", "content": "你好"}',
      '    ]',
      "  }'",
    ]
  }
  return [
    'from anthropic import Anthropic',
    '',
    'client = Anthropic(',
    '    auth_token="YOUR_API_KEY",',
    `    base_url="${ANTHROPIC_BASE_URL}",`,
    ')',
    '',
    'message = client.messages.create(',
    `    model="${modelName}",`,
    '    max_tokens=1024,',
    '    messages=[',
    '        {"role": "user", "content": "你好"},',
    '    ],',
    ')',
    'print(message.content[0].text)',
  ]
}

/* 后端推理实例列表（只读展示）
   格宽固定，实例名过长或数量过多都在同一行内收敛，绝不撑高其它字段：
   - 实例名超长 → 单行省略（title 兜底全名）
   - 实例 ≤ 2 时全部平铺（灰度场景正好 2 个）；> 2 时只留第一个，其余收进「+N」
   - 鼠标移入 / 点击「+N」弹浮层，只列出被折叠的那部分（第一个已在行内）
   - 浮层用 absolute 贴住按钮下方：原型画布带 transform 缩放，fixed 定位会随
     滚动错位（实测偏移量约 2×scrollY），absolute 与按钮同处一个坐标空间，天然对齐 */
function InstanceChips({ instances }: { instances: { label: string; running: boolean }[] }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  // 移出延时关闭：鼠标从按钮移到浮层中间隔过空隙，立即关闭会导致浮层点不到
  const closeTimer = useRef<number | null>(null)
  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }
  const scheduleClose = () => {
    cancelClose()
    closeTimer.current = window.setTimeout(() => setOpen(false), 200)
  }
  useEffect(() => cancelClose, [])

  useEffect(() => {
    if (!open) return
    const onDocDown = (e: MouseEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDocDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onDocDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open])

  // 实例 ≤ 2 时全部平铺（灰度场景正好 2 个，不值得为它多一次交互）；
  // 更多时行内只留第一个，其余收进「+N」
  const inlineCount = instances.length <= 2 ? instances.length : 1
  const inlineItems = instances.slice(0, inlineCount)
  const rest = instances.slice(inlineCount)

  return (
    <div ref={rootRef} className="relative flex min-w-0 flex-1 items-center gap-[8px]">
      {/* 行内实例：超长省略，不换行 */}
      {inlineItems.map((ins) => (
        <span key={ins.label} className="inline-flex min-w-0 shrink items-center gap-[6px]">
          <span
            className={`inline-block h-[10px] w-[10px] shrink-0 rounded-full ${
              ins.running ? 'bg-[#67C23A]' : 'bg-[#F56C6C]'
            }`}
            aria-hidden
          />
          <span className="truncate text-[14px] text-[#1f2329]" title={ins.label}>
            {ins.label}
          </span>
        </span>
      ))}

      {/* 其余实例折叠为 +N；点击只负责打开，关闭交给移出 / Esc / 点外部
          （若用 toggle，鼠标悬停已打开时点击会立刻关掉，反而显得点不动）
          浮层包在与按钮同一层的相对容器里，left-0 即「贴着按钮左边缘」，不跟着图标列跑偏 */}
      {rest.length > 0 && (
        <span className="relative shrink-0">
          <button
            type="button"
            aria-expanded={open}
            aria-label={`展开其余 ${rest.length} 个后端推理实例，共 ${instances.length} 个`}
            onClick={() => {
              cancelClose()
              setOpen(true)
            }}
            onMouseEnter={() => {
              cancelClose()
              setOpen(true)
            }}
            onMouseLeave={scheduleClose}
            className="inline-flex h-[22px] cursor-pointer items-center rounded-[11px] bg-[#f2f3f5] px-[9px] text-[12px] text-[#5b6478] transition-colors hover:bg-[#eef4ff] hover:text-[#166EFF]"
          >
            +{rest.length}
          </button>

          {open && (
            <div
              role="dialog"
              aria-label="其余后端推理实例"
              onMouseEnter={cancelClose}
              onMouseLeave={scheduleClose}
              className="absolute left-0 top-[calc(100%+4px)] z-50 max-h-[240px] w-[220px] overflow-y-auto rounded-[6px] border border-[#e4e6eb] bg-white py-[4px] shadow-[0_6px_20px_rgba(0,0,0,0.12)]"
            >
              {/* 只列折叠起来的那部分（第一个已在行内展示过），不重复状态列 */}
              {rest.map((ins) => (
                <div key={ins.label} className="flex items-center gap-[8px] px-[12px] py-[6px] hover:bg-[#fafbfe]">
                  <span
                    className={`inline-block h-[8px] w-[8px] shrink-0 rounded-full ${
                      ins.running ? 'bg-[#67C23A]' : 'bg-[#F56C6C]'
                    }`}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-[#1f2329]" title={ins.label}>
                    {ins.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </span>
      )}
    </div>
  )
}

export default function Page({ __showFeat = true }: { __showFeat?: boolean }) {
  const [docCode, setDocCode] = useState<string | null>(null)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const name = params.get('name') || '测试外部'
  const d: ServiceDetail = DETAILS[name] || DEFAULT_DETAIL
  const initTab = (params.get('tab') || 'config') as 'config' | 'usage' | 'api'
  const [tab, setTab] = useState<'config' | 'usage' | 'api'>(initTab)
  const availableDocCategories: DocCategory[] = d.docCategories?.length ? d.docCategories : ['chat']
  const [docCategory, setDocCategory] = useState<DocCategory>(availableDocCategories[0])
  const [docLang, setDocLang] = useState<DocLang>('curl')
  const [codeCopied, setCodeCopied] = useState(false)
  const [instances] = useState(d.instances)
  const routeOn = d.routeOn ?? true
  const routeMode = d.routeMode || '按权重分发'
  const isGrayscale = routeOn && (routeMode === '金丝雀发布' || routeMode === '蓝绿发布')
  const activeDocCategory: DocCategory = availableDocCategories.includes(docCategory)
    ? docCategory
    : availableDocCategories[0]
  const docLines = buildApiDocLines(activeDocCategory, docLang, d.model)

  const handleCopyDocCode = () => {
    try {
      navigator.clipboard?.writeText(docLines.join('\n'))
    } catch {
      /* ignore */
    }
    setCodeCopied(true)
    window.setTimeout(() => setCodeCopied(false), 1500)
  }

  const row = 'flex items-start'
  const label = 'w-[180px] shrink-0 text-[15px] text-[#333] pt-[2px] flex items-center'

  const backendTypeV2 =
    d.backendType === '内部推理服务'
      ? '内部推理实例'
      : d.backendType === '外部推理服务'
        ? '外部推理实例'
        : d.backendType

  const fallbackTypeV2 =
    d.fallbackType === '内部推理服务'
      ? '内部推理实例'
      : d.fallbackType === '外部推理服务'
        ? '外部推理实例'
        : d.fallbackType

  return (
    <DocProvider showFeat={__showFeat} features={FEATURES} onOpenDoc={setDocCode}>
      <div className="min-h-screen bg-white text-[#1f2329] [font-family:'PingFang_SC','Helvetica_Neue',Arial,sans-serif]">
        <PlatformHeader />
        <div className="flex">
          <SideNav />
          <main className="flex-1 min-w-0">
            {/* 返回栏 */}
            <div className="h-[66px] border-b border-[#f0f0f0] flex items-center pl-[42px]">
              <button
                aria-label="返回"
                onClick={() => navigate('/算力加速平台/在线服务优化/在线服务?v=v2')}
                className="cursor-pointer flex items-center"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#166EFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M19 12H5M11 18l-6-6 6-6" />
                </svg>
              </button>
              <span className="ml-[16px] text-[16px] text-[#1f2329]">在线服务详情</span>
            </div>

            <div className="px-[24px] py-[20px]">
              {/* 顶部概览 + 基础信息卡 */}
              <div className="rounded-[4px] border border-[#e8e8e8] px-[24px] py-[20px]">
                {/* 第一行：服务名称 + 状态 */}
                <div className="flex items-center justify-between pb-[20px] border-b border-[#f0f0f0]">
                  <div className="flex items-center gap-[12px]">
                    <span className="text-[18px] font-semibold text-[#1f2329]">{d.name}</span>
                    <span
                      className={`inline-flex h-[26px] items-center rounded px-[10px] text-[13px] text-white ${
                        d.published ? 'bg-[#67C23A]' : 'bg-[#909399]'
                      }`}
                    >
                      {d.published ? '已发布' : '未发布'}
                    </span>
                    <NewTag code="F-01" />
                  </div>
                </div>

                {/* 第二行：基础属性网格
                    列宽 2fr / 1fr / 1fr —— 首列留给「后端推理实例」（最需要宽度），
                    「创建时间」放在第 2 列，正好落在「发布类型」正下方 */}
                <div className="pt-[20px] grid grid-cols-[2fr_1fr_1fr] gap-x-[40px] gap-y-[18px]">
                  <div className="flex items-center gap-2">
                    <span className="w-[112px] shrink-0 text-[14px] text-[#8c8c8c]">调用模型名</span>
                    <span className="text-[14px] text-[#1f2329]">{d.model}</span>
                    <NewTag code="F-02" />
                  </div>
                  <div className="flex items-center">
                    <span className="w-[112px] shrink-0 text-[14px] text-[#8c8c8c]">发布类型</span>
                    <span
                      className={`inline-flex h-[24px] items-center rounded-[4px] px-[8px] text-[12px] border ${
                        d.publishType === '公开发布'
                          ? 'border-[#e1f3d8] bg-[#f0f9eb] text-[#67c23a]'
                          : 'border-[#d9ecff] bg-[#ecf5ff] text-[#409eff]'
                      }`}
                    >
                      {d.publishType}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-[112px] shrink-0 text-[14px] text-[#8c8c8c]">后端推理类型</span>
                    <span className="inline-flex h-[24px] items-center rounded bg-[#F5F7FA] border border-[#E4E7ED] px-[8px] text-[12px] text-[#606266]">
                      {backendTypeV2}
                    </span>
                    <NewTag code="F-03" />
                  </div>

                  {/* 后端推理实例（首列，最宽）+ 创建时间（第 2 列，在发布类型下方） */}
                  <div className="col-start-1 row-start-2 flex items-center gap-2">
                    <span className="w-[112px] shrink-0 text-[14px] text-[#8c8c8c]">后端推理实例</span>
                    <InstanceChips instances={d.instances} />
                    <NewTag code="F-04" />
                  </div>
                  <div className="col-start-2 row-start-2 flex items-center">
                    <span className="w-[112px] shrink-0 text-[14px] text-[#8c8c8c]">创建时间</span>
                    <span className="text-[14px] text-[#1f2329]">{d.createdAt}</span>
                  </div>

                  {d.publishType === '公开发布' && backendTypeV2 === '内部推理实例' && (
                    <div className="col-start-3 row-start-2 flex items-center">
                      <span className="w-[112px] shrink-0 text-[14px] text-[#8c8c8c]">关联模型</span>
                      <span className="min-w-0 truncate text-[14px] text-[#1f2329]">{d.associatedModel || d.model}</span>
                    </div>
                  )}
                </div>

                {/* 操作按钮：左下角 */}
                <div className="mt-[24px] flex items-center gap-[12px]">
                  {d.published ? (
                    <button className="h-[36px] px-[20px] rounded border border-[#d9d9d9] bg-white text-[14px] text-[#333] hover:border-[#166EFF] hover:text-[#166EFF] cursor-pointer">
                      停止发布
                    </button>
                  ) : (
                    <button className="h-[36px] px-[20px] rounded border border-[#d9d9d9] bg-white text-[14px] text-[#333] hover:border-[#166EFF] hover:text-[#166EFF] cursor-pointer">
                      发布
                    </button>
                  )}
                  <button
                    onClick={() => navigate(`/算力加速平台/在线服务优化/创建在线服务?name=${encodeURIComponent(d.name)}&v=v2`)}
                    className="h-[36px] px-[20px] rounded border border-[#d9d9d9] bg-white text-[14px] text-[#333] hover:border-[#166EFF] hover:text-[#166EFF] cursor-pointer"
                  >
                    编辑
                  </button>
                  <button className="h-[36px] px-[20px] rounded border border-[#d9d9d9] bg-white text-[14px] text-[#333] hover:border-[#F5222D] hover:text-[#F5222D] cursor-pointer">
                    删除
                  </button>
                  <button
                    className="h-[36px] w-[44px] rounded border border-[#d9d9d9] bg-white flex items-center justify-center hover:border-[#166EFF] cursor-pointer"
                    aria-label="刷新"
                  >
                    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="#666" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
                      <path d="M16 10a6 6 0 1 1-1.8-4.3" />
                      <path d="M16 3.5v3.3h-3.3" />
                    </svg>
                  </button>
                </div>
              </div>


              {/* Tab bar */}
              <div className="mt-[20px] rounded-[4px] bg-[#F5F7FB] flex items-stretch">
                {(
                  [
                    ['config', '服务配置'],
                    ['usage', '用量统计'],
                    ['api', 'API 文档'],
                  ] as const
                ).map(([k, t]) => (
                  <button
                    key={k}
                    onClick={() => setTab(k)}
                    className={`h-[50px] px-[34px] text-[15px] cursor-pointer ${
                      tab === k ? 'bg-[#166EFF] text-white' : 'text-[#333]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* 服务配置（纯策略配置，基础信息已上移到顶部概览框，严格对齐创建/编辑页字段名与联动规则） */}
              {tab === 'config' && (
                <div className="rounded-b-[4px] border border-t-0 border-[#e8e8e8] px-[50px] py-[30px]">
                  {/* 缓存加速 */}
                  <div className="text-[16px] font-semibold text-[#1f2329]">缓存加速</div>
                  <div className="mt-[24px] flex flex-col gap-[24px]">
                    <div className={row}>
                      <span className={label}>是否开启</span>
                      <span className="text-[15px] text-[#333]">{d.cacheOn ? '是' : '否'}</span>
                    </div>
                    {d.cacheOn && (
                      <div className={row}>
                        <span className={label}>缓存时间</span>
                        <span className="text-[15px] text-[#333]">{d.cacheTime}</span>
                      </div>
                    )}
                  </div>

                  <div className="my-[30px] h-px bg-[#f0f0f0]" />

                  {/* 流量分发策略 */}
                  <div className="flex items-center gap-[12px]">
                    <span className="text-[16px] font-semibold text-[#1f2329]">流量分发策略</span>
                    <NewTag code="F-05" />
                  </div>

                  <div className="mt-[24px] flex flex-col gap-[24px]">
                    <div className={row}>
                      <span className={label}>是否开启</span>
                      <span className="text-[15px] text-[#333]">{routeOn ? '是' : '否'}</span>
                    </div>

                    {routeOn && (
                      <>
                        <div className={row}>
                          <span className={label}>策略类型</span>
                          <span className="text-[15px] text-[#333]">
                            {isGrayscale ? '灰度发布策略' : '常规路由策略'}
                          </span>
                        </div>

                        <div className={row}>
                          <span className={label}>分发方式</span>
                          <span className="text-[15px] text-[#333]">{routeMode}</span>
                        </div>

                        <div className={row}>
                          <span className={label}>权重配置</span>
                          <div className="flex-1">
                            {routeMode === '蓝绿发布' ? (
                              <div className="flex flex-col gap-[10px]">
                                {instances.map((ins, idx) => {
                                  const isActive = (ins.weight ?? (idx === 0 ? 100 : 0)) > 0
                                  return (
                                    <div
                                      key={ins.label}
                                      className={`flex h-[40px] w-[420px] items-center rounded-[4px] border px-3 ${
                                        isActive
                                          ? 'border-[#166EFF] bg-[#f0f6ff]'
                                          : 'border-[#e4e6eb] bg-white'
                                      }`}
                                    >
                                      <svg
                                        width="16"
                                        height="16"
                                        viewBox="0 0 20 20"
                                        fill="none"
                                        stroke={isActive ? '#166EFF' : '#666'}
                                        strokeWidth="1.5"
                                        aria-hidden
                                        className="shrink-0"
                                      >
                                        <path d="m10 3 7 3.5L10 10 3 6.5Z" />
                                        <path d="m3 10.5 7 3.5 7-3.5" />
                                        <path d="m3 14 7 3.5 7-3.5" />
                                      </svg>
                                      <span
                                        className={`ml-2 flex-1 text-left text-[15px] truncate pr-2 ${
                                          isActive ? 'text-[#166EFF] font-medium' : 'text-[#333]'
                                        }`}
                                        title={ins.label}
                                      >
                                        {ins.label}
                                      </span>
                                      <span
                                        className={`shrink-0 rounded-[10px] px-2 py-[1px] text-[12px] leading-[18px] ${
                                          isActive
                                            ? 'bg-[#e6f4ea] text-[#16a34a]'
                                            : 'bg-[#f2f3f5] text-[#8c8c8c]'
                                        }`}
                                      >
                                        {isActive ? '当前生效 (100%)' : '待命 (0%)'}
                                      </span>
                                    </div>
                                  )
                                })}
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-[20px]">
                                {instances.map((ins) => (
                                  <div
                                    key={ins.label}
                                    className="w-[320px] rounded-[4px] border border-[#e7e7e7] px-[24px] py-[18px]"
                                  >
                                    <div className="flex items-center gap-[10px] min-w-0">
                                      <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 20 20"
                                        fill="none"
                                        stroke="#1f2329"
                                        strokeWidth="1.4"
                                        aria-hidden
                                        className="shrink-0"
                                      >
                                        <path d="m10 3 7 3.5L10 10 3 6.5Z" />
                                        <path d="m3 10.5 7 3.5 7-3.5" />
                                        <path d="m3 14 7 3.5 7-3.5" />
                                      </svg>
                                      <span className="text-[15px] text-[#333] truncate" title={ins.label}>
                                        {ins.label}
                                      </span>
                                    </div>
                                    <div className="mt-[12px] text-[15px] text-[#333]">
                                      权重：<span className="ml-2">{ins.weight ?? 0}</span> %
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="my-[30px] h-px bg-[#f0f0f0]" />

                  {/* 高可用与安全 */}
                  {/* 模型Fallback（常规路由与灰度发布策略下均展示） */}
                  {(
                    <>
                      <div className="text-[16px] font-semibold text-[#1f2329]">模型Fallback</div>
                      <div className="mt-[24px] flex flex-col gap-[24px]">
                        <div className={row}>
                          <span className={label}>是否开启</span>
                          <span className="text-[15px] text-[#333]">{d.fallbackOn ? '是' : '否'}</span>
                        </div>
                        {d.fallbackOn && (
                          <div className={row}>
                            <span className={label}>兜底推理实例</span>
                            <span className="flex items-center gap-[10px]">
                              <span className="inline-flex h-[26px] items-center rounded bg-[#EAF3FF] px-[9px] text-[14px] text-[#166EFF]">
                                {fallbackTypeV2}
                              </span>
                              <span className="text-[15px] text-[#333]">{d.fallbackModels.join('、')}</span>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="my-[30px] h-px bg-[#f0f0f0]" />
                    </>
                  )}

                  {/* 实例限流 */}
                  <div className="text-[16px] font-semibold text-[#1f2329]">实例限流</div>
                  <div className="mt-[24px] flex flex-col gap-[24px]">
                    <div className={row}>
                      <span className={label}>是否开启</span>
                      <span className="text-[15px] text-[#333]">{d.rpmOn ? '是' : '否'}</span>
                    </div>
                    {d.rpmOn && d.rpm && (
                      <div className={row}>
                        <span className={label}>请求频次上限</span>
                        <span className="text-[15px] text-[#333]">
                          {d.rpm.includes('RPM') || d.rpm.includes('次') ? d.rpm : `${d.rpm} 次 / 分钟`}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="my-[30px] h-px bg-[#f0f0f0]" />

                  {/* 请求超时时间 */}
                  <div className="text-[16px] font-semibold text-[#1f2329]">请求超时时间</div>
                  <div className="mt-[24px] pb-[10px]">
                    <div className={row}>
                      <span className={label}>请求超时时间</span>
                      <span className="text-[15px] text-[#333]">{d.timeout}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* 用量统计 */}
              {tab === 'usage' && (
                <div className="rounded-b-[4px] border border-t-0 border-[#e8e8e8] px-[24px] py-[24px]">
                  <div className="flex items-center justify-end gap-[16px]">
                    <span className="inline-flex h-[42px] items-center gap-[10px] rounded border border-[#d9d9d9] px-[16px] text-[14px] text-[#333]">
                      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#999" strokeWidth="1.2" aria-hidden>
                        <circle cx="8" cy="8" r="6.2" />
                        <path d="M8 4.5V8l2.4 1.6" strokeLinecap="round" />
                      </svg>
                      2026-11-03 16:59:04
                      <span className="text-[#999]">至</span>
                      2026-11-04 16:59:04
                    </span>
                    <button
                      className="h-[42px] w-[52px] rounded border border-[#d9d9d9] bg-white flex items-center justify-center cursor-pointer"
                      aria-label="刷新"
                    >
                      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="#666" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
                        <path d="M16 10a6 6 0 1 1-1.8-4.3" />
                        <path d="M16 3.5v3.3h-3.3" />
                      </svg>
                    </button>
                  </div>

                  <div className="mt-[20px] grid grid-cols-2 gap-x-[24px] gap-y-[24px]">
                    {USAGE_CARDS.map((t) => (
                      <div key={t} className="rounded-[4px] bg-[#F8FAFB] px-[24px] py-[20px] h-[388px]">
                        <div className="text-[15px] font-semibold text-[#1f2329]">{t}</div>
                        <div className="flex h-[300px] items-center justify-center">
                          <EmptyIllustration />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* API 文档 */}
              {tab === 'api' && (
                <div className="rounded-b-[4px] border border-t-0 border-[#e8e8e8] px-[36px] py-[28px]">
                  {/* 未发布状态提示（已发布服务不显示） */}
                  {!d.published && (
                    <div className="mb-[22px] flex items-center gap-[8px] rounded-[6px] border border-[#ffe7ba] bg-[#fffbe6] px-[14px] py-[9px] text-[13px] text-[#ad6800]">
                      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" className="shrink-0" aria-hidden>
                        <circle cx="8" cy="8" r="6.6" stroke="#faad14" strokeWidth="1.2" />
                        <path d="M8 4.8v3.8" stroke="#faad14" strokeWidth="1.4" strokeLinecap="round" />
                        <circle cx="8" cy="11.1" r="0.85" fill="#faad14" />
                      </svg>
                      <span>当前在线服务尚未发布，发布后即可通过以下接口与密钥正常发起调用。</span>
                    </div>
                  )}

                  {/* 步骤 1：获取 API Key */}
                  <div className="text-[16px] font-medium text-[#1f2329]">1. 获取 API Key</div>
                  <p className="mt-[10px] text-[14px] leading-[22px] text-[#4e5969]">
                    前往{' '}
                    <a
                      onClick={() => navigate('/算力加速平台/在线服务优化/apikey')}
                      className="cursor-pointer font-medium text-[#166EFF] hover:underline"
                    >
                      API Key 管理页面
                    </a>{' '}
                    创建密钥，并在该密钥操作栏的「服务绑定」中关联当前服务；调用时将下方代码中的API Key替换为实际密钥。
                  </p>

                  {/* 步骤 2：调用示例（双协议 + curl/python 一键复制） */}
                  <div className="mt-[28px] flex items-center gap-[10px]">
                    <span className="text-[16px] font-medium text-[#1f2329]">2. 调用示例</span>
                    <NewTag code="F-06" />
                  </div>

                  {/* 动态按当前服务配置的示例类型展示接口切换栏 */}
                  <div
                    role="tablist"
                    aria-label="接口类型"
                    className="mt-[14px] inline-flex flex-wrap items-center gap-[4px] rounded-[8px] bg-[#f2f3f7] p-[3px]"
                  >
                    {(
                      [
                        { key: 'chat', label: 'Chat Completions', icon: <OpenAiIcon /> },
                        { key: 'responses', label: 'Responses', icon: <OpenAiIcon /> },
                        { key: 'messages', label: 'Messages', icon: <AnthropicIcon /> },
                        { key: 'embeddings', label: 'Embeddings', icon: <OpenAiIcon /> },
                        { key: 'rerank', label: 'Rerank', icon: <RerankIcon /> },
                      ] as const
                    )
                      .filter((item) => availableDocCategories.includes(item.key))
                      .map((item) => {
                      const active = activeDocCategory === item.key
                      return (
                        <button
                          key={item.key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setDocCategory(item.key)}
                          className={`flex h-[32px] cursor-pointer items-center gap-[7px] rounded-[6px] px-[14px] text-[13.5px] transition-all ${
                            active
                              ? 'bg-white font-medium text-[#1f2329] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                              : 'text-[#5b6478] hover:text-[#1f2329]'
                          }`}
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </button>
                      )
                    })}
                  </div>

                  {/* 代码卡片：顶栏左切 curl/python，右纯图标一键复制 */}
                  <div className="mt-[14px] overflow-hidden rounded-[8px] border border-[#e5e6eb] bg-[#f8f9fb]">
                    <div className="flex h-[40px] items-center justify-between border-b border-[#ebedf0] bg-[#f2f4f7] px-[14px]">
                      <div role="tablist" aria-label="代码语言" className="inline-flex items-center gap-[4px]">
                        {(['curl', 'python'] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            role="tab"
                            aria-selected={docLang === t}
                            onClick={() => setDocLang(t)}
                            className={`h-[28px] cursor-pointer rounded-[5px] px-[12px] font-mono text-[13px] transition-all ${
                              docLang === t
                                ? 'bg-white font-medium text-[#166EFF] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                                : 'text-[#5b6478] hover:text-[#1f2329]'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleCopyDocCode}
                        title={codeCopied ? '已复制' : '复制代码'}
                        aria-label="复制示例代码"
                        className={`flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-[5px] transition-colors ${
                          codeCopied
                            ? 'text-[#67C23A]'
                            : 'text-[#606266] hover:bg-white hover:text-[#166EFF]'
                        }`}
                      >
                        {codeCopied ? (
                          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#67C23A" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M3 8.5 6.5 12 13 4.5" />
                          </svg>
                        ) : (
                          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <rect x="5.5" y="5.5" width="8" height="8" rx="1.4" />
                            <path d="M3.5 10.5V3.5a1 1 0 0 1 1-1h7" />
                          </svg>
                        )}
                      </button>
                    </div>

                    <pre className="overflow-x-auto px-[20px] py-[16px] font-mono text-[13px] leading-[22px] text-[#1f2329]">
                      {docLines.join('\n')}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
        <DocPanel code={docCode} onClose={() => setDocCode(null)} />
      </div>
    </DocProvider>
  )
}
