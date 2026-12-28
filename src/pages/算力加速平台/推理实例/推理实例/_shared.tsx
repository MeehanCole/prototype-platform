/**
 * 推理实例 · 产品外壳（薄适配层）
 *
 * 外壳本体来自通用素材 src/lib/platform-shell（顶栏 + 左侧三级导航 + 图标集），
 * 本文件只负责：
 *   1. 套用「算力加速平台」预设（CALSPEED_SHELL）；
 *   2. 把 react-router 的 navigate 注入给 SideNav；
 *   3. 导出本页需要的少量视觉常量与状态徽标。
 *
 * 与旧页面（弹性扩缩容/推理服务）的区别：不再自绘导航，统一走素材外壳，
 * 保证「推理实例」在左侧导航里的层级与素材一致（模型服务 → 推理服务 → 推理实例）。
 */
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { PlatformHeader as ShellHeader, SideNav as ShellSideNav } from '@/lib/platform-shell'
import { CALSPEED_SHELL } from '@/lib/platform-shell/presets/calspeed'
import { cn } from '@/lib/utils'

const BLUE = '#1668ff'

/** 顶栏 */
export function TopBar() {
  const shell = CALSPEED_SHELL
  return (
    <ShellHeader
      productName={shell.productName}
      consoleLabel={shell.consoleLabel}
      userName={shell.userName}
      accountName={shell.accountName}
    />
  )
}

/** 左侧导航（当前页固定高亮「推理实例」） */
export function SideNav() {
  const navigate = useNavigate()
  const shell = CALSPEED_SHELL
  return (
    <ShellSideNav
      rows={shell.rows('推理实例')}
      tenant={shell.tenant}
      menuTitle={shell.menuTitle}
      onNavigate={navigate}
    />
  )
}

/** 蓝色实心 info 小圆点 */
export function InfoDot() {
  return (
    <span className="w-3 h-3 rounded-full bg-[#1668ff] text-white text-[8px] font-bold leading-none flex items-center justify-center shrink-0">
      i
    </span>
  )
}

/** 状态徽标 */
export function StatusBadge({ status }: { status: 'off' | 'running' }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-[4px] px-2 py-0.5 text-[11px] leading-4 text-white',
        status === 'running' ? 'bg-[#52c41a]' : 'bg-[#2b2e33]',
      )}
    >
      {status === 'running' ? '运行中' : '已关机'}
    </span>
  )
}

/** 页面根容器 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative h-full w-full flex flex-col overflow-hidden bg-white text-[#1f2329]">
      <TopBar />
      <div className="flex-1 flex min-h-0">
        <SideNav />
        <main className="flex-1 min-w-0 flex flex-col">{children}</main>
      </div>
    </div>
  )
}

/** OpenAI 官方品牌图标（24×24） */
export function OpenAiIcon({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn('shrink-0', className)}
      aria-hidden
    >
      <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
    </svg>
  )
}

/** Anthropic 官方品牌图标（24×24） */
export function AnthropicIcon({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn('shrink-0', className)}
      aria-hidden
    >
      <path d="M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z" />
    </svg>
  )
}

/** 指标模式统一展示：删除线 + 「暂不实现」标注 */
export function MetricModeLabel({
  className,
  hideNote,
}: {
  className?: string
  hideNote?: boolean
}) {
  return (
    <span
      className={cn('inline-flex min-w-0 items-center gap-1', className)}
      title="指标模式（暂不实现）"
    >
      <span className="shrink-0 text-[#8f959e] line-through">指标模式</span>
      {!hideNote && (
        <span className="shrink-0 whitespace-nowrap rounded-[3px] border border-[#e5e6eb] bg-[#f7f8fa] px-1.5 py-0.5 text-[10px] leading-none text-[#8f959e]">
          暂不实现
        </span>
      )}
    </span>
  )
}

/** 本期不实现标注：删除线 + 灰色徽标（与「指标模式」同一套约定） */
export function DeferredLabel({
  label,
  note = '暂不实现',
  inverted = false,
  hideNote,
  className,
}: {
  label: string
  note?: string
  /** 白字底色（如选中态 Tab、蓝色按钮）上使用 */
  inverted?: boolean
  hideNote?: boolean
  className?: string
}) {
  return (
    <span
      className={cn('inline-flex min-w-0 items-center gap-1.5', className)}
      title={`${label}（${note}）`}
    >
      <span className={cn('min-w-0 truncate line-through', inverted ? 'text-white/85' : 'text-[#8f959e]')}>
        {label}
      </span>
      {!hideNote && (
        <span
          className={cn(
            'shrink-0 whitespace-nowrap rounded-[3px] border px-1.5 py-0.5 text-[10px] leading-none',
            inverted
              ? 'border-white/35 bg-white/15 text-white'
              : 'border-[#e5e6eb] bg-[#f7f8fa] text-[#8f959e]',
          )}
        >
          {note}
        </span>
      )}
    </span>
  )
}

/** 蓝色主色常量，供页面复用 */
export const PRIMARY = BLUE
