/**
 * 算力加速平台 - 基础资源 - 镜像管理
 *
 * 1:1 还原设计稿：标题 + 来源 Tab（浅灰底 + 品牌蓝实心胶囊）+ 右侧检索
 * + 四列镜像卡片（图标 / 名称 / 版本 / 大小 / 类型 / 地址 / 双按钮）+ 右下分页。
 */
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Check, ChevronDown, Copy, RefreshCw, Search, X } from 'lucide-react'
import { PlatformHeader, SideNav } from './_shared'
import { TablePagination } from '@/lib/table-pagination'
import { DocPanel, DocProvider, FEATURES, NewTag } from './feature-tags'

/** 设计稿取色：Tab 栏底、卡片描边（品牌蓝 #1b70f5 直接写在类名里） */
const TABBAR_BG = 'bg-[#f5f6fa]'
const CARD_BORDER = 'border-[#e0e0e0]'

type MirrorSource = 'container' | 'public' | 'private'

interface Mirror {
  id: string
  name: string
  version: string
  size: string
  arch: string
  address: string
  source: MirrorSource
  /** 私有镜像才有的仓库凭证 */
  repoAccount?: string
  repoSecret?: string
  /** 图标样式：按镜像家族着色 */
  glyph: 'ubuntu' | 'pytorch' | 'docker' | 'generic'
}

const TABS: { key: MirrorSource; label: string }[] = [
  { key: 'container', label: '容器镜像' },
  { key: 'public', label: '主机镜像' },
  { key: 'private', label: '私有镜像' },
]

const MIRRORS: Mirror[] = [
  {
    id: 'm-ubuntu',
    name: 'ubuntu',
    version: '22.04.5-LTS-amd64',
    size: '634.06 MB',
    arch: 'amd64',
    address: 'harbor.10.102.78.254.nip.io/public-ai-infra-vm/ubuntu:22.04.5-LTS-amd64',
    source: 'container',
    glyph: 'ubuntu',
  },
  {
    id: 'm-pytorch',
    name: 'pytorch',
    version: '2.1.0-py310-cu121-ubuntu22.04',
    size: '8.42 GB',
    arch: 'amd64',
    address: 'harbor.10.102.78.254.nip.io/public-ai-infra-vm/pytorch:2.1.0-py310-cu121',
    source: 'container',
    glyph: 'pytorch',
  },
  {
    id: 'm-cuda',
    name: 'cuda',
    version: '12.1.1-cudnn8-devel-ubuntu22.04',
    size: '6.28 GB',
    arch: 'amd64',
    address: 'harbor.10.102.78.254.nip.io/public-ai-infra-vm/cuda:12.1.1-devel',
    source: 'container',
    glyph: 'generic',
  },
  {
    id: 'm-nginx',
    name: 'nginx',
    version: '1.25.3-alpine',
    size: '48.72 MB',
    arch: 'amd64',
    address: 'harbor.10.102.78.254.nip.io/public-ai-infra-vm/nginx:1.25.3-alpine',
    source: 'container',
    glyph: 'docker',
  },
  {
    id: 'm-ubuntu2',
    name: 'ubuntu-dev',
    version: '20.04-cann8.0-py38',
    size: '3.18 GB',
    arch: 'amd64',
    address: 'harbor.10.102.78.254.nip.io/public-ai-infra-vm/ubuntu-dev:20.04-cann8.0',
    source: 'container',
    glyph: 'ubuntu',
  },
  {
    id: 'm-busybox',
    name: 'busybox',
    version: '1.36.1-glibc',
    size: '4.26 MB',
    arch: 'arm64',
    address: 'harbor.10.102.78.254.nip.io/public-ai-infra-vm/busybox:1.36.1-glibc',
    source: 'container',
    glyph: 'docker',
  },
  {
    id: 'm-vllm',
    name: 'vllm',
    version: '0.6.3-py310-cu121-ubuntu22.04',
    size: '12.84 GB',
    arch: 'amd64',
    address: 'harbor.10.102.78.254.nip.io/public-ai-infra-vm/vllm:0.6.3',
    source: 'public',
    glyph: 'generic',
  },
  {
    id: 'm-ray',
    name: 'ray',
    version: '2.9.3-py310-cu121',
    size: '9.16 GB',
    arch: 'arm64',
    address: 'harbor.10.102.78.254.nip.io/public-ai-infra-vm/ray:2.9.3',
    source: 'public',
    glyph: 'generic',
  },
  {
    id: 'm-custom-pt',
    name: 'pytorch',
    version: '2.1.0-3.9-ascend910b-ubuntu20.04-arm64-container-mgql4rkh-20261119115026',
    size: '18.46 GB',
    arch: 'arm64',
    address:
      'harbor.10.102.78.254.nip.io/new-test/pytorch:2.1.0-3.9-ascend910b-ubuntu20.04-arm64-container-mgql4rkh-20261119115026',
    source: 'private',
    repoAccount: 'robot$new-test+default-robot',
    repoSecret: '******',
    glyph: 'pytorch',
  },
  {
    id: 'm-custom-ub',
    name: 'ubuntu-custom',
    version: '22.04-cann8.0-torch2.1',
    size: '2.36 GB',
    arch: 'arm64',
    address: 'harbor.10.102.78.254.nip.io/new-test/ubuntu-custom:22.04-cann8.0',
    source: 'private',
    repoAccount: 'robot$new-test+default-robot',
    repoSecret: '******',
    glyph: 'ubuntu',
  },
]

