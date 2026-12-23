/**
 * 算力加速平台 - 基础资源 - 镜像管理
 *
 * 1:1 还原设计稿：标题 + 白底面板（Tab 整行 + 独立工具栏 + 四列镜像卡片 + 底部条数/页码跳转）。
 *
 * 约定：
 *   - 面板与卡片配色取自设计稿（Tab 底 #f5f6fa、描边 #e5e6eb）；
 *   - 品牌蓝统一用 #166eff，与通用件 SearchBar / TablePagination 的 --shell-accent 一致；
 *   - 检索条与分页复用 src/lib 通用件，不在此处重造控件。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Check, ChevronDown, Copy, X } from 'lucide-react'
import { PlatformHeader, SideNav } from './_shared'
import { SearchBar } from '@/lib/search-bar'
import { TablePagination } from '@/lib/table-pagination'
import { DocPanel, DocProvider, FEATURES, NewTag } from './feature-tags'
import { MirrorDetail } from './MirrorDetail'

import { useNavigate } from 'react-router-dom'

/* ------------------------------- 镜像目录与常量 ------------------------------ */

import {
  MIRRORS,
  PRIVATE_REPO_ACCOUNT,
  PRIVATE_REPO_SECRET,
  getTagArch,
  getTagVendor,
} from './catalog'

/** 类型对外再导出：详情页等兄弟模块仍可从 './index' 取类型 */
export type { MirrorSource, GlyphKind, MirrorTag, Mirror } from './catalog'
import type { GlyphKind, MirrorSource, MirrorTag, Mirror } from './catalog'

const TABS: { key: MirrorSource; label: string }[] = [
  { key: 'container', label: '容器镜像' },
  { key: 'host', label: '主机镜像' },
  { key: 'inference', label: '推理镜像' },
  { key: 'private', label: '私有镜像' },
]

/** 卡片主按钮文案：按镜像分类决定「创建 X 实例」 */
const CREATE_INSTANCE_LABEL: Record<MirrorSource, string> = {
  container: '创建容器实例',
  host: '创建主机实例',
  inference: '创建推理实例',
  private: '创建容器实例',
}

/** 创建成功提示中的实例类型名 */
const INSTANCE_NOUN: Record<MirrorSource, string> = {
  container: '容器实例',
  host: '主机实例',
  inference: '推理实例',
  private: '容器实例',
}


/** 每页条数选项：与参考稿的 Element Plus 分页一致 */
const PAGE_SIZE_OPTIONS = [10, 20, 50]

/* --------------------------------- 图标 ---------------------------------- */

/**
 * 镜像家族图标：64×64 彩色官方标志（多色 fill）。
 * 设计稿里容器/主机镜像展示的是各框架的官方彩色 logo，而非统一单色轮廓。
 */
