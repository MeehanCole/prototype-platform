/**
 * 推理实例 · 配置文件 / 环境变量 / 部署模板 的复用组件
 *
 * 只放组件，纯数据与解析逻辑在 config-import.ts（避免 .tsx 导出非组件触发 lint）。
 */
import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  CirclePlus,
  FileCode2,
  Info,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  CR_MANAGED_ARGS,
  PROTECTED_ENV_REASONS,
  envIssueOf,
  getFrameworkParams,
  paramRowIssueOf,
  parseCombinedScript,
  parseEnvText,
  type ConfigParamRow,
  type DeployTemplate,
  type EnvRow,
  type FrameworkParamOption,
  type KtOptionsConfig,
} from './config-import'

const INPUT =
  'h-9 rounded-[4px] border border-[#e2e5ec] bg-white px-3 text-[13px] text-[#1f2329] outline-none placeholder:text-[#b5bcc7] transition-colors hover:border-[#c2c8d5] focus:border-[#1668ff] focus:shadow-[0_0_0_2px_rgba(22,104,255,0.08)]'

/** 小号提示行 */
function Note({ tone = 'gray', children }: { tone?: 'gray' | 'blue' | 'orange' | 'red'; children: React.ReactNode }) {
  const cls = {
    gray: 'text-[#8f959e]',
    blue: 'text-[#1668ff]',
    orange: 'text-[#fa8c16]',
    red: 'text-[#f53f3f]',
  }[tone]
  return <div className={cn('text-[11px] leading-4', cls)}>{children}</div>
}

const ENV_INPUT =
  'h-8 w-full rounded-[4px] border border-[#e2e5ec] bg-white px-2.5 text-[13px] text-[#1f2329] outline-none placeholder:text-[#b5bcc7] transition-colors hover:border-[#c2c8d5] focus:border-[#1668ff] focus:shadow-[0_0_0_2px_rgba(22,104,255,0.08)]'

// ---------------------------------------------------------------- 推理参数表

/**
 * 推理参数表（平台托管 · vLLM / SGLang）。
 *
 * 为什么不是 YAML 编辑器：`vllmOption.config` 的键是 vLLM 的 flag，
 * 让用户白手写 YAML 既不知道能填什么，也容易写错类型。这里改成参数名 + 参数值两列：
 *   1. 参数名走可搜索下拉，按分组列出各框架的常用参数，也可以直接敲自定义参数名；
 *   2. 参数值按类型给控件（布尔给开/关，枚举给候选下拉，其余给文本框 + 推荐值占位）；
 *   3. 由 CR 控制器接管的参数（model / port / tensor-parallel-size 等）直接标红拦截。
 * 提交时仍序列化成 `key: value` 的 YAML 字符串，CRD 与列表页不用改。
 */
const PARAM_GRID = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_56px] items-start gap-3'