/** 每页条数选项：与参考稿的 Element Plus 分页一致 */
const PAGE_SIZE_OPTIONS = [10, 20, 50]

/* --------------------------------- 图标 ---------------------------------- */

/**
 * 镜像家族图标：40×40 画布，纯 SVG 绘制。
 * 参考稿中所有卡片图标统一为同一种蓝色（#1688C6），仅轮廓不同，
 * 因此这里只保留家族轮廓差异，颜色收敛为一个蓝色。
 */
const GLYPH_BLUE = '#1688C6'

function MirrorGlyph({ kind }: { kind: Mirror['glyph'] }) {
  if (kind === 'ubuntu') {
    return (
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
        <circle cx="20" cy="20" r="13" fill="none" stroke={GLYPH_BLUE} strokeWidth="2.6" />
        <circle cx="20" cy="20" r="3.8" fill={GLYPH_BLUE} />
        <circle cx="31.6" cy="25" r="3" fill={GLYPH_BLUE} />
        <circle cx="31.6" cy="15" r="3" fill={GLYPH_BLUE} />
        <circle cx="11.4" cy="10" r="3" fill={GLYPH_BLUE} />
      </svg>
    )
  }
  if (kind === 'pytorch') {
    return (
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
        <circle cx="20" cy="23" r="10" fill="none" stroke={GLYPH_BLUE} strokeWidth="2.6" />
        <path d="M22 5.5v7" stroke={GLYPH_BLUE} strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="22" cy="6" r="2" fill={GLYPH_BLUE} />
      </svg>
    )
  }
  if (kind === 'docker') {
    return (
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
        <g fill={GLYPH_BLUE}>
          <rect x="7" y="15" width="6" height="5" rx="0.6" />
          <rect x="14" y="15" width="6" height="5" rx="0.6" />
          <rect x="21" y="15" width="6" height="5" rx="0.6" />
          <rect x="14" y="9.4" width="6" height="5" rx="0.6" />
          <rect x="21" y="9.4" width="6" height="5" rx="0.6" />
        </g>
        <path
          d="M4 22h28c0 4.6-4.2 8.4-11.4 8.4C11.6 30.4 6.6 27 4 22Z"
          fill={GLYPH_BLUE}
        />
      </svg>
    )
  }
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
      <rect x="6" y="9" width="28" height="10" rx="2" fill="none" stroke={GLYPH_BLUE} strokeWidth="2.6" />
      <rect x="6" y="22" width="28" height="10" rx="2" fill="none" stroke={GLYPH_BLUE} strokeWidth="2.6" />
    </svg>
  )
}

/* -------------------------------- 小组件 --------------------------------- */

