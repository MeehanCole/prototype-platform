/** 智能任务 · 功能点批注配置 */
import prdRaw from './prd.md?raw'
import { pick, type FeatureDoc } from '@/lib/feature-tags/core'

export { DocPanel, DocProvider, NewTag } from '@/lib/feature-tags/core'

const LABELS: Record<string, { type: 'A' | 'B' | 'M' | 'R'; title: string; desc: string[]; from: string; to?: string }> = {
  'FR-TASK-1': {
    type: 'B',
    title: '智能任务入口与角色权限边界',
    desc: [
      '在「智能中心 → 智能应用」下新增「智能任务」菜单，展开「执行记录 / 任务计划」两个子页。',
      '定时任务面向全员开放；告警诊断（配置与执行记录）因单通道 Alertmanager Webhook 约束收口为平台管理员能力。',
    ],
    from: '| v0.1',
    to: '## 1.',
  },
  'FR-TASK-2': {
    type: 'B',
    title: '执行记录台账与三段式详情',
    desc: [
      '统一展示告警诊断与定时任务的运行实例，状态收敛为执行中/待确认/已完成/失败 4 态。',
      '支持重新运行、打开会话与软删除；详情采用四等分元信息区、首屏双栏与核心产出/执行链路/审计记录三段式骨架，内置白名单审批闭环。',
    ],
    from: '**FR-TASK-2',
    to: '**FR-TASK-3',
  },
  'FR-TASK-3': {
    type: 'B',
    title: '任务计划管理与分层场景目录',
    desc: [
      '单一白底列表承载定时任务与告警诊断两类触发计划，新建/编辑弹窗采用左右对称 key-value 布局。',
      '定时任务场景映射自只读技能：管理员按平台运维 4 项 + 项目业务 4 项分组展示，普通用户仅见项目业务 4 项。',
      '告警诊断仅平台管理员可维护，只筛选 Webhook 告警，多条规则遵循首条命中即止。',
    ],
    from: '**FR-TASK-3',
  },
  'FR-TASK-7': {
    type: 'B',
    title: '参数配置新增「智能任务策略」',
    desc: [
      '在「系统设置 → 参数配置」中新增平台级防风暴分区「智能任务策略」，采用指标卡片 + 行内编辑即存形态。',
      '支持配置告警诊断最大并发数（默认 5）、定时任务最大并发数（默认 2，分池隔离）与告警恢复联动开关。',
    ],
    from: '## 2.',
    to: '## 3.',
  },
}

export const FEATURES: Record<string, FeatureDoc> = Object.fromEntries(
  Object.entries(LABELS).map(([code, v]) => [
    code,
    {
      type: v.type === 'A' || v.type === 'B' ? '新增' : '变更',
      title: v.title,
      changes: v.desc,
      doc: pick(prdRaw, v.from, v.to),
    } satisfies FeatureDoc,
  ]),
)
