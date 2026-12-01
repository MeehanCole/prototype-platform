/**
 * 智能任务 - 独立需求页的共享外壳适配
 *
 * 与智能知识库使用同一套平台外壳素材：66px 顶栏 + 256px 侧栏 + 九宫格产品导航。
 * 导航仍在「智能中心」中聚合展示；本页只拥有自己的内容区。
 */
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { PlatformHeader, SideNav, type ShellNavRow } from '@/lib/platform-shell'
import { ProductNav, CALSPEED_PRODUCT_NAV } from '@/lib/product-nav'

export type TaskSubPage = 'records' | 'config' | 'model' | 'tool' | 'skill' | 'param'

export const TASK_NAV_PAGES: { key: string; label: string; icon: string; path: string }[] = [
  { key: 'kb', label: '智能知识库', icon: 'library', path: '/智能应用/智能知识库/智能知识库' },
  { key: 'task-records', label: '执行记录', icon: 'task', path: '/智能应用/智能任务/智能任务' },
  { key: 'task-config', label: '任务计划', icon: 'switchbox', path: '/智能应用/智能任务/智能任务' },
  { key: 'model', label: '模型管理', icon: 'infer', path: '' },
  { key: 'tool', label: '工具管理', icon: 'consolehex', path: '' },
  { key: 'skill', label: '技能管理', icon: 'gem', path: '' },
  { key: 'param', label: '参数配置', icon: 'switchbox', path: '' },
]

/** key 与页内子页一一对应, 供侧栏与产品导航复用 */
const SUBPAGE_OF: Record<string, TaskSubPage> = {
  'task-records': 'records',
  'task-config': 'config',
  model: 'model',
  tool: 'tool',
  skill: 'skill',
  param: 'param',
}

export function PlatformShell({
  children,
  activePage = 'records',
  onPageChange,
}: {
  children: ReactNode
  activePage?: TaskSubPage
  onPageChange?: (page: TaskSubPage) => void
}) {
  const [navOpen, setNavOpen] = useState(false)
  const navigate = useNavigate()

  const goTo = (key: string) => {
    const page = SUBPAGE_OF[key]
    if (page) {
      setNavOpen(false)
      onPageChange?.(page)
      return
    }
    const target = TASK_NAV_PAGES.find((item) => item.key === key)
    if (target?.path) navigate(target.path)
  }

  const handleProductNavItem = (item: { label: string }) => {
    setNavOpen(false)
    if (item.label === '智能任务') {
      onPageChange?.('records')
      return
    }
    if (item.label === '任务计划') {
      onPageChange?.('config')
      return
    }
    const target = TASK_NAV_PAGES.find((page) => page.label === item.label)
    if (target) navigate(target.path)
  }

  const items = (keys: string[], level: 2 | 3): ShellNavRow[] => keys.map((key) => {
    const page = TASK_NAV_PAGES.find((p) => p.key === key)!
    return {
      kind: 'item',
      label: page.label,
      icon: page.icon,
      lvl: level,
      active: SUBPAGE_OF[key] === activePage,
      onClick: () => goTo(key),
    }
  })

  const rows: ShellNavRow[] = [
    { kind: 'section', label: '智能应用' },
    ...items(['kb'], 2),
    { kind: 'group', label: '智能任务', icon: 'task', lvl: 2, chevron: 'down', onClick: () => goTo('task-records') },
    ...items(['task-records', 'task-config'], 3),
    { kind: 'section', label: '系统设置' },
    ...items(['model', 'tool', 'skill', 'param'], 2),
  ]

  return (
    <div className="h-[calc(100vh-68px)] flex flex-col overflow-hidden">
      <PlatformHeader
        productName="智能应用"
        consoleLabel="管理工作台"
        userName="张虎测试"
        accountName="admin"
        onNavClick={() => setNavOpen((v) => !v)}
      />
      <div className="flex flex-1 overflow-hidden relative">
        <SideNav rows={rows} menuTitle="智能中心" />
        <div className="flex-1 flex flex-col overflow-hidden bg-[#F5F7FA] relative">{children}</div>
        {navOpen && (
          <ProductNav columns={CALSPEED_PRODUCT_NAV} onClose={() => setNavOpen(false)} onItemClick={handleProductNavItem} />
        )}
      </div>
    </div>
  )
}