/** 值输入控件：按参数类型切换 */
function ParamValueInput({
  meta,
  value,
  onChange,
}: {
  meta?: FrameworkParamOption
  value: string
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)

  if (meta?.type === 'boolean') {
    const current = value === '' ? undefined : value === 'true'
    return (
      <div className="flex h-8 items-center gap-1.5">
        {[
          { v: true, label: '开启' },
          { v: false, label: '关闭' },
        ].map((opt) => (
          <button
            key={opt.label}
            type="button"
            onClick={() => onChange(String(opt.v))}
            className={cn(
              'h-8 rounded-[4px] border px-3 text-[13px] transition-colors',
              current === opt.v
                ? 'border-[#1668ff] bg-[#f2f7ff] text-[#1668ff]'
                : 'border-[#e2e5ec] bg-white text-[#1f2329] hover:border-[#c2c8d5]',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    )
  }

  if (meta?.type === 'enum' && meta.options) {
    return (
      <div className="relative">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={meta.placeholder ?? `如 ${meta.options[0]}`}
          className={cn(ENV_INPUT, 'pr-8')}
        />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-[4px] text-[#8f959e] hover:bg-[#f2f3f5] hover:text-[#1668ff]"
          title="选择候选值"
        >
          <ChevronDown size={13} className={cn('transition-transform', open && 'rotate-180')} />
        </button>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <div className="absolute left-0 top-[34px] z-20 w-full rounded-[6px] border border-[#ebeef5] bg-white py-1 shadow-[0_8px_24px_rgba(0,0,0,0.10)]">
              {meta.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    onChange(opt)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center px-2.5 py-1.5 text-left text-[12px] hover:bg-[#f7f8fa]',
                    opt === value ? 'text-[#1668ff]' : 'text-[#1f2329]',
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={meta?.placeholder ?? (meta?.defaultValue ? `如 ${meta.defaultValue}` : '值')}
      className={ENV_INPUT}
    />
  )
}

export function ConfigParamTable({
  framework,
  rows,
  onChange,
}: {
  framework: string
  rows: ConfigParamRow[]
  onChange: (rows: ConfigParamRow[]) => void
}) {
  const catalog = useMemo(() => getFrameworkParams(framework), [framework])
  // 当前展开参数名下拉的行
  const [openRow, setOpenRow] = useState<number | null>(null)
  const [query, setQuery] = useState('')

  const metaOf = (key: string) => catalog.find((o) => o.key === key.trim())
  const setRow = (id: number, patch: Partial<ConfigParamRow>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const removeRow = (id: number) => onChange(rows.filter((r) => r.id !== id))
  const addRow = () => {
    const id = Date.now() + Math.random()
    onChange([...rows, { id, key: '', value: '' }])
    setQuery('')
    setOpenRow(id)
  }

  // 被其它行占用的参数名：展示为「已添加」并禁用，避免重复配置
  const usedByOther = new Set(
    rows.filter((r) => r.id !== openRow).map((r) => r.key.trim()).filter(Boolean),
  )

  // 下拉候选：按分组展示目录项，支持按参数名 / 说明搜索（已添加项置灰但仍可见）
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const hit = catalog.filter(
      (o) => !q || o.key.toLowerCase().includes(q) || o.desc.toLowerCase().includes(q),
    )
    const map = new Map<string, FrameworkParamOption[]>()
    hit.forEach((o) => {
      const arr = map.get(o.group) ?? []
      arr.push(o)
      map.set(o.group, arr)
    })
    return [...map.entries()]
  }, [catalog, query])

  const customCandidate = query.trim() && !catalog.some((o) => o.key === query.trim())

  return (
    <div className="w-full">
      {/* 不设 overflow-hidden：参数名下拉要能盖住下方的行与外层容器 */}
      <div className="rounded-[4px] border border-[#ebeef5] bg-white">
        <div className={cn(PARAM_GRID, 'rounded-t-[4px] bg-[#f7f8fa] px-3 py-2 text-[12px] text-[#4e5969]')}>
          <span>参数名</span>
          <span>参数值</span>
          <span>操作</span>
        </div>

        {rows.length === 0 ? (
          <div className="px-3 py-3 text-[12px] text-[#8f959e]">
            暂未配置推理参数，点击下方「添加参数」从常用参数中选择
          </div>
        ) : (
          <div className="space-y-2.5 px-3 py-2.5">
            {rows.map((row) => {
              const issue = paramRowIssueOf(row, rows)
              const meta = metaOf(row.key)
              const blocking =
                issue === 'managed' || issue === 'invalid' || issue === 'duplicate' || issue === 'emptyKey'
              return (
                <div key={row.id}>
                  <div className={PARAM_GRID}>
                    {/* 参数名：可搜索 + 可自定义的组合框 */}
                    <div className="relative">
                      <input
                        value={row.key}
                        onChange={(e) => setRow(row.id, { key: e.target.value })}
                        onFocus={() => {
                          setQuery('')
                          setOpenRow(row.id)
                        }}
                        placeholder="选择或输入参数名"
                        className={cn(ENV_INPUT, 'pr-8', blocking && 'border-[#f53f3f]')}
                      />
                      <ChevronDown
                        size={13}
                        className="pointer-events-none absolute right-2.5 top-2.5 text-[#8f959e]"
                      />
                      {openRow === row.id && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => {
                              setOpenRow(null)
                              setQuery('')
                            }}
                          />
                          <div className="absolute left-0 top-[34px] z-20 w-[380px] rounded-[6px] border border-[#ebeef5] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.10)]">
                            {/* 独立搜索框：不覆盖参数名输入框里已有的值 */}
                            <div className="border-b border-[#f0f1f3] p-1.5">
                              <input
                                autoFocus
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="搜索参数名或说明"
                                className="h-7 w-full rounded-[4px] border border-[#e2e5ec] px-2 text-[12px] text-[#1f2329] outline-none placeholder:text-[#b5bcc7] focus:border-[#1668ff]"
                              />
                            </div>
                            <div className="max-h-[264px] overflow-y-auto py-1">
                              {groups.length === 0 && !customCandidate && (
                                <div className="px-3 py-2 text-[12px] text-[#8f959e]">没有匹配的参数</div>
                              )}
                              {groups.map(([group, list]) => (
                                <div key={group}>
                                  <div className="px-2.5 pb-1 pt-1.5 text-[11px] text-[#8f959e]">{group}</div>
                                  {list.map((o) => {
                                    const taken = usedByOther.has(o.key)
                                    return (
                                      <button
                                        key={o.key}
                                        type="button"
                                        disabled={taken}
                                        onClick={() => {
                                          setRow(row.id, { key: o.key, value: o.defaultValue ?? '' })
                                          setOpenRow(null)
                                          setQuery('')
                                        }}
                                        className={cn(
                                          'flex w-full flex-col gap-0.5 px-3 py-1.5 text-left',
                                          taken ? 'cursor-not-allowed' : 'hover:bg-[#f7f8fa]',
                                        )}
                                      >
                                        <span className="flex items-center gap-1.5">
                                          <span
                                            className={cn(
                                              'font-mono text-[12px]',
                                              taken ? 'text-[#b5bcc7]' : 'text-[#1f2329]',
                                            )}
                                          >
                                            {o.key}
                                          </span>
                                          {taken && (
                                            <span className="ml-auto shrink-0 text-[11px] text-[#b5bcc7]">
                                              已添加
                                            </span>
                                          )}
                                        </span>
                                        <span className="line-clamp-1 text-[11px] leading-4 text-[#8f959e]">
                                          {o.desc}
                                        </span>
                                      </button>
                                    )
                                  })}
                                </div>
                              ))}
                              {customCandidate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRow(row.id, { key: query.trim() })
                                    setOpenRow(null)
                                    setQuery('')
                                  }}
                                  className="mt-1 flex w-full items-center gap-1.5 border-t border-[#f0f1f3] px-3 py-2 text-left text-[12px] text-[#1668ff] hover:bg-[#f7f8fa]"
                                >
                                  <CirclePlus size={12} />
                                  使用自定义参数「{query.trim()}」
                                </button>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    <ParamValueInput
                      meta={meta}
                      value={row.value}
                      onChange={(v) => setRow(row.id, { value: v })}
                    />

                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      title="删除"
                      aria-label="删除"
                      className="inline-flex h-8 items-center text-[#f53f3f] hover:text-[#ff7875]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {issue === 'managed' && (
                    <div className="mt-1">
                      <Note tone="red">
                        平台接管参数：{CR_MANAGED_ARGS[row.key.trim()]}，请删除
                      </Note>
                    </div>
                  )}
                  {issue === 'invalid' && (
                    <div className="mt-1">
                      <Note tone="red">参数名只能包含字母、数字与连字符（如 max-model-len）</Note>
                    </div>
                  )}
                  {issue === 'duplicate' && (
                    <div className="mt-1">
                      <Note tone="red">参数名重复，同一个参数只能配置一次</Note>
                    </div>
                  )}
                  {issue === 'emptyKey' && (
                    <div className="mt-1">
                      <Note tone="red">参数名不能为空</Note>
                    </div>
                  )}
                  {issue === 'underscore' && (
                    <div className="mt-1">
                      <Note tone="orange">
                        框架参数一般用连字符，建议改为 {row.key.trim().replace(/_/g, '-')}
                      </Note>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-center gap-4">
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 text-[12px] text-[#1668ff] hover:underline"
        >
          <CirclePlus size={14} />
          添加参数
        </button>
        <span className="text-[11px] text-[#8f959e]">
          已配置 {rows.filter((r) => r.key.trim()).length} 项 · 常用参数之外可直接输入参数名
        </span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 环境变量编辑器

/**
 * 环境变量编辑器：默认表格视图。
 *
 * 只保留表格一种形态——批量粘贴统一走表头的「导入环境变量」弹窗，
 * 那里只解析 KEY=VALUE，不会碰启动命令与配置文件。
 * 受管变量、非法键名、敏感变量在行内直接标注，受管与非法键会阻止提交。
 */
export function EnvEditor({
  rows,
  onChange,
  emptyHint,
  onImport,
  importLabel = '导入环境变量',
}: {
  rows: EnvRow[]
  onChange: (rows: EnvRow[]) => void
  emptyHint?: string
  /** 传了才显示「导入环境变量」入口，只导入环境变量 */
  onImport?: () => void
  importLabel?: string
}) {
  return (
    <div className="w-full">
      <div className="overflow-hidden rounded-[4px] border border-[#ebeef5] bg-white">
        <div className="grid grid-cols-[1fr_1fr_56px] items-center gap-3 bg-[#f7f8fa] px-3 py-2 text-[12px] text-[#4e5969]">
          <span>键</span>
          <span>值</span>
          <span>操作</span>
        </div>

        {rows.length === 0 ? (
          <div className="px-3 py-3 text-[12px] text-[#8f959e]">{emptyHint ?? '暂未配置环境变量'}</div>
        ) : (
          <div className="space-y-2.5 px-3 py-2.5">
            {rows.map((row) => {
              const issue = envIssueOf(row)
              return (
                <div key={row.id}>
                  <div className="grid grid-cols-[1fr_1fr_56px] items-center gap-3">
                    <input
                      value={row.key}
                      onChange={(e) =>
                        onChange(rows.map((it) => (it.id === row.id ? { ...it, key: e.target.value } : it)))
                      }
                      placeholder="键"
                      className={cn(
                        ENV_INPUT,
                        (issue === 'protected' || issue === 'invalid' || issue === 'emptyKey') &&
                          'border-[#f53f3f]',
                      )}
                    />
                    <input
                      value={row.value}
                      onChange={(e) =>
                        onChange(rows.map((it) => (it.id === row.id ? { ...it, value: e.target.value } : it)))
                      }
                      placeholder="值"
                      className={ENV_INPUT}
                    />
                    <button
                      type="button"
                      onClick={() => onChange(rows.filter((it) => it.id !== row.id))}
                      title="删除"
                      aria-label="删除"
                      className="inline-flex h-8 items-center text-[#f53f3f] hover:text-[#ff7875]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  {issue === 'protected' && (
                    <div className="mt-1">
                      <Note tone="red">
                        受管变量：{PROTECTED_ENV_REASONS[row.key.trim()]}，填写后会被平台覆盖，请删除
                      </Note>
                    </div>
                  )}
                  {issue === 'invalid' && (
                    <div className="mt-1">
                      <Note tone="red">变量名只能包含字母、数字与下划线，且不能以数字开头</Note>
                    </div>
                  )}
                  {issue === 'emptyKey' && (
                    <div className="mt-1">
                      <Note tone="red">键不能为空</Note>
                    </div>
                  )}
                  {issue === 'sensitive' && (
                    <div className="mt-1">
                      <Note tone="orange">疑似敏感信息：平台会明文写入 CR，建议改用 Secret 引用</Note>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-center gap-4">
        <button
          type="button"
          onClick={() => onChange([...rows, { id: Date.now() + Math.random(), key: '', value: '' }])}
          className="inline-flex items-center gap-1 text-[12px] text-[#1668ff] hover:underline"
        >
          <CirclePlus size={14} />
          添加变量
        </button>
        {onImport && (
          <button type="button" onClick={onImport} className="text-[12px] text-[#1668ff] hover:underline">
            {importLabel}
          </button>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 脚本导入

/**
 * 「从脚本导入」弹窗（仅原生部署）与「导入环境变量」弹窗共用一套解析。
 *
 * envOnly: 只解析 KEY=VALUE，其余行提示被忽略，绝不写启动命令；
 * nativeCommand: `KEY=VALUE` 进环境变量，其余行原样作为启动命令。
 */
export function ImportScriptModal({
  open,
  target,
  onClose,
  onApply,
}: {
  open: boolean
  target: 'nativeCommand' | 'envOnly'
  onClose: () => void
  onApply: (payload: {
    command: string
    envs: { key: string; value: string }[]
    mergeMode: 'merge' | 'replace'
  }) => void
}) {
  const [text, setText] = useState('')
  const [mergeMode, setMergeMode] = useState<'merge' | 'replace'>('merge')

  const isEnvOnly = target === 'envOnly'

  const parsed = useMemo(() => {
    if (isEnvOnly) {
      const envParse = parseEnvText(text)
      return { command: '', envs: envParse.items, ignored: envParse.skipped }
    }
    const combined = parseCombinedScript(text)
    return { command: combined.command, envs: combined.envs, ignored: [] as string[] }
  }, [isEnvOnly, text])

  if (!open) return null

  const envs = parsed.envs
  const hasCommand = parsed.command.trim().length > 0
  const disabled = isEnvOnly ? envs.length === 0 : !hasCommand && envs.length === 0

  const handleClose = () => {
    setText('')
    setMergeMode('merge')
    onClose()
  }

  const title = isEnvOnly ? '导入环境变量' : '从脚本导入'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(0,0,0,0.45)]">
      <div className="flex max-h-[86vh] w-[860px] flex-col rounded-[8px] border border-[#ebeef5] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
        <div className="flex h-12 shrink-0 items-center justify-between px-6">
          <h3 className="text-[16px] font-medium text-[#1f2329]">{title}</h3>
          <button onClick={handleClose} className="text-[#8f959e] hover:text-[#1f2329]">
            <X size={16} />
          </button>
        </div>
        <div className="border-t border-[#ebeef5]" />

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <p className="text-[12px] leading-5 text-[#646a73]">
            {isEnvOnly ? (
              <>
                只导入环境变量：每行一个
                <code className="mx-1 rounded-[4px] bg-[#f7f8fa] px-1 font-mono text-[11px]">
                  KEY=VALUE
                </code>
                即可，支持
                <code className="mx-1 rounded-[4px] bg-[#f7f8fa] px-1 font-mono text-[11px]">export</code>
                前缀与引号，注释行自动忽略；其余内容会被跳过，不会写入启动命令。
              </>
            ) : (
              <>
                把本地调试用的整段脚本粘进来即可：
                <code className="mx-1 rounded-[4px] bg-[#f7f8fa] px-1 font-mono text-[11px]">
                  KEY=VALUE
                </code>
                会被拆成环境变量，其余行原样作为启动命令。
              </>
            )}
          </p>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            placeholder={
              isEnvOnly
                ? 'export MODEL_PATH=/data/models/qwen\nVLLM_USE_V1=1\nNCCL_DEBUG=INFO'
                : 'export MODEL_PATH=/data/models/qwen\nVLLM_USE_V1=1\n\nvllm serve $MODEL_PATH \\\n  --tensor-parallel-size 2 \\\n  --max-model-len 16384 \\\n  --gpu-memory-utilization 0.9'
            }
            className="mt-3 h-[188px] w-full resize-none rounded-[4px] border border-[#ebeef5] bg-white px-3 py-2 font-mono text-[12px] leading-6 text-[#646a73] outline-none focus:border-[#1668ff]"
          />

          <div className={cn('mt-3 grid grid-cols-1 gap-3', !isEnvOnly && 'lg:grid-cols-2')}>
            {/* 左：识别到的启动命令（仅「从脚本导入」时出现） */}
            {!isEnvOnly && (
              <div className="rounded-[4px] border border-[#ebeef5]">
                <div className="flex items-center gap-1.5 border-b border-[#f0f1f3] bg-[#f7f8fa] px-3 py-1.5 text-[12px] text-[#1f2329]">
                  <FileCode2 size={13} className="text-[#1668ff]" />
                  识别到的启动命令
                  <span className="ml-auto text-[11px] text-[#8f959e]">
                    {parsed.command.split('\n').filter(Boolean).length} 行
                  </span>
                </div>
                <pre className="max-h-[150px] overflow-auto px-2.5 py-1.5 font-mono text-[11px] leading-5 whitespace-pre-wrap break-all text-[#646a73]">
                  {parsed.command || '（未识别到）'}
                </pre>
              </div>
            )}

            {/* 右：环境变量 */}
            <div className="rounded-[4px] border border-[#ebeef5]">
              <div className="flex items-center gap-1.5 border-b border-[#f0f1f3] bg-[#f7f8fa] px-3 py-1.5 text-[12px] text-[#1f2329]">
                <Check size={13} className="text-[#52c41a]" />
                识别到的环境变量
                <span className="ml-auto text-[11px] text-[#8f959e]">{envs.length} 个</span>
              </div>
              <div className="max-h-[150px] overflow-auto px-2.5 py-1.5">
                {envs.length === 0 ? (
                  <span className="text-[11px] text-[#8f959e]">（未识别到）</span>
                ) : (
                  envs.map((it) => (
                    <div key={it.key} className="flex gap-2 text-[11px] leading-5">
                      <code className="shrink-0 rounded-[4px] bg-[#f7f8fa] px-1 font-mono text-[#1f2329]">
                        {it.key}
                      </code>
                      <span className="truncate text-[#646a73]">= {it.value}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* 仅导入环境变量时：提示被跳过的行 */}
          {isEnvOnly && parsed.ignored.length > 0 && (
            <div className="mt-3 rounded-[4px] border border-[#ffe0b2] bg-[#fffaf0] px-3 py-2">
              <div className="flex items-center gap-1 text-[12px] text-[#fa8c16]">
                <TriangleAlert size={12} />
                已忽略 {parsed.ignored.length} 行非环境变量内容（仅导入 KEY=VALUE 格式）
              </div>
            </div>
          )}

          {/* 合并策略 */}
          <div className="mt-3 flex items-center gap-5">
            {[
              { key: 'merge' as const, label: isEnvOnly ? '追加到现有变量（同名覆盖）' : '合并到现有内容' },
              { key: 'replace' as const, label: isEnvOnly ? '覆盖现有变量' : '覆盖现有内容' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMergeMode(opt.key)}
                className="flex items-center gap-1.5 text-[12px] text-[#1f2329]"
              >
                <span
                  className={cn(
                    'flex h-3.5 w-3.5 items-center justify-center rounded-full border',
                    mergeMode === opt.key ? 'border-[#1668ff] bg-[#1668ff]' : 'border-[#c9cdd4] bg-white',
                  )}
                >
                  {mergeMode === opt.key && <span className="h-1 w-1 rounded-full bg-white" />}
                </span>
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[#ebeef5]" />
        <div className="flex shrink-0 items-center justify-end gap-3 px-6 py-4">
          <button
            onClick={() => setText('')}
            className="h-9 rounded-[4px] border border-[#e2e5ec] bg-white px-5 text-[13px] text-[#1f2329] hover:border-[#1668ff] hover:text-[#1668ff]"
          >
            清 空
          </button>
          <button
            onClick={handleClose}
            className="h-9 rounded-[4px] border border-[#e2e5ec] bg-white px-5 text-[13px] text-[#1f2329] hover:border-[#1668ff] hover:text-[#1668ff]"
          >
            取 消
          </button>
          <button
            disabled={disabled}
            onClick={() => {
              onApply({
                command: isEnvOnly ? '' : parsed.command,
                envs,
                mergeMode,
              })
              setText('')
            }}
            className={cn(
              'h-9 rounded-[4px] px-5 text-[13px] text-white',
              disabled ? 'cursor-not-allowed bg-[#b9d4ff]' : 'bg-[#1668ff] hover:bg-[#3c7eff]',
            )}
          >
            导 入
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 保存为模板

/** 存为模板：名称 + 描述 + 将要保存的内容摘要 */
export function SaveTemplateModal({
  open,
  summary,
  onClose,
  onSave,
}: {
  open: boolean
  summary: { label: string; value: string }[]
  onClose: () => void
  onSave: (name: string, description: string) => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState(false)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(0,0,0,0.45)]">
      <div className="w-[560px] rounded-[8px] border border-[#ebeef5] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
        <div className="flex h-12 items-center justify-between px-6">
          <h3 className="text-[16px] font-medium text-[#1f2329]">存为部署模板</h3>
          <button onClick={onClose} className="text-[#8f959e] hover:text-[#1f2329]">
            <X size={16} />
          </button>
        </div>
        <div className="border-t border-[#ebeef5]" />

        <div className="space-y-3 px-6 py-5">
          <div className="flex items-start gap-3">
            <span className="w-[72px] shrink-0 pt-1.5 text-right text-[12px] text-[#1f2329]">
              模板名称<span className="text-[#f53f3f]"> *</span>
            </span>
            <div className="min-w-0 flex-1">
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value.slice(0, 40))
                  setError(false)
                }}
                placeholder="如：7B 模型标准推理配置"
                className={cn(INPUT, 'w-full', error && 'border-[#f53f3f]')}
              />
              {error && <Note tone="red">请输入模板名称</Note>}
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-[72px] shrink-0 pt-1.5 text-right text-[12px] text-[#1f2329]">模板描述</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 200))}
              placeholder="说明适用范围、依赖的卡型与注意事项"
              className="h-[72px] w-full resize-none rounded-[4px] border border-[#e2e5ec] px-3 py-2 text-[12px] leading-5 text-[#1f2329] outline-none focus:border-[#1668ff]"
            />
          </div>
          <div className="rounded-[4px] bg-[#f7f8fa] px-3 py-2">
            <div className="mb-1 text-[11px] text-[#8f959e]">将保存以下配置（不含实例名称、资源池与规格）</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
              {summary.map((s) => (
                <div key={s.label} className="flex gap-1 text-[11px] leading-4">
                  <span className="shrink-0 text-[#8f959e]">{s.label}:</span>
                  <span className="truncate text-[#646a73]">{s.value || '-'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-[#ebeef5]" />
        <div className="flex items-center justify-end gap-3 px-6 py-4">
          <button
            onClick={onClose}
            className="h-9 rounded-[4px] border border-[#e2e5ec] bg-white px-5 text-[13px] text-[#1f2329] hover:border-[#1668ff] hover:text-[#1668ff]"
          >
            取 消
          </button>
          <button
            onClick={() => {
              if (!name.trim()) {
                setError(true)
                return
              }
              onSave(name.trim(), description.trim())
              setName('')
              setDescription('')
            }}
            className="h-9 rounded-[4px] bg-[#1668ff] px-5 text-[13px] text-white hover:bg-[#3c7eff]"
          >
            保 存
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 模板配置预览

/** 模板「查看配置」弹窗 */
export function TemplatePreviewModal({
  template,
  onClose,
  onUse,
}: {
  template: DeployTemplate | null
  onClose: () => void
  onUse: () => void
}) {
  if (!template) return null
  const isNative = template.runtimeMode === '原生部署'

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: '运行模式', value: template.runtimeMode },
    { label: '推理框架', value: template.framework },
    { label: '推荐规格', value: template.recommendedSpec },
    { label: '共享内存', value: `${template.shmPercent}%` },
  ]
  if (!isNative) {
    rows.push({ label: '部署模式', value: template.deployMode ?? '简易模式' })
    if (template.deployMode === '分布式并行' && template.parallel) {
      rows.push({
        label: '模型并行',
        value: `TP ${template.parallel.tp} / PP ${template.parallel.pp} / DP ${template.parallel.dp}${
          template.parallel.ep ? ' / EP 开启' : ''
        }`,
      })
    }
    rows.push({ label: '弹性模式', value: template.elasticMode ?? '常规模式' })
  }

  const envCount = isNative
    ? (template.nativeEnvs?.length ?? 0)
    : (template.workerEnvs?.length ?? 0) + (template.headEnvs?.length ?? 0)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(0,0,0,0.45)]">
      <div className="flex max-h-[86vh] w-[720px] flex-col rounded-[8px] border border-[#ebeef5] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
        <div className="flex h-12 shrink-0 items-center justify-between px-6">
          <h3 className="truncate text-[16px] font-medium text-[#1f2329]">{template.name}</h3>
          <button onClick={onClose} className="text-[#8f959e] hover:text-[#1f2329]">
            <X size={16} />
          </button>
        </div>
        <div className="border-t border-[#ebeef5]" />

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <p className="text-[12px] leading-5 text-[#646a73]">{template.description || '-'}</p>
          <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1">
            {rows.map((r) => (
              <div key={r.label} className="flex gap-2 text-[12px] leading-5">
                <span className="w-[64px] shrink-0 text-[#8f959e]">{r.label}</span>
                <span className="min-w-0 truncate text-[#1f2329]">{r.value}</span>
              </div>
            ))}
            <div className="flex gap-2 text-[12px] leading-5">
              <span className="w-[64px] shrink-0 text-[#8f959e]">环境变量</span>
              <span className="text-[#1f2329]">{envCount} 个</span>
            </div>
          </div>

          {isNative && template.startupCommand && (
            <Block title="启动命令" text={template.startupCommand} />
          )}
          {!isNative && template.framework !== 'KTransformer' && template.configYaml && (
            <Block title="配置文件（YAML）" text={template.configYaml} />
          )}
          {!isNative && template.framework === 'KTransformer' && template.ktOptions && (
            <div className="mt-4">
              <div className="mb-1 text-[12px] font-medium text-[#1f2329]">KTransformer 参数（ktOptions）</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 rounded-[4px] bg-[#f7f8fa] px-3 py-2">
                {Object.entries(template.ktOptions).map(([k, v]) => (
                  <div key={k} className="flex gap-1 text-[11px] leading-4">
                    <span className="shrink-0 text-[#8f959e]">{k}:</span>
                    <span className="truncate text-[#646a73]">{String(v) || '-'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#ebeef5]" />
        <div className="flex shrink-0 items-center justify-between px-6 py-4">
          <span className="text-[11px] text-[#8f959e]">
            {template.source === 'official' ? '官方模板' : `自定义模板 · ${template.creator}`} · 更新于{' '}
            {template.updatedAt}
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="h-9 rounded-[4px] border border-[#e2e5ec] bg-white px-5 text-[13px] text-[#1f2329] hover:border-[#1668ff] hover:text-[#1668ff]"
            >
              关 闭
            </button>
            <button
              onClick={onUse}
              className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-[#1668ff] px-5 text-[13px] text-white hover:bg-[#3c7eff]"
            >
              以此创建
              <ArrowRight size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div className="mt-4">
      <div className="mb-1 text-[12px] font-medium text-[#1f2329]">{title}</div>
      <pre className="max-h-[220px] overflow-auto whitespace-pre-wrap break-all rounded-[4px] bg-[#f7f8fa] px-3 py-2 font-mono text-[11px] leading-5 text-[#646a73]">
        {text}
      </pre>
    </div>
  )
}

// ---------------------------------------------------------------- KTransformer 参数表单

const KT_METHODS = ['AMXINT4', 'AMXINT8', 'AMXBF16', 'LLAMAFILE', 'FP16']
const KT_ATTENTION = ['flashinfer', 'triton', 'torch']

/** KTransformer 不走 config YAML，改用结构化 ktOptions */
export function KtOptionsForm({
  value,
  onChange,
}: {
  value: KtOptionsConfig
  onChange: (v: KtOptionsConfig) => void
}) {
  const set = <K extends keyof KtOptionsConfig>(key: K, v: KtOptionsConfig[K]) =>
    onChange({ ...value, [key]: v })

  return (
    <div className="space-y-2.5">
      <div className="rounded-[4px] bg-[#f2f7ff] px-3 py-2 text-[11px] leading-4 text-[#1668ff]">
        KTransformer 使用结构化参数（CRD ktOptions）而非配置文件；手动填写
        cpuInferMode / threadPoolMode 时须同时切到「手动」，否则会被控制器按卡数覆盖。
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <KtField label="量化方式 method">
          <select
            value={value.method}
            onChange={(e) => set('method', e.target.value)}
            className={cn(INPUT, 'w-full appearance-none pr-7')}
          >
            {KT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </KtField>
        <KtField label="注意力后端 attentionBackend">
          <select
            value={value.attentionBackend}
            onChange={(e) => set('attentionBackend', e.target.value)}
            className={cn(INPUT, 'w-full appearance-none pr-7')}
          >
            {KT_ATTENTION.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </KtField>
        <KtField label="CPU 推理库 cpuinfer">
          <input
            value={value.cpuinfer}
            onChange={(e) => set('cpuinfer', e.target.value)}
            placeholder="如 /opt/kt-models/cpuinfer.so"
            className={cn(INPUT, 'w-full')}
          />
        </KtField>
        <KtField label="CPU 推理模式 cpuInferMode">
          <ModeSwitch
            value={value.cpuInferMode}
            onChange={(v) => set('cpuInferMode', v)}
          />
        </KtField>
        <KtField label="线程池大小 threadpoolCount">
          <input
            value={value.threadpoolCount}
            onChange={(e) => set('threadpoolCount', e.target.value.replace(/[^\d]/g, ''))}
            placeholder="留空由控制器按 CPU 核数推导"
            className={cn(INPUT, 'w-full')}
          />
        </KtField>
        <KtField label="线程池模式 threadPoolMode">
          <ModeSwitch
            value={value.threadPoolMode}
            onChange={(v) => set('threadPoolMode', v)}
          />
        </KtField>
        <KtField label="GPU 专家数 gpuExperts">
          <input
            value={value.gpuExperts}
            onChange={(e) => set('gpuExperts', e.target.value.replace(/[^\d]/g, ''))}
            className={cn(INPUT, 'w-full')}
          />
        </KtField>
        <KtField label="GPU 预填充阈值">
          <input
            value={value.gpuPrefillTokenThreshold}
            onChange={(e) => set('gpuPrefillTokenThreshold', e.target.value.replace(/[^\d]/g, ''))}
            className={cn(INPUT, 'w-full')}
          />
        </KtField>
        <KtField label="动态专家更新">
          <button
            type="button"
            onClick={() => set('enableDynamicExpertUpdate', !value.enableDynamicExpertUpdate)}
            className="flex h-8 items-center gap-1.5 text-[12px] text-[#1f2329]"
          >
            <span
              className={cn(
                'flex h-3.5 w-3.5 items-center justify-center rounded-[4px] border',
                value.enableDynamicExpertUpdate
                  ? 'border-[#1668ff] bg-[#1668ff]'
                  : 'border-[#c9cdd4] bg-white',
              )}
            >
              {value.enableDynamicExpertUpdate && <Check size={10} strokeWidth={3} className="text-white" />}
            </span>
            {value.enableDynamicExpertUpdate ? '已开启' : '已关闭'}
          </button>
        </KtField>
      </div>
    </div>
  )
}

function KtField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center gap-1 text-[12px] text-[#646a73]">
        {label}
        <Info size={11} className="text-[#c9cdd4]" />
      </div>
      {children}
    </div>
  )
}

function ModeSwitch({
  value,
  onChange,
}: {
  value: 'auto' | 'manual'
  onChange: (v: 'auto' | 'manual') => void
}) {
  return (
    <div className="inline-flex">
      {(['auto', 'manual'] as const).map((m, i) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m)}
          className={cn(
            'h-8 px-3 text-[12px] border border-[#e2e5ec]',
            i === 0 ? 'rounded-l-[2px]' : 'rounded-r-[2px] border-l-0',
            value === m
              ? 'bg-[#1668ff] border-[#1668ff] text-white'
              : 'bg-white text-[#1f2329] hover:text-[#1668ff]',
          )}
        >
          {m === 'auto' ? '自动' : '手动'}
        </button>
      ))}
    </div>
  )
}

/** 折叠区小箭头 */
export function CollapseArrow({ open }: { open: boolean }) {
  return (
    <ChevronDown
      size={12}
      className={cn('shrink-0 text-[#8f959e] transition-transform', open && 'rotate-180')}
    />
  )
}