/** 卡片主体里的一行「标签：值」 */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-baseline gap-1 text-[13px] leading-5 text-[#8a8f99]">
      <span className="shrink-0">{label}：</span>
      <span className="min-w-0 flex-1 truncate text-[#1f2329]">{children}</span>
    </div>
  )
}

/** 架构标签：小号浅蓝底 */
function ArchTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-[17px] items-center rounded-[2px] bg-[#ecf5ff] px-1.5 text-[11px] leading-none text-[#409eff]">
      {children}
    </span>
  )
}

/** 卡片底部按钮：主按钮实心蓝，次按钮描边 */
function CardButton({
  tone,
  onClick,
  children,
}: {
  tone: 'primary' | 'ghost' | 'danger'
  onClick: () => void
  children: ReactNode
}) {
  const base =
    'flex h-[36px] flex-1 items-center justify-center rounded-[2px] text-[13px] leading-none transition-colors'
  if (tone === 'primary') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} bg-[#1b70f5] text-white hover:bg-[#1560d8]`}
      >
        {children}
      </button>
    )
  }
  if (tone === 'danger') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} border border-[#f5c2c0] bg-white text-[#f53f3f] hover:border-[#f53f3f]`}
      >
        {children}
      </button>
    )
  }
  // 参考稿里的「详情」是浅蓝描边 + 蓝色文字，而非灰色描边
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${base} border border-[#b3cbfb] bg-white text-[#598bf7] hover:border-[#598bf7] hover:bg-[#f2f7ff]`}
    >
      {children}
    </button>
  )
}

