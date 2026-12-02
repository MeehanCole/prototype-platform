/**
 * 智能任务 - 普通用户视角入口
 *
 * 与「智能任务-管理员」同属智能任务需求, 共用同一份业务实现, 仅传入 role="user":
 * - 隐藏左侧与九宫格中的「系统设置」分组;
 * - 「任务计划」仅管理定时任务, 平台级告警诊断计划由管理员统一维护;
 * - 「执行记录」仅展示定时任务执行记录, 不包含告警诊断.
 */
import { IntelligentTaskApp } from '../智能任务-管理员'

export default function IntelligentTaskUserApp({ __showFeat = false }: { __showFeat?: boolean }) {
  return <IntelligentTaskApp role="user" __showFeat={__showFeat} />
}
