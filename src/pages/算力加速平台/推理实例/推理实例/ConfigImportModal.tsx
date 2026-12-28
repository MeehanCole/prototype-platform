/**
 * 推理实例 · 环境变量与部署模板的复用组件
 *
 * 只放组件，纯数据与解析逻辑在 config-import.ts（避免 .tsx 导出非组件触发 lint）。
 */
import { useState } from 'react'
import { ArrowRight, CirclePlus, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PROTECTED_ENV_REASONS, envIssueOf, type DeployTemplate, type EnvRow } from './config-import'
import { DeferredLabel, MetricModeLabel } from './_shared'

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

// ---------------------------------------------------------------- 环境变量编辑器

/**
 * 环境变量编辑器：表格视图，仅分布式部署的 Head / Worker 使用
 * （简易部署的环境变量直接写在启动脚本里 export，不单独成表）。
 *
 * 只有「添加变量」一种录入方式，不提供批量导入（与现网产品一致）。
 * 受管变量、非法键名、敏感变量在行内直接标注，受管与非法键会阻止提交。
 */
export function EnvEditor({
  rows,
  onChange,
}: {
  rows: EnvRow[]
  onChange: (rows: EnvRow[]) => void
}) {
  const addRow = () => onChange([...rows, { id: Date.now() + Math.random(), key: '', value: '' }])

  const header = (
    <div className="grid grid-cols-[1fr_1fr_64px] items-center gap-3 bg-[#f5f6f7] px-3 py-2 text-[12px] text-[#4e5969]">
      <span>键</span>
      <span>值</span>
      <span className="text-right">操作</span>
    </div>
  )

  return (
    <div className="w-full">
      {rows.length === 0 ? (
        header
      ) : (
        <div className="overflow-hidden rounded-[4px] border border-[#ebeef5] bg-white">
          {header}
          <div className="space-y-2.5 px-3 py-2.5">
            {rows.map((row) => {
              const issue = envIssueOf(row)
              return (
                <div key={row.id}>
                  <div className="grid grid-cols-[1fr_1fr_64px] items-center gap-3">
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
                    <div className="flex justify-end">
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
        </div>
      )}

      <div className="mt-2 flex items-center gap-4">
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 text-[12px] text-[#1668ff] hover:underline"
        >
          <CirclePlus size={14} />
          添加变量
        </button>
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
  summary: { label: string; value: React.ReactNode }[]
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
          <h3 className="text-[16px] font-medium text-[#1f2329]">
            <DeferredLabel label="存为部署模板" className="text-[16px]" />
          </h3>
          <button onClick={onClose} className="text-[#8f959e] hover:text-[#1f2329]">
            <X size={16} />
          </button>
        </div>
        <div className="border-t border-[#ebeef5]" />

        <div className="space-y-3 px-6 py-5">
          <div className="rounded-[4px] border border-[#ffd591] bg-[#fffbe6] px-3 py-1.5 text-[11px] leading-4 text-[#ad6800]">
            「存为模板」本期暂不实现，以下表单仅保留原型设计供参考。
          </div>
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
                <div key={s.label} className="flex min-w-0 items-center gap-1 text-[11px] leading-4">
                  <span className="shrink-0 text-[#8f959e]">{s.label}:</span>
                  <span className="min-w-0 truncate text-[#646a73]">{s.value || '-'}</span>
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
  const isNative = template.runtimeMode === '简易部署'

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: '部署模式', value: template.runtimeMode },
    { label: '推理框架', value: template.framework },
    { label: '共享内存', value: `${template.shmPercent}%` },
  ]
  if (!isNative) {
    rows.push({ label: '并行策略', value: template.deployMode ?? '默认并行' })
    if (template.deployMode === '自定义并行' && template.parallel) {
      rows.push({
        label: '模型并行',
        value: `TP ${template.parallel.tp} / PP ${template.parallel.pp} / DP ${template.parallel.dp}${
          template.parallel.ep ? ' / EP 开启' : ''
        }`,
      })
    }
    rows.push({
      label: '弹性模式',
      value:
        template.elasticMode === '指标模式' ? <MetricModeLabel /> : (template.elasticMode ?? '常规模式'),
    })
  }

  const envCount = (template.workerEnvs?.length ?? 0) + (template.headEnvs?.length ?? 0)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(0,0,0,0.45)]">
      <div className="flex max-h-[86vh] w-[720px] flex-col rounded-[8px] border border-[#ebeef5] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
        <div className="flex h-12 shrink-0 items-center justify-between px-6">
          <h3 className="flex min-w-0 items-center gap-2 text-[16px] font-medium text-[#1f2329]">
            <span className="truncate">{template.name}</span>
            <span
              className="shrink-0 whitespace-nowrap rounded-[3px] border border-[#e5e6eb] bg-[#f7f8fa] px-1.5 py-0.5 text-[10px] leading-none font-normal text-[#8f959e]"
              title="部署模板本期暂不实现"
            >
              暂不实现
            </span>
          </h3>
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
            {!isNative && (
              <div className="flex gap-2 text-[12px] leading-5">
                <span className="w-[64px] shrink-0 text-[#8f959e]">环境变量</span>
                <span className="text-[#1f2329]">{envCount} 个</span>
              </div>
            )}
          </div>

          {isNative && template.startupCommand && (
            <Block title="启动脚本" text={template.startupCommand} />
          )}
          {!isNative && template.configYaml && (
            <Block title="配置文件（YAML）" text={template.configYaml} />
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

