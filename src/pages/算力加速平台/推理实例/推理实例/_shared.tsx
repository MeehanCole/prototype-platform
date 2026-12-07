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
        'shrink-0 rounded-[2px] px-1.5 py-px text-[11px] leading-4 text-white',
        status === 'running' ? 'bg-[#52c41a]' : 'bg-[#2e2e2e]',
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

/** 蓝色主色常量，供页面复用 */
export const PRIMARY = BLUE
