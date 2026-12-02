/** 统一任务详情页：高保真对齐平台原生详情风格（纯白背景 + 4列信息概览卡 + 紧贴边缘蓝块Tab矩形条 + 专业分析报告） */
import { useState } from 'react'
import { ArrowLeft, RotateCcw, BookmarkPlus, Copy, Check, MessagesSquare, Trash2 } from 'lucide-react'
import type { TaskRecord } from './data'

const STATUS_META = {
  running: { label: '执行中', text: 'text-[#166EFF]', dot: 'bg-[#166EFF]' },
  pending: { label: '待确认', text: 'text-[#D4380D]', dot: 'bg-[#FA8C16]' },
  completed: { label: '已完成', text: 'text-[#389E0D]', dot: 'bg-[#52C41A]' },
  failed: { label: '失败', text: 'text-[#CF1322]', dot: 'bg-[#FF4D4F]' },
} as const

const PRIORITY_STYLE = {
  P0: 'border-[#FFA39E] bg-[#FFF1F0] text-[#CF1322]',
  P1: 'border-[#FFD08A] bg-[#FFF7E8] text-[#D46B08]',
  P2: 'border-[#B7D7FF] bg-[#E8F3FF] text-[#166EFF]',
} as const

function StatusText({ status }: { status: TaskRecord['status'] }) {
  const meta = STATUS_META[status]
  return (
    <span className={`inline-flex items-center gap-[6px] whitespace-nowrap text-[15px] ${meta.text}`}>
      <span className={`h-[6px] w-[6px] shrink-0 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

/** 平台通用信息单元格：固定宽灰标签 + 可截断内容 */
function InfoCell({ label, children, title, labelWidth = 'w-[52px]' }: { label: string; children: React.ReactNode; title?: string; labelWidth?: string }) {
  return (
    <div className="flex min-w-0 items-start gap-2 text-[14px]">
      <span className={`${labelWidth} shrink-0 whitespace-nowrap text-[13px] leading-[21px] text-[#8c8c8c]`}>{label}</span>
      <span className="min-w-0 flex-1 truncate leading-[21px] text-[#1f2329]" title={title}>{children}</span>
    </div>
  )
}

/** 分节标题：蓝色左竖线 + 粗体标题（平台详情统一写法） */
function SectionTitle({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-3.5 flex items-center gap-2">
      <span className="h-[14px] w-[3px] rounded-full bg-[#166EFF]" />
      <h2 className="text-[16px] font-semibold text-[#1f2329]">{title}</h2>
      {aside && <div className="ml-auto flex items-center gap-2">{aside}</div>}
    </div>
  )
}

function Placeholder({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[4px] border border-dashed border-[#dcdfe6] bg-[#fafafa] px-[16px] py-[32px] text-center">
      <div className="text-[15px] font-medium text-[#606266]">{title}</div>
      <div className="mt-[6px] max-w-[460px] text-[14px] leading-[20px] text-[#a8abb2]">{desc}</div>
    </div>
  )
}

/** 框内小标签：弱化分块，保持单层信息层级 */
function FieldLabel({ children }: { children: React.ReactNode }) {
  return <div className="mb-[8px] text-[14px] font-medium text-[#606266]">{children}</div>
}

function Hairline() {
  return <div className="my-[14px] h-px bg-[#f0f0f0]" />
}

/** 专业 AI 分析报告视图：单一「分析报告」标题 + 一个内容框，不设多级标题 */
function ReportView({ task }: { task: TaskRecord }) {
  const r = task.detail.report
  const kbRefs = task.detail.kbRefs

  return (
    <div>
      <SectionTitle title="分析报告" />

      <div>
        {!r ? (
          <>
            <p className="text-[15px] leading-[22px] text-[#303133]">{task.detail.summaryText}</p>
            {kbRefs.length > 0 && (
              <>
                <Hairline />
                <div className="flex flex-wrap items-center gap-[6px] text-[14px] text-[#8c8c8c]">
                  <span>参考依据：</span>
                  {kbRefs.map((ref) => (
                    <span key={ref} className="rounded-[3px] bg-[#f2f6fc] px-[8px] py-[2px] text-[14px] text-[#166EFF]">{ref}</span>
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-x-10 gap-y-2 md:grid-cols-2">
              {r.meta.map((m) => (
                <div key={m.label} className="flex min-w-0 items-start gap-3 text-[15px] leading-[20px]">
                  <span className="w-[86px] shrink-0 whitespace-nowrap text-[#8c8c8c]">{m.label}</span>
                  <span className="min-w-0 flex-1 text-[#1f2329]">{m.value}</span>
                </div>
              ))}
            </div>

            <Hairline />

            <FieldLabel>综合研判结论</FieldLabel>
            <p className="text-[15px] leading-[22px] text-[#303133]">{r.conclusion}</p>

            <Hairline />

            <FieldLabel>{r.tableTitle}</FieldLabel>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="bg-[#f7f8fa] text-[14px] text-[#8c8c8c]">
                    {r.tableColumns.map((col) => (
                      <th key={col} className="whitespace-nowrap px-[12px] py-[8px] font-normal">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-[15px] text-[#303133]">
                  {r.tableRows.map((row, idx) => (
                    <tr key={idx} className="border-t border-[#ebeef5]">
                      {row.map((cell, ci) => (
                        <td key={ci} className={`px-[12px] py-[9px] align-top leading-[20px] ${ci === 0 ? 'font-medium text-[#1f2329]' : 'text-[#606266]'}`}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Hairline />

            <FieldLabel>处置建议</FieldLabel>
            <div className="space-y-[10px]">
              {r.recommendations.map((rec, idx) => (
                <div key={idx} className="flex items-start gap-[10px]">
                  <span className={`mt-[2px] shrink-0 rounded-[2px] border px-[6px] py-[1px] font-mono text-[13px] font-medium leading-[16px] ${PRIORITY_STYLE[rec.priority]}`}>
                    {rec.priority}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-medium text-[#1f2329]">{rec.title}</div>
                    <div className="mt-[2px] text-[14px] leading-[19px] text-[#606266]">{rec.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            {kbRefs.length > 0 && (
              <>
                <Hairline />
                <div className="flex flex-wrap items-center gap-[6px] text-[14px] text-[#8c8c8c]">
                  <span>参考依据：</span>
                  {kbRefs.map((ref) => (
                    <span key={ref} className="rounded-[3px] bg-[#f2f6fc] px-[8px] py-[2px] text-[14px] text-[#166EFF]">{ref}</span>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** 执行结果 Tab：审批只在自动执行会话内完成，详情页仅展示最终分析报告 */
function ResultTab({ task }: { task: TaskRecord }) {
  const sub = task.detail.actionCard?.subStatus

  if (sub === 'pending') {
    return (
      <section>
        <SectionTitle title="分析报告" />
        <Placeholder
          title="当前任务待人工确认，分析报告尚未生成"
          desc="请回到执行记录，点击该行的「打开会话」，在自动执行会话中批准或驳回本次建议动作。"
        />
      </section>
    )
  }

  if (sub === 'rejected') {
    return (
      <section>
        <SectionTitle title="分析报告" />
        <Placeholder title="执行建议已驳回，本次任务不产出分析报告" desc="本次建议动作未执行，记录已归档。" />
      </section>
    )
  }

  if (task.status === 'running') {
    return (
      <section>
        <SectionTitle title="分析报告" />
        <Placeholder title="任务执行中，分析报告生成中" desc="AI 正在采集指标并汇总诊断依据，报告将在执行完成后自动生成。" />
      </section>
    )
  }

  return <ReportView task={task} />
}

export function TaskDetailPage({
  task,
  onBack,
  onRerun,
  onOpenSession,
  onDelete,
}: {
  task: TaskRecord
  onBack: () => void
  onRerun?: (task: TaskRecord) => void
  onOpenSession?: (task: TaskRecord) => void
  onDelete?: (task: TaskRecord) => void
}) {
  const [copied, setCopied] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<TaskRecord | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const isRunning = task.status === 'running' || task.status === 'pending'
  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(null), 1800)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {/* 返回条：严格对齐平台详情页「← | 详情标题」 */}
      <div className="flex h-[44px] shrink-0 items-center gap-[10px] border-b border-[#ebeef5] bg-white px-5">
        <button onClick={onBack} title="返回任务列表" className="flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-[4px] text-[#303133] hover:bg-[#f5f7fa] hover:text-[#166EFF]">
          <ArrowLeft className="h-[15px] w-[15px]" />
        </button>
        <span className="h-[14px] w-px bg-[#dcdfe6]" />
        <span className="text-[15px] font-medium text-[#1f2329]">任务详情</span>
      </div>

      {/* 主体纯白内容区 */}
      <div className="min-h-0 flex-1 overflow-auto bg-white px-5 py-4">
        {/* ① 信息概览卡：纯白底细框，固定 4 列 × 2 行，操作按钮紧跟下方 */}
        <section className="rounded-[4px] border border-[#e6e8eb] bg-white px-5 py-4">
          {/* 4 等分：铺满卡片可用宽度，宽屏 4 列严格等宽，窄屏自动降为 2 列避免字段截断 */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 min-[1600px]:grid-cols-4">
            <InfoCell label="任务名称" title={task.title} labelWidth="w-[52px]"><span className="font-medium">{task.title}</span></InfoCell>
            <InfoCell label="任务 ID" labelWidth="w-[52px]">
              <span className="flex w-full min-w-0 items-center gap-[6px]">
                <span className="min-w-0 truncate font-mono text-[13px] text-[#606266]">{task.id}</span>
                <button
                  type="button"
                  title="复制任务 ID"
                  onClick={() => {
                    navigator.clipboard?.writeText(task.id).catch(() => {})
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1800)
                  }}
                  className="flex h-[16px] w-[16px] shrink-0 cursor-pointer items-center justify-center text-[#166EFF] hover:text-[#0958D9]"
                >
                  {copied ? <Check className="h-[12px] w-[12px] text-[#389E0D]" /> : <Copy className="h-[12px] w-[12px]" />}
                </button>
              </span>
            </InfoCell>
            <InfoCell label="任务类型" labelWidth="w-[52px]">{task.type === 'alert' ? '告警诊断' : '定时任务'}</InfoCell>
            <InfoCell label="状态" labelWidth="w-[52px]"><StatusText status={task.status} /></InfoCell>
            <InfoCell label="触发方式" title={task.trigger} labelWidth="w-[52px]">{task.trigger}</InfoCell>
            <InfoCell label="触发来源" title={task.source} labelWidth="w-[52px]">{task.source}</InfoCell>
            <InfoCell label="触发时间" labelWidth="w-[52px]"><span className="whitespace-nowrap font-mono text-[13px] text-[#606266]">{task.triggerTime}</span></InfoCell>
            <InfoCell label="耗时" labelWidth="w-[52px]"><span className="whitespace-nowrap font-mono text-[13px] text-[#606266]">{task.duration}</span></InfoCell>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              disabled={!onRerun || isRunning}
              onClick={() => {
                if (!onRerun) return
                onRerun(task)
                notify('已提交重新运行')
              }}
              className="flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#dcdfe6] bg-white px-3.5 text-[15px] text-[#303133] hover:border-[#166EFF] hover:text-[#166EFF] disabled:cursor-not-allowed disabled:border-[#e6e8eb] disabled:text-[#a8abb2] disabled:hover:border-[#e6e8eb] disabled:hover:text-[#a8abb2]"
            >
              <RotateCcw className="h-[13px] w-[13px]" />重新运行
            </button>
            {task.type === 'alert' && task.status === 'completed' && (
              <button
                type="button"
                onClick={() => notify('已沉淀到案例库')}
                className="flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#dcdfe6] bg-white px-3.5 text-[15px] text-[#303133] hover:border-[#166EFF] hover:text-[#166EFF]"
              >
                <BookmarkPlus className="h-[13px] w-[13px]" />沉淀案例库
              </button>
            )}
            {onOpenSession && (
              <button onClick={() => onOpenSession(task)} className="flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#dcdfe6] bg-white px-3.5 text-[15px] text-[#303133] hover:border-[#166EFF] hover:text-[#166EFF]">
                <MessagesSquare className="h-[13px] w-[13px]" />打开会话
              </button>
            )}
            {onDelete && (
              <button onClick={() => setDeleteTarget(task)} className="flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#dcdfe6] bg-white px-3.5 text-[15px] text-[#303133] hover:border-[#FF4D4F] hover:text-[#FF4D4F]">
                <Trash2 className="h-[13px] w-[13px]" />删除
              </button>
            )}
          </div>
        </section>

        {/* ② Tab 矩形条 + 纯白内容框：仅保留「执行结果」，选中蓝块上下左右紧贴矩形条 */}
        <section className="mt-4 overflow-hidden rounded-[4px] border border-[#e6e8eb] bg-white">
          <div className="flex h-[36px] items-stretch border-b border-[#e6e8eb] bg-[#f5f7fa]">
            <button
              type="button"
              className="flex h-full cursor-default items-center bg-[#166EFF] px-[20px] text-[15px] font-medium text-white"
            >
              执行结果
            </button>
          </div>
          <div className="bg-white px-5 py-5">
            <ResultTab task={task} />
          </div>
        </section>
      </div>

      {/* 删除二次确认: 与执行记录列表保持一致的交互 */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/30 p-4" onClick={() => setDeleteTarget(null)}>
          <div className="w-full max-w-[420px] rounded-[8px] border border-[#e6e8eb] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.18)]" onClick={(event) => event.stopPropagation()}>
            <div className="px-[18px] pt-[18px] pb-[8px]">
              <h2 className="text-[17px] font-semibold text-[#1f2329]">删除本次运行记录？</h2>
              <p className="mt-[8px] text-[15px] leading-[20px] text-[#606266]">
                {isRunning
                  ? '该任务仍在待确认或执行中，删除后将终止本次诊断流程；不影响定时计划与底层审计留存。'
                  : '仅删除本次运行记录，不影响定时计划与底层审计留存。'}
              </p>
              <p className="mt-[6px] truncate font-mono text-[13px] text-[#a8abb2]">{deleteTarget.id}</p>
            </div>
            <div className="flex justify-end gap-[8px] px-[18px] pt-[8px] pb-[16px]">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-[32px] cursor-pointer rounded-[4px] border border-[#dcdfe6] px-[14px] text-[15px] text-[#606266] hover:border-[#166EFF] hover:text-[#166EFF]">取消</button>
              <button
                type="button"
                onClick={() => {
                  const target = deleteTarget
                  setDeleteTarget(null)
                  onDelete?.(target)
                }}
                className="h-[32px] cursor-pointer rounded-[4px] bg-[#FF4D4F] px-[14px] text-[15px] text-white hover:bg-[#CF1322]"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 轻提示 */}
      {toast && (
        <div className="pointer-events-none fixed bottom-[36px] left-1/2 z-[90] -translate-x-1/2 rounded-[4px] bg-[#303133]/92 px-[14px] py-[8px] text-[14px] text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
          {toast}
        </div>
      )}
    </div>
  )
}