function MirrorGlyph({ kind }: { kind: GlyphKind }) {
  if (kind === 'miniconda') {
    // 绿色开口环 + 左上散落的粒子（Anaconda / Miniconda）
    return (
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
        {/* 主体开口环：从 150° 顺时针到 300°，缺口留在左上 */}
        <path
          d="M20 18.5A19 19 0 1 1 17.5 44"
          fill="none"
          stroke="#43B02A"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        {/* 缺口处的粒子：由大到小的三角形与圆点 */}
        <g fill="#43B02A">
          <path d="M19 16 13.6 21.4 12 14.2Z" />
          <path d="M25.5 12.4 22 7.6 29.2 7.4Z" />
          <circle cx="9.6" cy="27.2" r="2.2" />
          <circle cx="33.4" cy="8.6" r="1.6" />
          <circle cx="13.4" cy="9.4" r="1.3" />
        </g>
        {/* 环内高光，模拟设计稿的浅绿内圈 */}
        <circle cx="33" cy="34" r="12" fill="none" stroke="#43B02A" strokeWidth="1.6" opacity="0.35" />
      </svg>
    )
  }

  if (kind === 'tensorflow') {
    // 橙色立体 TF 字母块（白底，无背景六边形）
    return (
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
        {/* 顶面 */}
        <g fill="#FFA800">
          <path d="M30 5 11 15.9l7.6 4.4L30 14.2Z" />
          <path d="M34 5 53 15.9l-7.6 4.4L34 14.2Z" />
          <path d="M30 14.2 34 14.2 34 24.2 30 24.2Z" />
        </g>
        {/* 左侧面（亮橙） */}
        <g fill="#FF6F00">
          <path d="M28.6 24.6 11 14.4v23.2l17.6 10.2Z" />
          <path d="M18.6 41.6 28.6 47.4v9.8l-10-5.8Z" />
        </g>
        {/* 右侧面（暗橙） */}
        <g fill="#E65100">
          <path d="M35.4 24.6 53 14.4v23.2L35.4 47.8Z" />
          <path d="M35.4 32.8 46 38.9v9.8l-10.6-6.1Z" />
        </g>
      </svg>
    )
  }

  if (kind === 'docker') {
    // 蓝色鲸鱼 + 三层集装箱（左脸、白眼睛、圆润腹部、右侧尾鳍）
    return (
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
        <g fill="#099CEC">
          {/* 底层 5 个 */}
          <rect x="11" y="30" width="8" height="8" rx="0.8" />
          <rect x="20.5" y="30" width="8" height="8" rx="0.8" />
          <rect x="30" y="30" width="8" height="8" rx="0.8" />
          <rect x="39.5" y="30" width="8" height="8" rx="0.8" />
          {/* 中层 3 个 */}
          <rect x="20.5" y="21" width="8" height="8" rx="0.8" />
          <rect x="30" y="21" width="8" height="8" rx="0.8" />
          <rect x="39.5" y="21" width="8" height="8" rx="0.8" />
          {/* 顶层 1 个 */}
          <rect x="30" y="12" width="8" height="8" rx="0.8" />
        </g>
        {/* 鲸鱼身体：左侧圆头，右侧收窄 */}
        <path
          d="M7 39.4h48.2c1.2 0 1.9.6 1.6 1.8-2.4 8.6-10.2 15.2-21 15.2H22.4C12.9 56.4 5.8 49.6 4.4 41.6c-.2-1.3.8-2.2 2.6-2.2Z"
          fill="#1D91D0"
        />
        {/* 尾鳍：实心弯钩 */}
        <path
          d="M54.6 40.6c2.8 0 5.4.8 6.9 2.6.7.9.2 2-1 2.2-1.9.3-3.3-.3-4.6-1.2 1.2 2 1.3 3.9.3 5.5-.6 1-1.8 1-2.3 0-1-1.9-1-4.1-.6-6.3.2-1.6.7-2.8 1.3-2.8Z"
          fill="#1D91D0"
        />
        {/* 眼睛 */}
        <circle cx="17.5" cy="45.6" r="2.6" fill="#FFFFFF" />
      </svg>
    )
  }

  // ubuntu：橙红圆 + 白色「友谊之环」
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="28" fill="#E95420" />
      {/* 白色空心环 */}
      <circle cx="32" cy="32" r="13.4" fill="none" stroke="#FFFFFF" strokeWidth="6.2" />
      {/* 三个节点：白点 + 橙红描边，压在环上形成分断 */}
      <g>
        <circle cx="18.6" cy="32" r="5" fill="#FFFFFF" stroke="#E95420" strokeWidth="2.2" />
        <circle cx="38.7" cy="20.4" r="5" fill="#FFFFFF" stroke="#E95420" strokeWidth="2.2" />
        <circle cx="38.7" cy="43.6" r="5" fill="#FFFFFF" stroke="#E95420" strokeWidth="2.2" />
      </g>
    </svg>
  )
}

/* -------------------------------- 小组件 --------------------------------- */

const CHIP_BLUE = 'bg-[#2470f0]'
const CHIP_ORANGE = 'bg-[#e6a23c]'
const CHIP_PURPLE = 'bg-[#6e56cf]'

/** 实心小标签：框架（紫）/ 架构（蓝）/ 厂商（橙） */
function Chip({ tone, children }: { tone: 'blue' | 'orange' | 'purple'; children: ReactNode }) {
  const bg = tone === 'blue' ? CHIP_BLUE : tone === 'orange' ? CHIP_ORANGE : CHIP_PURPLE
  return (
    <span
      className={`inline-flex h-[18px] shrink-0 items-center rounded-[2px] px-1.5 text-[11px] leading-none text-white ${bg}`}
    >
      {children}
    </span>
  )
}

