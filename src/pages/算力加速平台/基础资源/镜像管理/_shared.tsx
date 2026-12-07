/**
 * 「镜像管理」页面的产品外壳（薄适配层）
 *
 * 外壳本体复用 src/lib/platform-shell，本文件只负责：
 *   1. 给共享预设里已存在但缺省路径的「镜像管理」条目补上路由与选中态；
 *   2. 把 react-router 的 navigate 注入给 SideNav。
 *
 * 不修改共享预设 CALSPEED_SHELL，避免其它页面菜单被连带改动。
 */
import { useNavigate } from 'react-router-dom'
import {
  PlatformHeader as ShellHeader,
  SideNav as ShellSideNav,
} from '@/lib/platform-shell'
import { CALSPEED_SHELL } from '@/lib/platform-shell/presets/calspeed'
import type { ShellNavRow } from '@/lib/platform-shell'

export const MIRROR_PATH = '/算力加速平台/基础资源/镜像管理'

/** 给「基础资源 → 镜像管理」补上跳转与选中态 */
function buildRows(activeKey?: string): ShellNavRow[] {
  return CALSPEED_SHELL.rows(activeKey).map((row) =>
    row.kind === 'item' && row.label === '镜像管理'
      ? { ...row, path: MIRROR_PATH, active: activeKey === '镜像管理' }
      : row,
  )
}

export function PlatformHeader() {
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

export function SideNav({ activeKey = '镜像管理' }: { activeKey?: string }) {
  const navigate = useNavigate()
  const shell = CALSPEED_SHELL
  return (
    <ShellSideNav
      rows={buildRows(activeKey)}
      tenant={shell.tenant}
      menuTitle={shell.menuTitle}
      onNavigate={navigate}
    />
  )
}
