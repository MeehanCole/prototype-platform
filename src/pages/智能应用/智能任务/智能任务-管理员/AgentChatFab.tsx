/**
 * 常驻对话浮动入口 + 抽屉
 *
 * 复刻智能知识库的右下角 AI 头像按钮:
 *   72px 圆形头像, 默认半收在屏幕边缘, 悬停展开, 可拖动并吸附左右边缘, 位置记忆.
 * 点击后打开 AgentChatDrawer（常驻新会话空态）.
 */
import { useEffect, useRef, useState } from 'react'
import aiChatAvatar from '@/assets/ai/ai-chat-avatar.png'
import { AgentChatDrawer } from './AgentChatDrawer'

const FAB_SIZE = 72
const FAB_MARGIN = 20
const FAB_STORAGE_KEY = 'aiops.task.chatFab.v1'
const FAB_PEEK = FAB_SIZE / 2

type FabSide = 'left' | 'right'
type FabAnchor = { side: FabSide; top: number }
type Box = { width: number; height: number }

/** fixed 元素若被带 transform 的祖先包裹, 定位基准是那个祖先而不是 viewport */
function getFixedContainingBlock(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null
  while (node) {
    const cs = getComputedStyle(node)
    if (
      cs.transform !== 'none' ||
      cs.perspective !== 'none' ||
      cs.filter !== 'none' ||
      cs.backdropFilter !== 'none' ||
      /transform|perspective|filter/.test(cs.willChange || '') ||
      /paint|layout|strict|content/.test(cs.contain || '')
    ) {
      return node
    }
    node = node.parentElement
  }
  return null
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function readAnchor(): FabAnchor | null {
  try {
    const raw = localStorage.getItem(FAB_STORAGE_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<FabAnchor>
    if (
      (value.side === 'left' || value.side === 'right') &&
      typeof value.top === 'number' &&
      Number.isFinite(value.top)
    ) {
      return { side: value.side, top: value.top }
    }
  } catch {
    // 本地存储不可用时走默认位置
  }
  return null
}

function saveAnchor(anchor: FabAnchor) {
  try {
    localStorage.setItem(FAB_STORAGE_KEY, JSON.stringify(anchor))
  } catch {
    // 忽略隐私模式等写入失败
  }
}

type DragState = {
  pointerId: number
  startX: number
  startY: number
  offsetX: number
  offsetY: number
  moved: boolean
  x: number
  y: number
}

export function AgentChatFab() {
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState<FabAnchor | null>(readAnchor)
  const [box, setBox] = useState<Box | null>(null)
  const [hovered, setHovered] = useState(false)
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const containerRef = useRef<HTMLElement | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const skipClickRef = useRef(false)

  useEffect(() => {
    const button = buttonRef.current
    if (!button) return
    const container = getFixedContainingBlock(button)
    containerRef.current = container

    const measure = () => {
      const el = container ?? document.documentElement
      const next = { width: el.clientWidth, height: el.clientHeight }
      setBox((prev) =>
        prev && prev.width === next.width && prev.height === next.height ? prev : next,
      )
    }

    measure()
    const observer = new ResizeObserver(measure)
    if (container) observer.observe(container)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const side: FabSide = anchor?.side ?? 'right'
  const maxTop = box ? Math.max(FAB_MARGIN, box.height - FAB_SIZE - FAB_MARGIN) : FAB_MARGIN
  /** 距底额外留白：避让原型协作台右下角的反馈悬浮球 */
const FAB_BOTTOM_CLEARANCE = 56
const restTop = box
  ? Math.max(FAB_MARGIN, box.height - FAB_MARGIN - FAB_SIZE - FAB_BOTTOM_CLEARANCE)
  : FAB_MARGIN
  const top = dragPos?.y ?? clamp(anchor?.top ?? restTop, FAB_MARGIN, maxTop)
  const expanded = hovered || dragPos !== null
  const restX = box ? (side === 'right' ? box.width - FAB_PEEK : FAB_PEEK - FAB_SIZE) : 0
  const openX = box ? (side === 'right' ? box.width - FAB_SIZE : 0) : 0
  const left = dragPos?.x ?? (expanded ? openX : restX)

  const localPoint = (event: React.PointerEvent<HTMLButtonElement>) => {
    const container = containerRef.current
    const rect = (container ?? document.documentElement).getBoundingClientRect()
    return {
      x: event.clientX - rect.left - (container?.clientLeft ?? 0),
      y: event.clientY - rect.top - (container?.clientTop ?? 0),
    }
  }

  const startDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const point = localPoint(event)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      offsetX: point.x - left,
      offsetY: point.y - top,
      moved: false,
      x: left,
      y: top,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moveDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const point = localPoint(event)
    if (!drag.moved && Math.hypot(point.x - drag.startX, point.y - drag.startY) < 4) return
    drag.moved = true
    const next = {
      x: clamp(point.x - drag.offsetX, 0, (box?.width ?? 0) - FAB_SIZE),
      y: clamp(point.y - drag.offsetY, FAB_MARGIN, maxTop),
    }
    drag.x = next.x
    drag.y = next.y
    setDragPos(next)
  }

  const finishDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    if (!drag.moved) {
      setDragPos(null)
      return
    }
    const nextSide: FabSide = drag.x + FAB_SIZE / 2 < (box?.width ?? 0) / 2 ? 'left' : 'right'
    const next: FabAnchor = { side: nextSide, top: drag.y }
    setAnchor(next)
    saveAnchor(next)
    setDragPos(null)
    setHovered(false)
    // pointerup 之后浏览器还会补一个 click, 拖动结束时不要误开对话
    skipClickRef.current = true
    window.setTimeout(() => {
      skipClickRef.current = false
    }, 0)
  }

  const handleClick = () => {
    if (skipClickRef.current) {
      skipClickRef.current = false
      return
    }
    setOpen(true)
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className="group fixed z-40 flex h-[72px] w-[72px] cursor-grab touch-none select-none items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#409EFF] focus-visible:ring-offset-2 active:cursor-grabbing"
        style={{
          left,
          top,
          visibility: box ? 'visible' : 'hidden',
          transition: dragPos ? 'none' : 'left 220ms ease, top 220ms ease',
        }}
        title="智能对话（拖动可换边）"
        aria-label="打开智能对话"
      >
        <img
          src={aiChatAvatar}
          alt=""
          draggable={false}
          className="h-full w-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-[1.04]"
        />
      </button>

      {open && <AgentChatDrawer onClose={() => setOpen(false)} />}
    </>
  )
}
