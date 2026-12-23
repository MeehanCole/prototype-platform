/**
 * 算力加速平台 - 基础资源 - 镜像管理 - 镜像详情
 *
 * 1:1 还原设计稿：顶部返回栏（← + 镜像名称）+ 白底面板（描述信息 / 版本信息 双 Tab）。
 *
 * 约定：
 *   - 描述信息：公有镜像只读，私有镜像支持 Markdown 编辑（分栏编辑器 + 预览 + 全屏）；
 *   - 版本信息：容器 / 推理镜像 4 列，主机镜像无「适用加速卡」，私有镜像带复选框、制品ID 与删除；
 *   - 不使用内联样式，全部走 Tailwind 类；品牌蓝统一 #166eff。
 */
import { useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeft,
  Bold,
  Code,
  Columns2,
  Eraser,
  Eye,
  Fullscreen,
  Heading,
  Image as ImageIcon,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  Minimize2,
  Quote,
  Redo2,
  Rows2,
  SquarePen,
  Strikethrough,
  Table,
  Undo2,
  X,
} from 'lucide-react'
import { getTagArch, getTagVendor, type Mirror, type MirrorTag } from './catalog'

type DetailTab = 'desc' | 'versions'

/* ------------------------------ 轻量 Markdown ------------------------------ */

/** 行内语法：**加粗** / *斜体* / ~~删除线~~ / `代码` */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|~~[^~]+~~|`[^`]+`|\*[^*]+\*)/g
  let last = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const token = match[0]
    const key = `${keyPrefix}-${index}`
    if (token.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#1f2329]">
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith('~~')) {
      nodes.push(
        <s key={key} className="text-[#909399]">
          {token.slice(2, -2)}
        </s>,
      )
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded-[2px] bg-[#f4f5f7] px-1 py-[1px] font-mono text-[12px] text-[#c7254e]">
          {token.slice(1, -1)}
        </code>,
      )
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>)
    }
    last = match.index + token.length
    index += 1
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

/** 极简 Markdown 渲染：标题 / 引用 / 列表 / 分割线 / 代码块 / 段落 */
function MarkdownView({ source }: { source: string }) {
  const blocks = useMemo(() => {
    const lines = source.replace(/\r\n/g, '\n').split('\n')
    const out: ReactNode[] = []
    let listBuffer: { ordered: boolean; items: string[] } | null = null
    let codeBuffer: string[] | null = null

    const flushList = () => {
      if (!listBuffer) return
      const items = listBuffer.items.map((item, i) => (
        <li key={`li-${out.length}-${i}`} className="leading-[22px]">
          {renderInline(item, `li-${out.length}-${i}`)}
        </li>
      ))
      out.push(
        listBuffer.ordered ? (
          <ol key={`ol-${out.length}`} className="my-1 list-decimal pl-5 text-[13px] text-[#606266]">
            {items}
          </ol>
        ) : (
          <ul key={`ul-${out.length}`} className="my-1 list-disc pl-5 text-[13px] text-[#606266]">
            {items}
          </ul>
        ),
      )
      listBuffer = null
    }

    for (const rawLine of lines) {
      const line = rawLine.trimEnd()

      if (codeBuffer) {
        if (line.trim().startsWith('```')) {
          out.push(
            <pre
              key={`pre-${out.length}`}
              className="my-2 overflow-x-auto rounded-[2px] bg-[#f5f6fa] px-3 py-2 font-mono text-[12px] leading-[20px] text-[#4e5969]"
            >
              <code>{codeBuffer.join('\n')}</code>
            </pre>,
          )
          codeBuffer = null
        } else {
          codeBuffer.push(rawLine)
        }
        continue
      }

      if (line.trim().startsWith('```')) {
        flushList()
        codeBuffer = []
        continue
      }

      if (!line.trim()) {
        flushList()
        continue
      }

      if (/^---+$/.test(line.trim())) {
        flushList()
        out.push(<hr key={`hr-${out.length}`} className="my-3 border-t border-[#ebeef5]" />)
        continue
      }

      const heading = /^(#{1,4})\s+(.*)$/.exec(line)
      if (heading) {
        flushList()
        const level = heading[1].length
        const size = level === 1 ? '18px' : level === 2 ? '16px' : '14px'
        out.push(
          <p
            key={`h-${out.length}`}
            className={`my-2 font-semibold text-[#1f2329] ${
              size === '18px' ? 'text-[18px]' : size === '16px' ? 'text-[16px]' : 'text-[14px]'
            }`}
          >
            {renderInline(heading[2], `h-${out.length}`)}
          </p>,
        )
        continue
      }

      if (line.trim().startsWith('>')) {
        flushList()
        out.push(
          <blockquote
            key={`bq-${out.length}`}
            className="my-2 border-l-2 border-[#dcdfe6] bg-[#fafbfc] px-3 py-1 text-[13px] leading-[22px] text-[#606266]"
          >
            {renderInline(line.trim().replace(/^>\s?/, ''), `bq-${out.length}`)}
          </blockquote>,
        )
        continue
      }

      const ordered = /^\s*\d+\.\s+(.*)$/.exec(line)
      if (ordered) {
        if (!listBuffer || !listBuffer.ordered) {
          flushList()
          listBuffer = { ordered: true, items: [] }
        }
        listBuffer.items.push(ordered[1])
        continue
      }

      const bullet = /^\s*[-*+]\s+(.*)$/.exec(line)
      if (bullet) {
        if (!listBuffer || listBuffer.ordered) {
          flushList()
          listBuffer = { ordered: false, items: [] }
        }
        listBuffer.items.push(bullet[1])
        continue
      }

      flushList()
      out.push(
        <p key={`p-${out.length}`} className="my-1 text-[13px] leading-[22px] text-[#606266]">
          {renderInline(line, `p-${out.length}`)}
        </p>,
      )
    }

    if (codeBuffer) {
      out.push(
        <pre
          key={`pre-${out.length}`}
          className="my-2 overflow-x-auto rounded-[2px] bg-[#f5f6fa] px-3 py-2 font-mono text-[12px] leading-[20px] text-[#4e5969]"
        >
          <code>{codeBuffer.join('\n')}</code>
        </pre>,
      )
    }
    flushList()
    return out
  }, [source])

  return <div className="min-w-0">{blocks}</div>
}

