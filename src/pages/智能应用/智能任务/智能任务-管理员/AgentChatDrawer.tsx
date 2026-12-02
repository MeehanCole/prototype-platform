/**
 * 常驻 Agent 对话抽屉（复刻智能知识库的对话窗口）
 *
 * 结构对齐知识库 ChatInterface:
 *   顶栏「新会话」+ 历史会话 / 新建会话 / 全屏 / 关闭
 *   空态品牌头像 + 「有什么可以帮你？」
 *   用户气泡 + AI 头像气泡
 *   底部圆角输入卡片（+ / @ / 手动审批 / 语音 / 发送）
 *
 * 与知识库的差异:
 *   1. 支持传入 task, 打开时自动把该次执行的任务上下文作为首轮对话带入;
 *   2. 任务存在待确认动作时, 在会话流中插入审批卡（批准 / 驳回）,
 *      保持「审批只发生在会话里」的设计约定.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ChangeEvent, ReactNode } from 'react'
import {
  AtSign,
  ChevronDown,
  Hand,
  History,
  Maximize,
  MessageCirclePlus,
  Minimize2,
  Plus,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react'
import aiChatAvatar from '@/assets/ai/ai-chat-avatar.png'
import { type TaskRecord } from './data'

type ApprovalMode = 'manual' | 'auto'

const APPROVAL_LABEL: Record<ApprovalMode, string> = {
  manual: '手动审批',
  auto: '自动执行',
}

const MIN_WIDTH = 420
const MAX_WIDTH = 960

function clampWidth(width: number) {
  const max = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, window.innerWidth - 40))
  return Math.min(Math.max(width, Math.min(MIN_WIDTH, max)), max)
}

type ChatMsg =
  | { id: number; role: 'user'; text: string; meta?: string }
  | { id: number; role: 'assistant'; text: string; steps?: TaskRecord['detail']['traces'] }

export function AgentChatDrawer({
  task,
  onClose,
  onUpdate,
}: {
  /** 从「打开会话」进入时带入的任务上下文; 不传 = 常驻空态新会话 */
  task?: TaskRecord | null
  onClose: () => void
  onUpdate?: (task: TaskRecord) => void
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [tips, setTips] = useState<string[]>([])
  const [approval, setApproval] = useState<ApprovalMode>('manual')
  const [approvalOpen, setApprovalOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [width, setWidth] = useState(() => clampWidth(640))
  const [resizing, setResizing] = useState(false)
  const [newValue, setNewValue] = useState(task?.detail.actionCard?.newValue ?? '')
  const [toast, setToast] = useState<string | null>(null)

  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const replyTimer = useRef<number | null>(null)
  const dragRef = useRef<{ pointerId: number; startX: number; startWidth: number } | null>(null)
  const seq = useRef(0)

  const actionCard = task?.detail.actionCard

  // 首轮: 带入任务上下文
  useEffect(() => {
    if (!task) return
    seq.current = 2
    setMessages([
      {
        id: 1,
        role: 'user',
        text: `请针对「${task.source}」执行${task.type === 'alert' ? '自动诊断' : '定时分析'}，汇总关键依据并输出结论。`,
        meta: `${task.trigger} · ${task.triggerTime}`,
      },
      {
        id: 2,
        role: 'assistant',
        text: `${task.detail.summaryTitle}\n${task.detail.summaryText}`,
        steps: task.detail.traces,
      },
    ])
  }, [task])

  useEffect(() => {
    const onResize = () => setWidth((w) => clampWidth(w))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
      if (replyTimer.current) window.clearTimeout(replyTimer.current)
    }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (approvalOpen) {
        setApprovalOpen(false)
        return
      }
      if (historyOpen) {
        setHistoryOpen(false)
        return
      }
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [approvalOpen, historyOpen, onClose])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  const resizeInput = () => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`
  }

  const send = () => {
    const text = input.trim()
    if (!text) return
    seq.current += 1
    const userId = seq.current
    seq.current += 1
    const assistantId = seq.current

    setMessages((prev) => [
      ...prev,
      { id: userId, role: 'user', text },
      { id: assistantId, role: 'assistant', text: '' },
    ])
    setInput('')
    setTips([])
    requestAnimationFrame(() => {
      resizeInput()
      inputRef.current?.focus()
    })

    if (replyTimer.current) window.clearTimeout(replyTimer.current)
    replyTimer.current = window.setTimeout(() => {
      const reply = task
        ? `已结合任务 ${task.id}（${task.source}）的执行上下文补充分析: 当前结论与步骤记录一致。如需查看完整证据链, 可在执行记录中点开该任务的「详情」。`
        : '已收到你的问题。我会先检索相关知识库与历史会话, 再结合当前集群的指标、日志与调用链给出结论; 如需精确排查, 可以把告警策略或服务名一并告诉我。'
      setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, text: reply } : m)))
    }, 520)
  }

  const toggleFullscreen = () => {
    // 用本地状态驱动，避免依赖浏览器 Fullscreen API（内嵌/沙箱环境常被拦截）
    setFullscreen((prev) => !prev)
  }

  const pickFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []).map((file) => file.name)
    if (picked.length) setTips((prev) => [...prev, ...picked])
    event.target.value = ''
  }

  const startNewChat = () => {
    if (replyTimer.current) window.clearTimeout(replyTimer.current)
    seq.current = 0
    setMessages([])
    setInput('')
    setTips([])
    setHistoryOpen(false)
    setApprovalOpen(false)
    requestAnimationFrame(() => {
      resizeInput()
      inputRef.current?.focus()
    })
  }

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startWidth: width }
    setResizing(true)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moveResize = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    setWidth(clampWidth(drag.startWidth + (drag.startX - event.clientX)))
  }

  const endResize = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    setResizing(false)
  }

  /** 会话内审批: 批准后回写到任务记录, 状态转已完成 */
  const settle = (next: 'executed' | 'rejected') => {
    if (!task || !actionCard || !onUpdate) return
    const now = new Date()
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
    onUpdate({
      ...task,
      status: 'completed',
      detail: {
        ...task.detail,
        actionCard: { ...actionCard, subStatus: next, newValue, operator: 'admin' },
        audits: [
          ...task.detail.audits,
          {
            time,
            actor: 'admin',
            action: next === 'executed' ? '批准并执行' : '驳回建议',
            detail:
              next === 'executed'
                ? `批准 ${actionCard.actionName}: ${actionCard.oldValue} -> ${newValue}`
                : `驳回 ${actionCard.actionName}: 风险不可接受`,
          },
        ],
      },
    })
    setToast(next === 'executed' ? '已批准并执行建议动作' : '已驳回本次建议动作')
  }

  const pendingApproval = actionCard?.subStatus === 'pending'
  const canApproveHere = Boolean(actionCard)

  return createPortal(
    <div className="fixed inset-0 z-[120]">
      {!fullscreen && (
        <div aria-hidden="true" onClick={onClose} className="fixed inset-0 bg-black/15" />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-label="智能对话"
        style={fullscreen ? undefined : { width }}
        className={`fixed inset-y-0 right-0 z-20 flex flex-col overflow-hidden bg-white text-[#1F2329] ${
          resizing ? 'select-none' : ''
        } ${
          fullscreen
            ? 'left-0 border-0 shadow-none'
            : 'border-l border-[#E5E8EE] shadow-[-8px_0_24px_rgba(16,24,40,0.08)]'
        }`}
      >
        {/* 左侧拖拽手柄: 自由调整抽屉宽度 */}
        {!fullscreen && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="拖动调整对话抽屉宽度"
            title="拖动调整宽度"
            onPointerDown={startResize}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="group absolute inset-y-0 left-0 z-40 flex w-[10px] cursor-ew-resize touch-none items-center justify-start"
          >
            <div
              className={`h-full w-[2px] transition-colors ${
                resizing ? 'bg-[#409EFF]' : 'bg-transparent group-hover:bg-[#409EFF]/60'
              }`}
            />
          </div>
        )}

        {/* 顶部: 会话标题 + 工具区 */}
        <header className="relative z-20 flex h-[54px] shrink-0 items-center justify-between border-b border-[#EDEFF3] px-6">
          <div className="min-w-0">
            <h1 className="truncate text-[14px] font-medium text-[#1F2329]">
              {task ? task.title : '新会话'}
            </h1>
            {task && (
              <div className="mt-[1px] flex min-w-0 items-center gap-1.5 font-mono text-[12px] text-[#909399]">
                <span className="truncate">{task.id}</span>
                <span>·</span>
                <span className="shrink-0">{task.source}</span>
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-[2px] text-[#4E5969]">
            <HeaderButton label="历史会话" active={historyOpen} onClick={() => setHistoryOpen((v) => !v)}>
              <History className="h-[17px] w-[17px]" strokeWidth={1.7} />
            </HeaderButton>
            <HeaderButton label="新建会话" onClick={startNewChat}>
              <MessageCirclePlus className="h-[17px] w-[17px]" strokeWidth={1.7} />
            </HeaderButton>
            <span className="mx-[8px] h-[14px] w-px bg-[#E5E8EE]" aria-hidden />
            <HeaderButton label={fullscreen ? '退出全屏' : '全屏'} onClick={toggleFullscreen}>
              {fullscreen ? (
                <Minimize2 className="h-[16px] w-[16px]" strokeWidth={1.7} />
              ) : (
                <Maximize className="h-[16px] w-[16px]" strokeWidth={1.7} />
              )}
            </HeaderButton>
            <HeaderButton label="关闭" onClick={onClose}>
              <X className="h-[17px] w-[17px]" strokeWidth={1.7} />
            </HeaderButton>
          </div>
        </header>

        {/* 会话区 */}
        <div ref={scrollRef} className="relative flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center pb-[4vh]">
              <img
                src={aiChatAvatar}
                alt="Copilot AI 智能助手"
                draggable={false}
                className="h-[92px] w-[92px] select-none object-contain mix-blend-multiply"
              />
              <h2 className="mt-2 text-[13px] font-normal text-[#909399]">有什么可以帮你？</h2>
              <p className="mt-1 text-[12px] text-[#B3B8C2]">输入消息，直接开始会话。</p>
            </div>
          ) : (
            <div className="w-full px-6 py-6">
              <div className="space-y-6">
                {messages.map((message) =>
                  message.role === 'user' ? (
                    <div key={message.id} className="flex flex-col items-end gap-1.5">
                      {message.meta && (
                        <span className="text-[11px] text-[#B3B8C2]">{message.meta}</span>
                      )}
                      <div className="max-w-[78%] whitespace-pre-wrap rounded-[14px] rounded-br-[6px] bg-[#F3F5F8] px-[16px] py-[11px] text-[14px] leading-[1.75] text-[#1F2329]">
                        {message.text}
                      </div>
                    </div>
                  ) : (
                    <div key={message.id} className="flex items-start gap-[12px]">
                      <img
                        src={aiChatAvatar}
                        alt=""
                        className="mt-[2px] h-[28px] w-[28px] shrink-0 object-contain mix-blend-multiply"
                      />
                      <div className="min-w-0 flex-1 space-y-3">
                        {message.steps && message.steps.length > 0 && (
                          <div className="rounded-[10px] border border-[#EDEFF3] bg-white">
                            <div className="flex items-center justify-between border-b border-[#F2F4F7] px-3.5 py-2.5">
                              <span className="text-[13px] font-medium text-[#1F2329]">执行过程</span>
                              <span className="font-mono text-[12px] text-[#909399]">
                                共 {message.steps.length} 步 · 耗时 {task?.duration ?? '-'}
                              </span>
                            </div>
                            <div className="divide-y divide-[#F5F6F8]">
                              {message.steps.map((step, index) => (
                                <div key={step.id} className="px-3.5 py-2.5">
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="min-w-0 truncate text-[13px] text-[#1F2329]">
                                      {index + 1}. {step.step}
                                    </span>
                                    <span className="shrink-0 font-mono text-[12px] text-[#909399]">
                                      {step.tool} · {step.duration}
                                    </span>
                                  </div>
                                  <pre className="mt-1.5 overflow-x-auto rounded-[6px] bg-[#F7F8FA] px-2.5 py-1.5 font-mono text-[12px] leading-[17px] text-[#606266]">
                                    {step.raw}
                                  </pre>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {message.text && (
                          <div className="whitespace-pre-wrap text-[14px] leading-[1.75] text-[#1F2329]">
                            {message.text}
                          </div>
                        )}
                        {message.steps && canApproveHere && actionCard && (
                          <ApprovalCard
                            actionCard={actionCard}
                            pending={pendingApproval}
                            newValue={newValue}
                            onChangeValue={setNewValue}
                            onSettle={settle}
                          />
                        )}
                      </div>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}
        </div>

        {/* 历史会话: 右侧轻量抽屉 */}
        {historyOpen && (
          <>
            <button
              type="button"
              aria-label="关闭历史会话"
              onClick={() => setHistoryOpen(false)}
              className="absolute inset-0 z-20 cursor-default bg-transparent"
            />
            <aside className="absolute bottom-0 right-0 top-[54px] z-30 w-[320px] border-l border-[#EDEFF3] bg-white px-5 py-5 shadow-[-8px_0_24px_rgba(16,24,40,0.04)]">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-medium text-[#1F2329]">历史会话</h2>
                <button
                  onClick={() => setHistoryOpen(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-[#8A9099] hover:bg-[#F5F6F8] hover:text-[#4E5969]"
                  aria-label="关闭"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-10 flex flex-col items-center text-center">
                <History className="h-8 w-8 text-[#D5D9E0]" strokeWidth={1.5} />
                <p className="mt-3 text-[13px] text-[#8A9099]">暂无历史会话</p>
                <p className="mt-1 text-[12px] text-[#B3B8C2]">开始对话后，记录会出现在这里</p>
              </div>
            </aside>
          </>
        )}

        {/* 底部输入区 */}
        <div className="relative z-10 shrink-0 px-6 pb-14 pt-2">
          <div className="relative w-full rounded-[14px] border border-[#E5E8EE] bg-white shadow-[0_2px_12px_rgba(16,24,40,0.03)] transition-colors focus-within:border-[#C9D2E0]">
            {tips.length > 0 && (
              <div className="flex flex-wrap gap-1.5 px-4 pt-3">
                {tips.map((tip) => (
                  <span
                    key={tip}
                    className="inline-flex max-w-[220px] items-center gap-1.5 rounded-md border border-[#E5E8EE] bg-[#F7F9FC] px-2 py-0.5 text-[12px] text-[#1F2329]"
                  >
                    <span className="truncate">{tip}</span>
                  </span>
                ))}
              </div>
            )}

            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(event) => {
                setInput(event.target.value)
                resizeInput()
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  send()
                }
              }}
              placeholder="输入问题，或描述你想完成的事（输入 @ 引用知识库或文件）"
              className="block max-h-[144px] w-full resize-none bg-transparent px-4 pb-1 pt-3.5 text-[14px] leading-[1.7] text-[#1F2329] outline-none placeholder:text-[#B3B8C2]"
            />

            <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
              <div className="flex items-center gap-[2px]">
                <input ref={fileRef} type="file" multiple hidden onChange={pickFiles} />
                <button
                  type="button"
                  title="添加附件"
                  aria-label="添加附件"
                  onClick={() => fileRef.current?.click()}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#606266] transition-colors hover:bg-[#F3F5F8] hover:text-[#1F2329]"
                >
                  <Plus className="h-[15px] w-[15px]" strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  title="引用知识库或文件"
                  aria-label="引用知识库或文件"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#606266] transition-colors hover:bg-[#F3F5F8] hover:text-[#1F2329]"
                >
                  <AtSign className="h-[15px] w-[15px]" strokeWidth={1.8} />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setApprovalOpen((v) => !v)}
                    aria-haspopup="menu"
                    aria-expanded={approvalOpen}
                    className={`flex h-[28px] items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors ${
                      approvalOpen
                        ? 'border-[#C9D2E0] bg-[#F7F8FA] text-[#1F2329]'
                        : 'border-[#E5E8EE] text-[#606266] hover:bg-[#F7F8FA]'
                    }`}
                  >
                    <Hand className="h-[13px] w-[13px] text-[#8A9099]" strokeWidth={1.7} />
                    {APPROVAL_LABEL[approval]}
                    <ChevronDown
                      className={`h-[12px] w-[12px] text-[#9AA0AA] transition-transform ${approvalOpen ? 'rotate-180' : ''}`}
                      strokeWidth={1.8}
                    />
                  </button>

                  {approvalOpen && (
                    <div
                      role="menu"
                      className="absolute bottom-[36px] left-0 w-[188px] rounded-xl border border-[#E7EAF0] bg-white p-1.5 shadow-[0_8px_28px_rgba(16,24,40,0.12)]"
                    >
                      {(['manual', 'auto'] as ApprovalMode[]).map((mode) => (
                        <button
                          key={mode}
                          role="menuitemradio"
                          aria-checked={approval === mode}
                          onClick={() => {
                            setApproval(mode)
                            setApprovalOpen(false)
                          }}
                          className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-[#F5F7FA]"
                        >
                          <span
                            className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${approval === mode ? 'bg-[#409EFF]' : 'bg-transparent'}`}
                          />
                          <span className="min-w-0">
                            <span className="block text-[13px] text-[#1F2329]">
                              {APPROVAL_LABEL[mode]}
                            </span>
                            <span className="mt-0.5 block text-[11px] leading-4 text-[#9AA0AA]">
                              {mode === 'manual' ? '每一步执行前先确认' : '连续执行，仅在异常时打断'}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  title="语音输入"
                  aria-label="语音输入"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#C0C4CC] transition-colors hover:bg-[#F3F5F8]"
                >
                  <span className="h-[15px] w-[15px] rounded-full border-[1.5px] border-[#DCDFE6]" />
                </button>
                <button
                  type="button"
                  onClick={send}
                  disabled={!input.trim()}
                  title="发送"
                  aria-label="发送"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F0F2F5] text-[#B3B8C2] transition-colors disabled:cursor-not-allowed enabled:bg-[#409EFF] enabled:text-white enabled:hover:bg-[#66B1FF]"
                >
                  <Send className="h-[15px] w-[15px]" strokeWidth={1.8} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {toast && (
          <div className="pointer-events-none absolute bottom-[120px] left-1/2 z-40 -translate-x-1/2 rounded-lg bg-[#1F2329] px-4 py-2 text-[12px] text-white shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

/** 会话内审批卡: 批准 / 驳回待确认的建议动作 */
function ApprovalCard({
  actionCard,
  pending,
  newValue,
  onChangeValue,
  onSettle,
}: {
  actionCard: NonNullable<TaskRecord['detail']['actionCard']>
  pending: boolean
  newValue: string
  onChangeValue: (value: string) => void
  onSettle: (next: 'executed' | 'rejected') => void
}) {
  return (
    <div
      className={`rounded-[10px] border bg-white p-3.5 ${
        pending ? 'border-[#FFD08A]' : 'border-[#EDEFF3]'
      }`}
    >
      <div className="flex items-start gap-2">
        <ShieldAlert
          className={`mt-[2px] h-[14px] w-[14px] shrink-0 ${pending ? 'text-[#D4380D]' : 'text-[#8A9099]'}`}
        />
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-[#1F2329]">{actionCard.actionTitle}</div>
          <div className="mt-[2px] font-mono text-[12px] text-[#909399]">{actionCard.actionName}</div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-[6px] bg-[#F7F8FA] px-2.5 py-2 text-[13px]">
        <span className="font-mono text-[12px] text-[#909399]">{actionCard.paramKey}</span>
        <span className="rounded-[4px] border border-[#E5E8EE] bg-white px-1.5 py-0.5 font-mono text-[12px] text-[#A8ABB2] line-through">
          {actionCard.oldValue}
        </span>
        <span className="text-[#A8ABB2]">→</span>
        {pending ? (
          <input
            value={newValue}
            onChange={(event) => onChangeValue(event.target.value)}
            className="w-[80px] rounded-[4px] border border-[#409EFF] bg-white px-1.5 py-0.5 font-mono text-[12px] text-[#1F2329] outline-none"
          />
        ) : (
          <span className="rounded-[4px] border border-[#E5E8EE] bg-white px-1.5 py-0.5 font-mono text-[12px] text-[#1F2329]">
            {actionCard.newValue}
          </span>
        )}
      </div>

      <div className="mt-2 rounded-[6px] border border-[#FFE4BA] bg-[#FFF7E8] px-2.5 py-[7px] text-[12px] leading-[17px] text-[#8A4B00]">
        <span className="font-medium">风险提示：</span>
        {actionCard.riskNote}
      </div>

      <div className="mt-2.5 flex items-center justify-end gap-2 border-t border-[#F2F4F7] pt-2.5">
        {pending ? (
          <>
            <button
              type="button"
              onClick={() => onSettle('rejected')}
              className="h-[28px] cursor-pointer rounded-[6px] border border-[#E5E8EE] bg-white px-3 text-[13px] text-[#606266] transition-colors hover:border-[#FF4D4F] hover:text-[#FF4D4F]"
            >
              驳回
            </button>
            <button
              type="button"
              onClick={() => onSettle('executed')}
              className="h-[28px] cursor-pointer rounded-[6px] bg-[#409EFF] px-3 text-[13px] text-white transition-colors hover:bg-[#66B1FF]"
            >
              批准并执行
            </button>
          </>
        ) : (
          <span className="text-[12px] text-[#909399]">
            {actionCard.subStatus === 'executed'
              ? `已于本次会话批准执行，${actionCard.operator ?? 'admin'} 操作`
              : '已驳回，动作未执行'}
          </span>
        )}
      </div>
    </div>
  )
}

function HeaderButton({
  label,
  active = false,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
        active ? 'bg-[#F0F3F8] text-[#1F2329]' : 'text-[#5A6270] hover:bg-[#F5F6F8] hover:text-[#1F2329]'
      }`}
    >
      {children}
    </button>
  )
}
