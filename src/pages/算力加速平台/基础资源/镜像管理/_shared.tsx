/**
 * 「镜像管理」页面的产品外壳（薄适配层）
 *
 * 外壳本体复用 src/lib/platform-shell；本文件只负责把 react-router 的 navigate
 * 注入给 SideNav。「镜像管理」的路由与选中态已收敛到共享预设
 * src/lib/platform-shell/presets/calspeed.tsx，这里不再做局部补齐。
 */
import { useNavigate } from 'react-router-dom'
import {
  PlatformHeader as ShellHeader,
  SideNav as ShellSideNav,
} from '@/lib/platform-shell'
import { CALSPEED_SHELL } from '@/lib/platform-shell/presets/calspeed'

export const MIRROR_PATH = '/算力加速平台/基础资源/镜像管理'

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
      rows={shell.rows(activeKey)}
      tenant={shell.tenant}
      menuTitle={shell.menuTitle}
      onNavigate={navigate}
    />
  )
}