/** 卡片底部按钮：主按钮实心蓝，其余均为蓝描边蓝字 */
function CardButton({
  tone,
  onClick,
  children,
}: {
  tone: 'primary' | 'outline'
  onClick: () => void
  children: ReactNode
}) {
  const base =
    'flex h-[32px] flex-1 items-center justify-center rounded-[4px] text-[13px] leading-none transition-colors'
  if (tone === 'primary') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} bg-[#166eff] text-white hover:bg-[#0d5ce0]`}
      >
        {children}
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${base} border border-[#409eff] bg-white text-[#166eff] hover:bg-[#ecf5ff]`}
    >
      {children}
    </button>
  )
}

/** 复制小按钮（inline 模式用于推送命令弹窗，贴在命令尾部） */
function CopyButton({
  text,
  onCopied,
  inline = false,
}: {
  text: string
  onCopied: () => void
  inline?: boolean
}) {
  const [done, setDone] = useState(false)
  const size = inline ? 14 : 13
  return (
    <button
      type="button"
      aria-label="复制"
      title="复制"
      onClick={() => {
        void navigator.clipboard?.writeText(text)
        setDone(true)
        onCopied()
        window.setTimeout(() => setDone(false), 1400)
      }}
      className={
        inline
          ? 'ml-1.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] align-middle text-[#409eff] transition-colors hover:bg-[#ecf5ff] hover:text-[#166eff]'
          : 'flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] text-[#166eff] transition-colors hover:bg-[#e8f0ff]'
      }
    >
      {done ? <Check size={size} aria-hidden /> : <Copy size={size} aria-hidden />}
    </button>
  )
}

/** 黄色感叹号警示图标（推送命令「注意」提示前） */
function WarningTriangleIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className="mr-1 inline-block h-[14px] w-[14px] shrink-0 -translate-y-[1px] align-middle"
    >
      <path
        d="M8 1.6 15 14.2H1L8 1.6Z"
        fill="#fadb14"
        stroke="#d4a017"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M8 6v4.1" stroke="#1f2329" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="8" cy="12.3" r="0.9" fill="#1f2329" />
    </svg>
  )
}

/** 行内命令：浅灰药丸底 + 末尾内联复制按钮（长命令自动换行仍保持药丸背景） */
function InlineCommand({ command, onCopied }: { command: string; onCopied: () => void }) {
  return (
    <div className="leading-[26px]">
      <code className="box-decoration-clone rounded-[3px] bg-[#f4f5f7] px-1.5 py-[2px] font-mono text-[13px] text-[#303133]">
        {command}
      </code>
      <CopyButton text={command} onCopied={onCopied} inline />
    </div>
  )
}

/* -------------------------------- 镜像卡片 -------------------------------- */