/** 镜像卡片 */
function MirrorCard({
  mirror,
  onDetail,
  onCreateInstance,
  onDelete,
}: {
  mirror: Mirror
  onDetail: () => void
  onCreateInstance: () => void
  onDelete: () => void
}) {
  const isPrivate = mirror.source === 'private'
  const [tagOpen, setTagOpen] = useState(false)

  const tagOptions = Array.from(
    new Set(
      [
        mirror.version,
        ...MIRRORS.filter((item) => item.name === mirror.name).map((item) => item.version),
      ].filter(Boolean),
    ),
  )

  return (
    <article
      className={`flex flex-col rounded-b-[2px] border-x border-b ${CARD_BORDER} bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-shadow hover:shadow-[0_4px_14px_rgba(0,0,0,0.12)]`}
    >
      {/* icon + name + image tag dropdown */}
      <div className="flex flex-col items-center px-4 pt-4">
        <MirrorGlyph kind={mirror.glyph} />
        <h3
          className="mt-2.5 w-full truncate text-center text-[15px] font-medium leading-6 text-[#1f2329]"
          title={mirror.name}
        >
          {mirror.name}
        </h3>
        <div className="relative mt-0.5 w-full">
          <button
            type="button"
            onClick={() => setTagOpen((value) => !value)}
            className="mx-auto flex h-[22px] max-w-full items-center gap-1 rounded-[2px] border border-[#e0e0e0] bg-white px-1.5 text-[12px] leading-none text-[#8a8f99] transition-colors hover:border-[#1b70f5] hover:text-[#1b70f5]"
            title={mirror.version}
            aria-label={`镜像 tag：${mirror.version}`}
          >
            <span className="truncate">{mirror.version}</span>
            <ChevronDown size={11} className="shrink-0 text-[#a8adb7]" aria-hidden />
          </button>
          {tagOpen && (
            <div className="absolute left-1/2 top-full z-20 mt-1 w-[220px] -translate-x-1/2 rounded-[2px] border border-[#e5e6eb] bg-white py-1 shadow-[0_4px_14px_rgba(0,0,0,0.12)]">
              {tagOptions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTagOpen(false)}
                  className="block w-full truncate px-3 py-1.5 text-left text-[12px] leading-5 text-[#4e5969] hover:bg-[#f2f7ff] hover:text-[#1b70f5]"
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 元信息 */}
      <div className="flex flex-col gap-1.5 px-4 pt-3">
        <Field label="镜像大小">{mirror.size}</Field>
        <div className="flex min-w-0 items-baseline gap-1 text-[13px] leading-5 text-[#8a8f99]">
          <span className="shrink-0">镜像类型：</span>
          <ArchTag>{mirror.arch}</ArchTag>
        </div>
        {isPrivate && (
          <>
            <Field label="镜像仓库账号">{mirror.repoAccount}</Field>
            <Field label="镜像仓库密钥">{mirror.repoSecret}</Field>
          </>
        )}
        <div className="flex min-w-0 items-baseline gap-1 text-[13px] leading-5 text-[#8a8f99]">
          <span className="shrink-0">镜像地址：</span>
          <span
            className="min-w-0 flex-1 truncate text-[#1f2329]"
            title={mirror.address}
          >
            {mirror.address}
          </span>
        </div>
      </div>

      {/* 操作 */}
      <div className="mt-auto flex items-center gap-2 px-4 pb-4 pt-3">
        {isPrivate ? (
          <>
            <CardButton tone="ghost" onClick={onDetail}>
              详情
            </CardButton>
            <CardButton tone="danger" onClick={onDelete}>
              删除
            </CardButton>
          </>
        ) : (
          <>
            <CardButton tone="primary" onClick={onCreateInstance}>
              创建主机实例
            </CardButton>
            <CardButton tone="ghost" onClick={onDetail}>
              详情
            </CardButton>
          </>
        )}
      </div>
    </article>
  )
}

/** 详情抽屉 */
function DetailDrawer({ mirror, onClose }: { mirror: Mirror; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const rows: { label: string; value: ReactNode }[] = [
    { label: '镜像名称', value: mirror.name },
    { label: '镜像版本', value: mirror.version },
    { label: '镜像大小', value: mirror.size },
    { label: '镜像类型', value: mirror.arch },
    { label: '镜像来源', value: TABS.find((tab) => tab.key === mirror.source)?.label },
    ...(mirror.repoAccount ? [{ label: '镜像仓库账号', value: mirror.repoAccount }] : []),
    ...(mirror.repoSecret ? [{ label: '镜像仓库密钥', value: mirror.repoSecret }] : []),
  ]

  return (
    <div className="absolute inset-0 z-30 flex justify-end">
      <button
        type="button"
        aria-label="关闭详情"
        onClick={onClose}
        className="absolute inset-0 bg-[rgba(0,0,0,0.28)]"
      />
      <aside className="relative flex h-full w-[460px] flex-col bg-white shadow-[-4px_0_16px_rgba(0,0,0,0.10)]">
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#e5e6eb] px-4">
          <h2 className="text-[15px] font-medium text-[#1f2329]">镜像详情</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-7 w-7 items-center justify-center rounded-[2px] text-[#8a8f99] transition-colors hover:bg-[#f2f3f5] hover:text-[#1f2329]"
          >
            <X size={15} />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <MirrorGlyph kind={mirror.glyph} />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium text-[#1f2329]">{mirror.name}</p>
              <p className="truncate text-[12px] text-[#8a8f99]">{mirror.version}</p>
            </div>
          </div>

          <dl className="flex flex-col gap-2.5 border-t border-[#f0f1f3] pt-3">
            {rows.map((row) => (
              <div key={row.label} className="flex items-start gap-3 text-[12px] leading-5">
                <dt className="w-[92px] shrink-0 text-[#8a8f99]">{row.label}</dt>
                <dd className="min-w-0 flex-1 break-all text-[#1f2329]">{row.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-1 border-t border-[#f0f1f3] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[#8a8f99]">镜像地址</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(mirror.address)
                  setCopied(true)
                  window.setTimeout(() => setCopied(false), 1600)
                }}
                className="flex items-center gap-1 text-[12px] text-[#1b70f5] hover:underline"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? '已复制' : '复制'}
              </button>
            </div>
            <code className="mt-1.5 block break-all rounded-[2px] bg-[#f5f6fa] p-2 font-mono text-[11px] leading-[17px] text-[#4e5969]">
              docker pull {mirror.address}
            </code>
          </div>
        </div>

        <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-[#e5e6eb] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 items-center rounded-[2px] border border-[#dcdfe6] bg-white px-4 text-[12px] text-[#4e5969] transition-colors hover:border-[#1b70f5] hover:text-[#1b70f5]"
          >
            关闭
          </button>
        </footer>
      </aside>
    </div>
  )
}

/** 删除确认 */
function DeleteDialog({
  mirror,
  onClose,
  onConfirm,
}: {
  mirror: Mirror
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center">
      <button
        type="button"
        aria-label="取消删除"
        onClick={onClose}
        className="absolute inset-0 bg-[rgba(0,0,0,0.32)]"
      />
      <div className="relative w-[420px] rounded-[2px] bg-white shadow-[0_8px_28px_rgba(0,0,0,0.16)]">
        <header className="flex items-center justify-between border-b border-[#f0f1f3] px-5 py-3.5">
          <h2 className="text-[15px] font-medium text-[#1f2329]">删除镜像</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="text-[#8a8f99] transition-colors hover:text-[#1f2329]"
          >
            <X size={16} />
          </button>
        </header>
        <div className="px-5 py-5 text-[13px] leading-6 text-[#4e5969]">
          确认删除镜像
          <span className="mx-1 font-medium text-[#1f2329]">{mirror.name}</span>
          吗？删除后使用该镜像创建的实例不受影响，但无法再次基于它创建实例。
        </div>
        <footer className="flex items-center justify-end gap-2 border-t border-[#f0f1f3] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 items-center rounded-[2px] border border-[#dcdfe6] bg-white px-4 text-[12px] text-[#4e5969] transition-colors hover:border-[#1b70f5] hover:text-[#1b70f5]"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex h-8 items-center rounded-[2px] bg-[#f53f3f] px-4 text-[12px] text-white transition-colors hover:bg-[#d93030]"
          >
            删除
          </button>
        </footer>
      </div>
    </div>
  )
}

/* ---------------------------------- 页面 --------------------------------- */

export default function MirrorPage({
  __showFeat = false,
}: {
  __showFeat?: boolean
} = {}) {
  const [tab, setTab] = useState<MirrorSource>('container')
  const [keyword, setKeyword] = useState('')
  const [applied, setApplied] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0])
  const [mirrors, setMirrors] = useState<Mirror[]>(MIRRORS)
  const [detail, setDetail] = useState<Mirror | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Mirror | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [docCode, setDocCode] = useState<string | null>(null)

  /** Tab + 关键字过滤 */
  const filtered = useMemo(() => {
    const key = applied.trim().toLowerCase()
    return mirrors.filter((mirror) => {
      if (mirror.source !== tab) return false
      if (!key) return true
      return (
        mirror.name.toLowerCase().includes(key) ||
        mirror.version.toLowerCase().includes(key)
      )
    })
  }, [mirrors, tab, applied])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * pageSize, current * pageSize)

  const flash = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(null), 2200)
  }

  const switchTab = (next: MirrorSource) => {
    setTab(next)
    setPage(1)
    setApplied('')
    setKeyword('')
  }

  return (
    <DocProvider showFeat={__showFeat} features={FEATURES} onOpenDoc={setDocCode}>
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-white [font-family:'PingFang_SC','Microsoft_YaHei',Arial,sans-serif]">
        <PlatformHeader />
        <div className="flex min-h-0 flex-1">
          <SideNav activeKey="镜像管理" />

          <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-white">
            {/* 标题 */}
            <div className="flex shrink-0 items-center gap-2 px-4 pb-2 pt-3">
              <h1 className="text-[20px] font-medium leading-7 text-[#1f2329]">镜像管理</h1>
              {__showFeat && <NewTag code="F-NAV" compact />}
            </div>

            {/* Tab 栏：左右与底部卡片网格对齐，检索控件覆盖在灰底右侧 */}
            <div className={`flex shrink-0 items-center justify-between ${TABBAR_BG} mx-4 h-9`}>
              <div className="flex items-center gap-1">
                {TABS.map((item) => {
                  const active = item.key === tab
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => switchTab(item.key)}
                      className={
                        active
                          ? `flex h-[36px] items-center rounded-[2px] px-3 text-[13px] leading-none text-white bg-[#1b70f5]`
                          : 'flex h-[36px] items-center rounded-[2px] px-3 text-[13px] leading-none text-[#4e5969] transition-colors hover:text-[#1b70f5]'
                      }
                    >
                      {item.label}
                    </button>
                  )
                })}
                {__showFeat && <NewTag code="F-TAB" compact className="ml-1" />}
              </div>

              {/* 检索控件覆盖在灰色 Tab 背景右侧 */}
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <div className="flex h-[36px] items-center rounded-[2px] border border-[#dcdfe6] bg-white pl-2 pr-1 transition-colors focus-within:border-[#1b70f5]">
                <Search size={13} className="shrink-0 text-[#a8adb7]" aria-hidden />
                <input
                  type="text"
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      setApplied(keyword)
                      setPage(1)
                    }
                  }}
                  placeholder="请输入镜像名称"
                  aria-label="搜索镜像名称"
                  className="h-full w-[180px] bg-transparent px-1.5 text-[13px] leading-none text-[#1f2329] outline-none placeholder:text-[#a8adb7]"
                />
                <button
                  type="button"
                  aria-label="搜索"
                  onClick={() => {
                    setApplied(keyword)
                    setPage(1)
                  }}
                  className="flex h-[21px] w-[21px] items-center justify-center rounded-[2px] text-[#8a8f99] transition-colors hover:bg-[#f2f3f5] hover:text-[#1b70f5]"
                >
                  <Search size={12} aria-hidden />
                </button>
              </div>
              <button
                type="button"
                aria-label="刷新"
                title="刷新"
                onClick={() => flash('已刷新镜像列表')}
                className="flex h-[36px] w-[36px] items-center justify-center rounded-[2px] border border-[#dcdfe6] bg-white text-[#4e5969] transition-colors hover:border-[#1b70f5] hover:text-[#1b70f5]"
              >
                <RefreshCw size={13} aria-hidden />
              </button>
            </div>
          </div>
            {/* 卡片网格 */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-3">
              {pageRows.length > 0 ? (
                <div className="grid grid-cols-1 gap-[6px] md:grid-cols-2 xl:grid-cols-4">
                  {pageRows.map((mirror) => (
                    <MirrorCard
                      key={mirror.id}
                      mirror={mirror}
                      onDetail={() => setDetail(mirror)}
                      onCreateInstance={() => flash(`正在基于 ${mirror.name} 创建主机实例`)}
                      onDelete={() => setDeleteTarget(mirror)}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-[12px] text-[#8a8f99]">
                  <p>{applied ? `没有匹配「${applied}」的镜像` : '该分类下暂无镜像'}</p>
                  {applied && (
                    <button
                      type="button"
                      onClick={() => {
                        setApplied('')
                        setKeyword('')
                      }}
                      className="mt-2 text-[12px] text-[#1b70f5] hover:underline"
                    >
                      清空搜索条件
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 分页 */}
            <div className="flex h-12 shrink-0 items-center justify-end px-4">
              {__showFeat && <NewTag code="F-PAGINATION" compact className="mr-3" />}
              <TablePagination
                total={filtered.length}
                page={current}
                pageSize={pageSize}
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                pageSizeWidth={112}
                onChange={({ page: nextPage, pageSize: nextSize }) => {
                  setPageSize(nextSize)
                  setPage(nextPage)
                }}
              />
            </div>
          </main>
        </div>

        {detail && <DetailDrawer mirror={detail} onClose={() => setDetail(null)} />}

        {deleteTarget && (
          <DeleteDialog
            mirror={deleteTarget}
            onClose={() => setDeleteTarget(null)}
            onConfirm={() => {
              const name = deleteTarget.name
              setMirrors((prev) => prev.filter((item) => item.id !== deleteTarget.id))
              setDeleteTarget(null)
              setPage(1)
              flash(`已删除镜像 ${name}`)
            }}
          />
        )}

        {toast && (
          <div className="pointer-events-none absolute left-1/2 top-4 z-50 -translate-x-1/2 rounded-[2px] bg-[rgba(31,35,41,0.88)] px-3 py-1.5 text-[12px] text-white">
            {toast}
          </div>
        )}
      </div>

      <DocPanel code={docCode} onClose={() => setDocCode(null)} />
    </DocProvider>
  )
}
