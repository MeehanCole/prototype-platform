/** 智能任务 · 功能点批注配置 */
import prdRaw from './prd.md?raw'
import { pick, type FeatureDoc } from '@/lib/feature-tags/core'

export { DocPanel, DocProvider, NewTag } from '@/lib/feature-tags/core'

const LABELS: Record<string, { type: 'A' | 'B' | 'M' | 'R'; title: string; desc: string[]; from: string; to?: string }> = {
  'FR-TASK-1': {
    type: 'B',
    title: '新增智能任务独立需求',
    desc: [
      '智能任务从智能知识库层级拆出，成为「智能应用」下的独立原型页。',
      '原型导航仍与智能知识库聚合在同一套顶部 header 与左侧导航中。',
    ],
    from: '| v0.1',
    to: '## 1.',
  },
  'FR-TASK-2': {
    type: 'B',
    title: '落地任务列表与三段式详情',
    desc: [
      '任务列表采用类型分段切换、状态 Tab、关键词搜索与统一四态胶囊。',
      '任务详情采用任务头、65%/35% 首屏双栏和核心产出/执行链路/审计记录三段式骨架。',
      '内置告警任务审批单、定时任务统计卡、分屏 AI 副驾驶与原始证据区。',
    ],
    from: '## 4.',
    to: '## 5.',
  },
  'FR-TASK-3': {
    type: 'B',
    title: '任务计划统一列表',
    desc: [
      '任务计划以单一白底列表承载定时任务与告警诊断两类配置，不再使用页内 Tab。',
      '新建弹窗先选任务类型（定时任务 / 告警诊断），编辑时类型不可变。',
      '告警诊断只配置 Webhook 触发范围，不配置告警规则与指标阈值。',
    ],
    from: '**FR-TASK-3',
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