function MirrorCard({
  mirror,
  showFeat,
  onDetail,
  onCreateInstance,
  onDelete,
}: {
  mirror: Mirror
  showFeat: boolean
  onDetail: (tag: MirrorTag) => void
  onCreateInstance: (tag: MirrorTag) => void
  onDelete: () => void
}) {
  const [tagIdx, setTagIdx] = useState(0)
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const isPrivate = mirror.source === 'private'
  const tag = mirror.tags[Math.min(tagIdx, mirror.tags.length - 1)] ?? mirror.tags[0]
  // 元数据按「当前选中的 tag」解析：版本级 > 镜像级，缺失即展示 -
  const tagArch = getTagArch(mirror, tag)
  const tagVendor = getTagVendor(mirror, tag)
  const hasMeta = Boolean(mirror.framework || tagArch || tagVendor)

  // 点击外部 / Esc 关闭 tag 下拉
  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <article className="flex min-w-0 flex-col rounded-[4px] border border-[#e5e6eb] bg-white px-4 pb-4 pt-5 shadow-[0_2px_12px_rgba(0,0,0,0.05)] transition-shadow hover:shadow-[0_4px_16px_rgba(0,0,0,0.10)]">
      {/* 图标 + 名称 + tag 下拉 */}
      <div className="flex w-full min-w-0 flex-col items-center">
        <MirrorGlyph kind={mirror.glyph} />
        <div className="mt-3 flex w-full items-center justify-center gap-1.5">
          <h3 className="min-w-0 truncate text-[13px] leading-5 text-[#409eff]" title={mirror.name}>
            {mirror.name}
          </h3>
          {showFeat && mirror.id === MIRRORS[0].id && <NewTag code="F-CARD" compact />}
        </div>

        {/* 名称与 tag 下拉之间的分隔线 */}
        <div className="my-2.5 h-px w-full bg-[#f0f2f5]" />

        <div ref={boxRef} className="relative w-full min-w-0">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={`镜像 tag：${tag.tag}`}
            className="box-border flex h-8 w-full min-w-0 items-center justify-between gap-2 overflow-hidden rounded-[4px] border border-[#dcdfe6] bg-white px-2.5 text-[12px] leading-none text-[#606266] transition-colors hover:border-[#409eff]"
          >
            <span className="min-w-0 flex-1 truncate text-left">{tag.tag}</span>
            <ChevronDown
              size={12}
              aria-hidden
              className={`shrink-0 text-[#909399] transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>
          {open && (
            <div className="absolute left-0 top-full z-30 mt-1 max-h-[168px] w-full overflow-y-auto rounded-[4px] border border-[#e5e6eb] bg-white py-1 shadow-[0_4px_14px_rgba(0,0,0,0.12)]">
              {mirror.tags.map((item, index) => (
                <button
                  key={item.tag}
                  type="button"
                  onClick={() => {
                    setTagIdx(index)
                    setOpen(false)
                  }}
                  className={`block w-full break-all px-3 py-1.5 text-left text-[12px] leading-[18px] transition-colors hover:bg-[#ecf5ff] ${
                    index === tagIdx ? 'text-[#166eff]' : 'text-[#606266]'
                  }`}
                >
                  {item.tag}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 元信息 */}
      <div className="flex flex-col gap-1.5 pt-3 text-[12px] leading-[18px] text-[#606266]">
        <div className="flex items-baseline gap-1">
          <span className="shrink-0 text-[#909399]">镜像大小：</span>
          <span className="min-w-0 text-[#303133]">{tag.size}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="shrink-0 text-[#909399]">镜像类型：</span>
          {mirror.framework && <Chip tone="purple">{mirror.framework}</Chip>}
          {tagArch && <Chip tone="blue">{tagArch}</Chip>}
          {tagVendor && <Chip tone="orange">{tagVendor}</Chip>}
          {!hasMeta && <span className="text-[#909399]">-</span>}
          {showFeat && mirror.id === 'm-inference-vllm' && <NewTag code="F-MIRROR-META" compact />}
        </div>
        <p className="break-all text-[#303133]">
          <span className="text-[#909399]">镜像地址：</span>
          {tag.address}
        </p>
      </div>

      {/* 操作 */}
      <div className="mt-auto flex items-center gap-2.5 pt-4">
        {isPrivate ? (
          <>
            <CardButton tone="outline" onClick={() => onDetail(tag)}>
              详 情
            </CardButton>
            <CardButton tone="outline" onClick={onDelete}>
              删 除
            </CardButton>
          </>
        ) : (
          <>
            <CardButton tone="primary" onClick={() => onCreateInstance(tag)}>
              {CREATE_INSTANCE_LABEL[mirror.source]}
            </CardButton>
            <CardButton tone="outline" onClick={() => onDetail(tag)}>
              详 情
            </CardButton>
          </>
        )}
      </div>
    </article>
  )
}

/* ------------------------------- 推送命令弹窗 ------------------------------ */

function PushCommandDialog({ onClose, onCopied }: { onClose: () => void; onCopied: () => void }) {
  const HARBOR_HOST = 'harbor.10.102.78.254.nip.io'
  const LOGIN_CMD = `docker login ${HARBOR_HOST} -u robot$default+default-robot -p ******`
  const IMAGES_CMD = 'docker images'
  const TAG_CONTAINER_CMD = `docker tag <source_image_name>:<label_name> ${HARBOR_HOST}/default/<target_image_name>:<label_name>`
  const TAG_VM_CMD = `docker tag <source_image_name>:<label_name> ${HARBOR_HOST}/default/<target_image_name>:vm-<label_name>`
  const PUSH_CONTAINER_CMD = `docker push ${HARBOR_HOST}/default/<target_image_name>:<label_name>`
  const PUSH_VM_CMD = `docker push ${HARBOR_HOST}/default/<target_image_name>:vm-<label_name>`

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const stepTitle = 'text-[14px] font-semibold leading-[22px] text-[#303133]'
  const stepText = 'mt-2 text-[13px] leading-[22px] text-[#606266]'

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="关闭推送命令"
        onClick={onClose}
        className="absolute inset-0 bg-[rgba(0,0,0,0.45)]"
      />
      <div className="relative flex max-h-[85vh] w-[878px] max-w-[92vw] flex-col overflow-hidden rounded-[6px] bg-white shadow-[0_8px_32px_rgba(0,0,0,0.18)]">
        <header className="relative flex shrink-0 items-center justify-center border-b border-[#ebeef5] px-6 py-4">
          <h2 className="text-[17px] font-semibold leading-6 text-[#1f2329]">
            推送本地自有镜像到镜像仓库
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-5 top-1/2 -translate-y-1/2 text-[#909399] transition-colors hover:text-[#1f2329]"
          >
            <X size={16} />
          </button>
        </header>

        <div className="overflow-y-auto px-11 pb-12 pt-6 text-[13px] leading-[22px] text-[#606266]">
          <div className="space-y-5">
            <section>
              <h3 className={stepTitle}>1. 启动 Docker 环境</h3>
              <p className={stepText}>确保本地个人电脑已启动 Docker，并已正确配置 Docker 运行环境。</p>
            </section>

            <section>
              <h3 className={stepTitle}>2. 登录 Harbor 私有镜像仓库</h3>
              <p className={stepText}>打开终端，复制以下命令，执行登录操作:</p>
              <InlineCommand command={LOGIN_CMD} onCopied={onCopied} />
            </section>

            <section>
              <h3 className={stepTitle}>3. 查看本地镜像列表</h3>
              <p className={stepText}>执行以下命令，查看当前本地所有镜像文件:</p>
              <InlineCommand command={IMAGES_CMD} onCopied={onCopied} />
            </section>

            <section>
              <h3 className={stepTitle}>4. 给镜像打上指定标签</h3>
              <p className={stepText}>
                <WarningTriangleIcon />
                注意:命令已添加仓库组地址，请勿修改。如果是 KubeVirt
                虚拟机镜像，可在标签前加 vm-，普通容器镜像标签保持不变。
              </p>

              <div className="mt-2 space-y-3 pl-[30px]">
                <div>
                  <p className="text-[13px] leading-[22px] text-[#606266]">
                    – 容器镜像(Container Image):
                  </p>
                  <InlineCommand command={TAG_CONTAINER_CMD} onCopied={onCopied} />
                </div>
                <div>
                  <p className="text-[13px] leading-[22px] text-[#606266]">
                    – KubeVirt 虚拟机镜像(VM Image):
                  </p>
                  <InlineCommand command={TAG_VM_CMD} onCopied={onCopied} />
                </div>
              </div>
            </section>

            <section>
              <h3 className={stepTitle}>5. 推送镜像到算力加速平台 Harbor 仓库</h3>
              <div className="mt-2">
                <InlineCommand command={PUSH_CONTAINER_CMD} onCopied={onCopied} />
                <p className="mt-0.5 text-[13px] leading-[22px] text-[#606266]"># 容器镜像</p>
              </div>
              <div className="mt-1">
                <InlineCommand command={PUSH_VM_CMD} onCopied={onCopied} />
                <p className="mt-0.5 text-[13px] leading-[22px] text-[#606266]">
                  # KubeVirt 虚拟机镜像(VM Image)
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------- 页面 --------------------------------- */

/* -------------------------------- 删除确认 -------------------------------- */

function DeleteDialog({
  mirror,
  onClose,
  onConfirm,
}: {
  mirror: Mirror
  onClose: () => void
  onConfirm: () => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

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
        <div className="px-5 py-5 text-[13px] leading-6 text-[#606266]">
          确认删除镜像
          <span className="mx-1 font-medium text-[#1f2329]">{mirror.name}</span>
          吗？删除后使用该镜像创建的实例不受影响，但无法再次基于它创建实例。
        </div>
        <footer className="flex items-center justify-end gap-2 border-t border-[#f0f1f3] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 items-center rounded-[2px] border border-[#dcdfe6] bg-white px-4 text-[12px] text-[#606266] transition-colors hover:border-[#166eff] hover:text-[#166eff]"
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
  const navigate = useNavigate()
  const [tab, setTab] = useState<MirrorSource>('container')
  const [keyword, setKeyword] = useState('')
  const [applied, setApplied] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0])
  const [jump, setJump] = useState('')
  const [mirrors, setMirrors] = useState<Mirror[]>(MIRRORS)
  const [detailMirrorId, setDetailMirrorId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Mirror | null>(null)
  const [pushOpen, setPushOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [docCode, setDocCode] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
  }, [])

  const flash = (message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2200)
  }

  /** Tab + 关键字过滤（名称 / 当前 tag 均可匹配） */
  const filtered = useMemo(() => {
    const key = applied.trim().toLowerCase()
    return mirrors.filter((mirror) => {
      if (mirror.source !== tab) return false
      if (!key) return true
      return (
        mirror.name.toLowerCase().includes(key) ||
        mirror.tags.some((item) => item.tag.toLowerCase().includes(key))
      )
    })
  }, [mirrors, tab, applied])

  const detailMirror = useMemo(
    () => mirrors.find((item) => item.id === detailMirrorId) ?? null,
    [mirrors, detailMirrorId],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * pageSize, current * pageSize)

  const switchTab = (next: MirrorSource) => {
    setTab(next)
    setPage(1)
    setApplied('')
    setKeyword('')
    setJump('')
  }

  const commitJump = () => {
    const parsed = Number.parseInt(jump, 10)
    if (Number.isFinite(parsed)) setPage(Math.min(Math.max(parsed, 1), totalPages))
    setJump('')
  }

  return (
    <DocProvider showFeat={__showFeat} features={FEATURES} onOpenDoc={setDocCode}>
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-white [font-family:'PingFang_SC','Microsoft_YaHei',Arial,sans-serif]">
        <PlatformHeader />
        <div className="flex min-h-0 flex-1">
          <SideNav activeKey="镜像管理" />

          <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-white">
            {detailMirror ? (
              <MirrorDetail
                key={detailMirror.id}
                mirror={detailMirror}
                onBack={() => setDetailMirrorId(null)}
                onSaveDescription={(id, description) => {
                  setMirrors((prev) =>
                    prev.map((item) => (item.id === id ? { ...item, description } : item)),
                  )
                  flash('描述信息已保存')
                }}
                onDeleteTag={(id, tagName) => {
                  const target = mirrors.find((item) => item.id === id)
                  if (!target) return
                  if (target.tags.length <= 1) {
                    setMirrors((prev) => prev.filter((item) => item.id !== id))
                    setDetailMirrorId(null)
                    flash(`已删除镜像 ${target.name}`)
                    return
                  }
                  setMirrors((prev) =>
                    prev.map((item) =>
                      item.id === id
                        ? { ...item, tags: item.tags.filter((t) => t.tag !== tagName) }
                        : item,
                    ),
                  )
                  flash(`已删除版本 ${tagName}`)
                }}
                showFeat={__showFeat}
              />
            ) : (
              <>
            {/* 标题 */}
            <div className="flex shrink-0 items-center gap-2 px-5 pb-2.5 pt-3">
              <h1 className="text-[16px] font-medium leading-6 text-[#1f2329]">镜像管理</h1>
              {__showFeat && <NewTag code="F-NAV" compact />}
            </div>

            {/* 白底面板：Tab 整行 + 工具栏 + 卡片 + 分页 */}
            <section className="mx-5 mb-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[2px] border border-[#e5e6eb] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
              {/* Tab 栏（独立整行，浅灰底） */}
              <div className="flex h-[38px] shrink-0 items-stretch gap-1 border-b border-[#ebeef5] bg-[#f5f6fa] pr-5">
                {TABS.map((item) => {
                  const activeItem = item.key === tab
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => switchTab(item.key)}
                      className={
                        activeItem
                          ? 'flex h-full items-center bg-[#166eff] px-5 text-[13px] leading-none text-white'
                          : 'flex h-full items-center px-5 text-[13px] leading-none text-[#606266] transition-colors hover:text-[#166eff]'
                      }
                    >
                      {item.label}
                    </button>
                  )
                })}
                {__showFeat && (
                  <span className="ml-1 flex items-center">
                    <NewTag code="F-TAB" compact />
                  </span>
                )}
              </div>

              {/* 工具栏 */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 pb-2 pt-4">
                {/* 左：私有镜像才展示仓库凭证 */}
                <div className="flex min-w-0 flex-wrap items-center gap-4 text-[12px] leading-5 text-[#606266]">
                  {tab === 'private' && (
                    <>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 text-[#909399]">镜像仓库账号：</span>
                        <span className="truncate text-[#303133]" title={PRIVATE_REPO_ACCOUNT}>
                          {PRIVATE_REPO_ACCOUNT}
                        </span>
                        <CopyButton
                          text={PRIVATE_REPO_ACCOUNT}
                          onCopied={() => flash('镜像仓库账号已复制')}
                        />
                      </span>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 text-[#909399]">镜像仓库密钥：</span>
                        <span className="text-[#303133]">{PRIVATE_REPO_SECRET}</span>
                        <CopyButton
                          text={PRIVATE_REPO_SECRET}
                          onCopied={() => flash('镜像仓库密钥已复制')}
                        />
                      </span>
                    </>
                  )}
                </div>

                {/* 右：推送命令 + 检索 + 刷新 */}
                <div className="ml-auto flex shrink-0 items-center gap-3">
                  {tab === 'private' && (
                    <button
                      type="button"
                      onClick={() => setPushOpen(true)}
                      className="text-[13px] leading-none text-[#166eff] transition-colors hover:text-[#0d5ce0] hover:underline"
                    >
                      推送命令
                    </button>
                  )}
                  <SearchBar
                    value={keyword}
                    onChange={setKeyword}
                    onSearch={() => {
                      setApplied(keyword)
                      setPage(1)
                    }}
                    placeholder="请输入镜像名称"
                    inputWidth={200}
                    showClear
                    onClear={() => {
                      setKeyword('')
                      setApplied('')
                      setPage(1)
                    }}
                    onRefresh={() => flash('已刷新镜像列表')}
                  />
                </div>
              </div>

              {/* 卡片网格 */}
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
                {pageRows.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {pageRows.map((mirror) => (
                      <MirrorCard
                        key={mirror.id}
                        mirror={mirror}
                        showFeat={__showFeat}
                        onDetail={() => setDetailMirrorId(mirror.id)}
                        onCreateInstance={(tag) => {
                          // 推理镜像：直接跳转到「创建推理实例」并带上镜像预填参数
                          if (mirror.source === 'inference') {
                            const params = new URLSearchParams({
                              view: 'create',
                              mirrorId: mirror.id,
                              tag: tag.tag,
                            })
                            navigate(`/算力加速平台/推理实例/推理实例?${params.toString()}`)
                            return
                          }
                          const label = INSTANCE_NOUN[mirror.source]
                          flash(`正在基于 ${tag.tag} 创建${label}`)
                        }}
                        onDelete={() => setDeleteTarget(mirror)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-[12px] text-[#909399]">
                    <p>{applied ? `没有匹配「${applied}」的镜像` : '该分类下暂无镜像'}</p>
                    {applied && (
                      <button
                        type="button"
                        onClick={() => {
                          setApplied('')
                          setKeyword('')
                        }}
                        className="mt-2 text-[12px] text-[#166eff] hover:underline"
                      >
                        清空搜索条件
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 分页 */}
              <div className="flex h-12 shrink-0 items-center justify-end gap-4 border-t border-[#f0f1f3] px-5">
                {__showFeat && <NewTag code="F-PAGINATION" compact />}
                <TablePagination
                  total={filtered.length}
                  page={current}
                  pageSize={pageSize}
                  pageSizeOptions={PAGE_SIZE_OPTIONS}
                  pageSizeWidth={96}
                  renderPageSize={(size) => `${size}条/页`}
                  onChange={({ page: nextPage, pageSize: nextSize }) => {
                    setPageSize(nextSize)
                    setPage(nextPage)
                  }}
                />
                <div className="flex shrink-0 items-center gap-1.5 text-[13px] leading-none text-[#656565]">
                  <span>前往</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={jump}
                    onChange={(event) => setJump(event.target.value.replace(/[^\d]/g, ''))}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') commitJump()
                    }}
                    onBlur={commitJump}
                    aria-label="跳转到指定页码"
                    placeholder={String(current)}
                    className="h-[35px] w-12 rounded-[2px] border border-[#dcdfe6] bg-white text-center text-[13px] leading-none text-[#606266] outline-none transition-colors placeholder:text-[#606266] focus:border-[#166eff]"
                  />
                  <span>页</span>
                </div>
              </div>
            </section>
              </>
            )}
          </main>
        </div>

        {pushOpen && (
          <PushCommandDialog onClose={() => setPushOpen(false)} onCopied={() => flash('已复制到剪贴板')} />
        )}

        {deleteTarget && (
          <DeleteDialog
            mirror={deleteTarget}
            onClose={() => setDeleteTarget(null)}
            onConfirm={() => {
              const name = deleteTarget.name
              const remain = filtered.length - 1
              const nextTotalPages = Math.max(1, Math.ceil(remain / pageSize))
              setMirrors((prev) => prev.filter((item) => item.id !== deleteTarget.id))
              setDeleteTarget(null)
              setPage(Math.min(current, nextTotalPages))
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
