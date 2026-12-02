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
    title: '任务计划统一列表与分层场景',
    desc: [
      '任务计划以单一白底列表承载定时任务与告警诊断两类配置，新建弹窗采用左右对称 key-value 布局。',
      '定时任务场景映射自技能管理，管理员可见平台运维 4 项 + 项目业务 4 项，普通用户仅可见项目业务 4 项。',
      '告警诊断 V1 仅平台管理员可配置，只筛选 Webhook 告警，不配置告警规则与指标阈值。',
    ],
    from: '**FR-TASK-3',
  },
  'FR-TASK-4': {
    type: 'B',
    title: '系统设置页内子页与参数配置',
    desc: [
      '模型管理、工具管理、技能管理、参数配置在智能任务页内平滑切换，不再跳出到知识库。',
      '参数配置四段统一为指标卡片 + 行内编辑即存，并与知识库共用持久化配置双向同步。',
    ],
    from: '## 2.',
    to: '## 3.',
  },
  'FR-TASK-5': {
    type: 'M',
    title: '单通道 Webhook 权限边界收口',
    desc: [
      '平台底层为单套 Alertmanager Webhook，无法区分平台与个人告警，V1 将告警诊断整体收口为平台管理员能力。',
      '普通用户视角隐藏系统设置，执行记录与任务计划均仅包含项目业务定时任务。',
    ],
    from: '| v0.4',
    to: '## 1.',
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