/* ------------------------------- 编辑器工具栏 ------------------------------ */

type EditAction =
  | { kind: 'wrap'; before: string; after: string }
  | { kind: 'line'; prefix: string }
  | { kind: 'insert'; text: string }

const TOOL_GROUPS: {
  key: string
  tools: { key: string; label: string; icon: ReactNode; action: EditAction }[]
}[] = [
  {
    key: 'history',
    tools: [
      { key: 'undo', label: '撤销', icon: <Undo2 size={15} />, action: { kind: 'insert', text: '' } },
      { key: 'redo', label: '重做', icon: <Redo2 size={15} />, action: { kind: 'insert', text: '' } },
      { key: 'clear', label: '清空', icon: <Eraser size={15} />, action: { kind: 'insert', text: '' } },
    ],
  },
  {
    key: 'format',
    tools: [
      { key: 'h', label: '标题', icon: <Heading size={15} />, action: { kind: 'line', prefix: '### ' } },
      { key: 'bold', label: '加粗', icon: <Bold size={15} />, action: { kind: 'wrap', before: '**', after: '**' } },
      { key: 'italic', label: '斜体', icon: <Italic size={15} />, action: { kind: 'wrap', before: '*', after: '*' } },
      {
        key: 'strike',
        label: '删除线',
        icon: <Strikethrough size={15} />,
        action: { kind: 'wrap', before: '~~', after: '~~' },
      },
      { key: 'quote', label: '引用', icon: <Quote size={15} />, action: { kind: 'line', prefix: '> ' } },
    ],
  },
  {
    key: 'block',
    tools: [
      { key: 'ul', label: '无序列表', icon: <List size={15} />, action: { kind: 'line', prefix: '- ' } },
      { key: 'ol', label: '有序列表', icon: <ListOrdered size={15} />, action: { kind: 'line', prefix: '1. ' } },
      {
        key: 'table',
        label: '表格',
        icon: <Table size={15} />,
        action: {
          kind: 'insert',
          text: '\n| 列1 | 列2 |\n| --- | --- |\n| 内容 | 内容 |\n',
        },
      },
      { key: 'hr', label: '分割线', icon: <Minus size={15} />, action: { kind: 'insert', text: '\n---\n' } },
    ],
  },
  {
    key: 'media',
    tools: [
      { key: 'link', label: '链接', icon: <Link size={15} />, action: { kind: 'wrap', before: '[', after: '](https://)' } },
      { key: 'image', label: '图片', icon: <ImageIcon size={15} />, action: { kind: 'insert', text: '![](https://)' } },
      {
        key: 'code',
        label: '代码块',
        icon: <Code size={15} />,
        action: { kind: 'insert', text: '\n```\n\n```\n' },
      },
    ],
  },
]

function MarkdownEditor({
  value,
  onChange,
  onCancel,
  onSave,
}: {
  value: string
  onChange: (next: string) => void
  onCancel: () => void
  onSave: () => void
}) {
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const historyRef = useRef<string[]>([value])
  const historyIndex = useRef(0)
  const [preview, setPreview] = useState(true)
  const [split, setSplit] = useState(true)
  const [fullscreen, setFullscreen] = useState(false)

  const commit = (next: string) => {
    onChange(next)
    const trimmed = historyRef.current.slice(0, historyIndex.current + 1)
    trimmed.push(next)
    historyRef.current = trimmed
    historyIndex.current = trimmed.length - 1
  }

  const applyAction = (key: string, action: EditAction) => {
    if (key === 'undo') {
      if (historyIndex.current > 0) {
        historyIndex.current -= 1
        onChange(historyRef.current[historyIndex.current])
      }
      return
    }
    if (key === 'redo') {
      if (historyIndex.current < historyRef.current.length - 1) {
        historyIndex.current += 1
        onChange(historyRef.current[historyIndex.current])
      }
      return
    }
    if (key === 'clear') {
      commit('')
      return
    }

    const area = areaRef.current
    if (!area) return
    const start = area.selectionStart
    const end = area.selectionEnd
    const selected = value.slice(start, end)

    if (action.kind === 'wrap') {
      const next = `${value.slice(0, start)}${action.before}${selected}${action.after}${value.slice(end)}`
      commit(next)
      window.requestAnimationFrame(() => {
        area.focus()
        area.setSelectionRange(start + action.before.length, end + action.before.length)
      })
      return
    }

    if (action.kind === 'line') {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      const next = `${value.slice(0, lineStart)}${action.prefix}${value.slice(lineStart)}`
      commit(next)
      window.requestAnimationFrame(() => area.focus())
      return
    }

    const next = `${value.slice(0, start)}${action.text}${value.slice(end)}`
    commit(next)
    window.requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(start + action.text.length, start + action.text.length)
    })
  }

  return (
    <div
      className={`flex flex-col ${
        fullscreen ? 'fixed inset-0 z-40 bg-white' : 'min-h-0 flex-1'
      }`}
    >
      {/* 工具栏 */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#ebeef5] px-2.5">
        <div className="flex items-center">
          {TOOL_GROUPS.map((group, groupIdx) => (
            <div key={group.key} className="flex items-center">
              {groupIdx > 0 && <span className="mx-1.5 h-4 w-px bg-[#ebeef5]" />}
              {group.tools.map((tool) => (
                <button
                  key={tool.key}
                  type="button"
                  title={tool.label}
                  aria-label={tool.label}
                  onClick={() => applyAction(tool.key, tool.action)}
                  className="flex h-7 w-7 items-center justify-center rounded-[2px] text-[#606266] transition-colors hover:bg-[#f2f3f5] hover:text-[#166eff]"
                >
                  {tool.icon}
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="flex items-center">
          <button
            type="button"
            title="预览"
            aria-label="预览"
            aria-pressed={preview}
            onClick={() => setPreview((prev) => !prev)}
            className={`flex h-7 w-7 items-center justify-center rounded-[2px] transition-colors ${
              preview ? 'bg-[#e8eaed] text-[#1f2329]' : 'text-[#606266] hover:bg-[#f2f3f5]'
            }`}
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            title={split ? '仅编辑' : '分栏预览'}
            aria-label="分栏"
            onClick={() => {
              setSplit((prev) => !prev)
              setPreview(true)
            }}
            className="flex h-7 w-7 items-center justify-center rounded-[2px] text-[#606266] transition-colors hover:bg-[#f2f3f5] hover:text-[#166eff]"
          >
            {split ? <Columns2 size={15} /> : <Rows2 size={15} />}
          </button>
          <button
            type="button"
            title="同步滚动"
            aria-label="同步滚动"
            onClick={() => undefined}
            className="flex h-7 w-7 items-center justify-center rounded-[2px] text-[#606266] transition-colors hover:bg-[#f2f3f5] hover:text-[#166eff]"
          >
            <Rows2 size={15} />
          </button>
          <button
            type="button"
            title={fullscreen ? '退出全屏' : '全屏'}
            aria-label="全屏"
            onClick={() => setFullscreen((prev) => !prev)}
            className="flex h-7 w-7 items-center justify-center rounded-[2px] text-[#606266] transition-colors hover:bg-[#f2f3f5] hover:text-[#166eff]"
          >
            {fullscreen ? <Minimize2 size={15} /> : <Fullscreen size={15} />}
          </button>
        </div>
      </div>

      {/* 编辑 + 预览 */}
      <div className="flex min-h-[420px] flex-1 overflow-hidden">
        <textarea
          ref={areaRef}
          value={value}
          onChange={(event) => commit(event.target.value)}
          spellCheck={false}
          placeholder="请输入描述信息，支持 Markdown 语法"
          className="min-w-0 flex-1 resize-none px-4 py-3 font-mono text-[13px] leading-[22px] text-[#303133] outline-none placeholder:text-[#c0c4cc]"
        />
        {preview && (
          <>
            <div className="w-px shrink-0 bg-[#ebeef5]" />
            <div
              className={`min-w-0 overflow-y-auto px-4 py-3 ${split ? 'w-1/2' : 'flex-1'}`}
            >
              {value.trim() ? (
                <MarkdownView source={value} />
              ) : (
                <p className="text-[13px] leading-[22px] text-[#c0c4cc]">预览区</p>
              )}
            </div>
          </>
        )}
      </div>

      {/* 底部操作 */}
      <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#ebeef5] px-4 py-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="flex h-[30px] items-center rounded-[2px] border border-[#dcdfe6] bg-white px-4 text-[13px] leading-none text-[#606266] transition-colors hover:border-[#166eff] hover:text-[#166eff]"
        >
          取 消
        </button>
        <button
          type="button"
          onClick={onSave}
          className="flex h-[30px] items-center rounded-[2px] bg-[#166eff] px-4 text-[13px] leading-none text-white transition-colors hover:bg-[#0d5ce0]"
        >
          保 存
        </button>
      </div>
    </div>
  )
}

/* -------------------------------- 版本信息表 ------------------------------- */

const TH = 'whitespace-nowrap px-4 text-left text-[12px] font-medium text-[#5e70b6]'
const TD = 'px-4 text-[12px] text-[#606266]'

function VersionTable({
  mirror,
  onDeleteTag,
}: {
  mirror: Mirror
  onDeleteTag: (tagName: string) => void
}) {
  const isPrivate = mirror.source === 'private'
  const isHost = mirror.source === 'host'
  const [checked, setChecked] = useState<string[]>([])
  const [deleteTarget, setDeleteTarget] = useState<MirrorTag | null>(null)

  const allChecked = mirror.tags.length > 0 && checked.length === mirror.tags.length
  const toggleAll = () => setChecked(allChecked ? [] : mirror.tags.map((tag) => tag.tag))
  const toggleOne = (tagName: string) =>
    setChecked((prev) =>
      prev.includes(tagName) ? prev.filter((item) => item !== tagName) : [...prev, tagName],
    )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-auto px-3 py-4">
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr className="h-[38px] bg-[#f2f5fa]">
              {isPrivate && (
                <th className="w-[44px] px-4 text-left">
                  <input
                    type="checkbox"
                    aria-label="全选版本"
                    checked={allChecked}
                    onChange={toggleAll}
                    className="h-[14px] w-[14px] cursor-pointer accent-[#166eff]"
                  />
                </th>
              )}
              <th className={`${TH} ${isPrivate ? 'w-[17%]' : isHost ? 'w-1/3' : 'w-[25%]'}`}>版本</th>
              {isPrivate && <th className={`${TH} w-[30%]`}>制品ID</th>}
              <th className={`${TH} ${isPrivate ? 'w-[17%]' : isHost ? 'w-1/3' : 'w-[25%]'}`}>类型</th>
              {!isHost && (
                <th className={`${TH} ${isPrivate ? 'w-[15%]' : 'w-[25%]'}`}>适用加速卡</th>
              )}
              <th className={`${TH} ${isPrivate ? 'w-[13%]' : isHost ? 'w-1/3' : 'w-[25%]'}`}>大小</th>
              {isPrivate && <th className={`${TH} w-[72px]`}>操作</th>}
            </tr>
          </thead>
          <tbody>
            {mirror.tags.map((tag) => (
              <tr
                key={tag.tag}
                className={`h-[44px] border-b border-[#ebeef5] text-[12px] text-[#606266] transition-colors hover:bg-[#f5f7fa] ${
                  isPrivate ? 'bg-[#f6f7fa]' : 'bg-white'
                }`}
              >
                {isPrivate && (
                  <td className="px-4">
                    <input
                      type="checkbox"
                      aria-label={`选择版本 ${tag.tag}`}
                      checked={checked.includes(tag.tag)}
                      onChange={() => toggleOne(tag.tag)}
                      className="h-[14px] w-[14px] cursor-pointer accent-[#166eff]"
                    />
                  </td>
                )}
                <td className={`${TD} truncate`} title={tag.tag}>
                  {tag.tag}
                </td>
                {isPrivate && (
                  <td className={`${TD} truncate font-mono`} title={tag.digest ?? '-'}>
                    {tag.digest ?? '-'}
                  </td>
                )}
                <td className={TD}>{getTagArch(mirror, tag) ?? '-'}</td>
                {!isHost && <td className={TD}>{getTagVendor(mirror, tag) ?? '-'}</td>}
                <td className={TD}>{tag.size}</td>
                {isPrivate && (
                  <td className={TD}>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(tag)}
                      className="text-[12px] text-[#409eff] transition-colors hover:text-[#166eff] hover:underline"
                    >
                      删除
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {deleteTarget && (
        <div className="absolute inset-0 z-40 flex items-center justify-center">
          <button
            type="button"
            aria-label="取消删除"
            onClick={() => setDeleteTarget(null)}
            className="absolute inset-0 bg-[rgba(0,0,0,0.32)]"
          />
          <div className="relative w-[400px] rounded-[2px] bg-white shadow-[0_8px_28px_rgba(0,0,0,0.16)]">
            <header className="flex items-center justify-between border-b border-[#f0f1f3] px-5 py-3.5">
              <h2 className="text-[15px] font-medium text-[#1f2329]">删除版本</h2>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                aria-label="关闭"
                className="text-[#8a8f99] transition-colors hover:text-[#1f2329]"
              >
                <X size={16} />
              </button>
            </header>
            <div className="px-5 py-5 text-[13px] leading-6 text-[#606266]">
              确认删除版本
              <span className="mx-1 break-all font-medium text-[#1f2329]">{deleteTarget.tag}</span>
              吗？删除后无法再次基于该版本创建实例。
            </div>
            <footer className="flex items-center justify-end gap-2 border-t border-[#f0f1f3] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex h-8 items-center rounded-[2px] border border-[#dcdfe6] bg-white px-4 text-[12px] text-[#606266] transition-colors hover:border-[#166eff] hover:text-[#166eff]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTag(deleteTarget.tag)
                  setChecked((prev) => prev.filter((item) => item !== deleteTarget.tag))
                  setDeleteTarget(null)
                }}
                className="flex h-8 items-center rounded-[2px] bg-[#f53f3f] px-4 text-[12px] text-white transition-colors hover:bg-[#d93030]"
              >
                删除
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  )
}

/* -------------------------------- 镜像详情页 ------------------------------- */

export function MirrorDetail({
  mirror,
  onBack,
  onSaveDescription,
  onDeleteTag,
  showFeat,
}: {
  mirror: Mirror
  onBack: () => void
  onSaveDescription: (id: string, description: string) => void
  onDeleteTag: (id: string, tagName: string) => void
  showFeat: boolean
}) {
  const [tab, setTab] = useState<DetailTab>('desc')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(mirror.description ?? '')

  const isPrivate = mirror.source === 'private'
  const editingNow = editing && tab === 'desc'
  const hasDesc = Boolean((mirror.description ?? '').trim())

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white">
      {/* 顶部返回栏 */}
      <div className="flex h-[44px] shrink-0 items-center gap-2.5 border-b border-[#ebeef5] bg-white px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回镜像列表"
          className="flex h-6 w-6 items-center justify-center rounded-[2px] text-[#606266] transition-colors hover:bg-[#f2f3f5] hover:text-[#166eff]"
        >
          <ArrowLeft size={15} />
        </button>
        <span className="h-3.5 w-px bg-[#dcdfe6]" />
        <span className="truncate text-[13px] font-medium text-[#303133]">{mirror.name}</span>
        {mirror.framework && (
          <span className="shrink-0 rounded-[2px] bg-[#f3f0ff] px-1.5 py-0.5 text-[11px] leading-none text-[#6e56cf]">
            适用框架：{mirror.framework}
          </span>
        )}
        {showFeat && (
          <span className="text-[11px] leading-none text-[#909399]">镜像详情</span>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white px-4 py-3">
        <div
          className={`rounded-[2px] border border-[#e5e6eb] bg-white ${
            editingNow || tab === 'versions'
              ? 'flex min-h-0 flex-1 flex-col'
              : 'shrink-0'
          }`}
        >
          {/* Tab 栏 */}
          <div className="flex h-[38px] shrink-0 items-stretch border-b border-[#ebeef5] bg-[#f5f6fa]">
            {(
              [
                { key: 'desc', label: '描述信息' },
                { key: 'versions', label: '版本信息' },
              ] as { key: DetailTab; label: string }[]
            ).map((item) => {
              const active = item.key === tab
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTab(item.key)
                    setEditing(false)
                  }}
                  className={
                    active
                      ? 'flex h-full items-center bg-[#166eff] px-5 text-[13px] leading-none text-white'
                      : 'flex h-full items-center px-5 text-[13px] leading-none text-[#606266] transition-colors hover:text-[#166eff]'
                  }
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          {/* 描述信息 */}
          {tab === 'desc' &&
            (isPrivate ? (
              editingNow ? (
                <MarkdownEditor
                  value={draft}
                  onChange={setDraft}
                  onCancel={() => {
                    setDraft(mirror.description ?? '')
                    setEditing(false)
                  }}
                  onSave={() => {
                    onSaveDescription(mirror.id, draft)
                    setEditing(false)
                  }}
                />
              ) : hasDesc ? (
                <div className="flex items-start gap-2 px-7 py-6">
                  <div className="min-w-0 flex-1">
                    <MarkdownView source={mirror.description ?? ''} />
                  </div>
                  <button
                    type="button"
                    aria-label="编辑描述信息"
                    onClick={() => {
                      setDraft(mirror.description ?? '')
                      setEditing(true)
                    }}
                    className="mt-0.5 shrink-0 text-[#409eff] transition-colors hover:text-[#166eff]"
                  >
                    <SquarePen size={14} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-6 py-6 text-[13px] text-[#606266]">
                  <span>还没有添加描述信息</span>
                  <button
                    type="button"
                    aria-label="编辑描述信息"
                    onClick={() => {
                      setDraft(mirror.description ?? '')
                      setEditing(true)
                    }}
                    className="text-[#409eff] transition-colors hover:text-[#166eff]"
                  >
                    <SquarePen size={14} />
                  </button>
                </div>
              )
            ) : hasDesc ? (
              <div className="whitespace-pre-wrap px-7 py-7 text-[13px] leading-[22px] text-[#606266]">
                {mirror.description}
              </div>
            ) : (
              <div className="h-[22px]" />
            ))}

          {/* 版本信息 */}
          {tab === 'versions' && (
            <VersionTable mirror={mirror} onDeleteTag={(tagName) => onDeleteTag(mirror.id, tagName)} />
          )}
        </div>
      </div>
    </div>
  )
}
