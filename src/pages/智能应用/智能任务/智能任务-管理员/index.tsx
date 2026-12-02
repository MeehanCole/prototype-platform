/**
 * 智能任务(独立需求页)
 *
 * 原型按平台统一外壳组织:
 * - 左侧［智能任务］展开为［执行记录 / 任务计划］两个子菜单;
 * - 执行记录:统一任务运行台账 + 三段式任务详情;
 * - 任务计划:统一列表管理［定时任务 / 告警诊断］两类触发配置。
 * - 不承载真实后端写操作,审批与状态流转为原型演示。
 */
import { useState } from 'react'
import { PlatformShell, type TaskSubPage, type TaskUserRole } from './_shared'
import { TaskListPage } from './TaskList'
import { TaskDetailPage } from './TaskDetail'
import { AgentChatDrawer } from './AgentChatDrawer'
import { AgentChatFab } from './AgentChatFab'
import { TaskConfigPage } from './TaskConfig'
import { TaskParamConfigPage } from './TaskParamConfig'
import { ModelManagementPage } from './ModelManagement'
import { ToolManagementPage } from './ToolManagement'
import { SkillManagementPage } from './SkillManagement'
import { TASKS, type TaskRecord } from './data'
import { TASK_CONFIGS, type TaskConfigItem } from './plans'
import { DocPanel, DocProvider, FEATURES } from './feature-tags'

/** 构造一次重新运行产生的执行记录, 新 ID 与执行中状态, 沿用原任务配置 */
function buildRerunTask(task: TaskRecord): TaskRecord {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  return {
    ...task,
    id: `TASK-${date.replace(/-/g, '')}-${pad(now.getHours())}${pad(now.getMinutes())}`,
    status: 'running',
    triggerTime: `${date} ${clock}`,
    duration: '-',
    summaryTag: '[执行中]',
    detail: {
      ...task.detail,
      actionCard: undefined,
      report: undefined,
      traces: [],
      audits: [{ time: clock, actor: 'admin', action: '重新运行', detail: `基于原任务 ${task.id} 重新发起${task.type === 'alert' ? '诊断' : '分析'}` }],
    },
  }
}

export function IntelligentTaskApp({
  __showFeat = false,
  role = 'admin',
}: {
  __showFeat?: boolean
  role?: TaskUserRole
}) {
  const [docCode, setDocCode] = useState<string | null>(null)
  const [subPage, setSubPage] = useState<TaskSubPage>('records')
  const [selected, setSelected] = useState<TaskRecord | null>(null)
  const [tasks, setTasks] = useState<TaskRecord[]>(TASKS)
  const [configs, setConfigs] = useState<TaskConfigItem[]>(TASK_CONFIGS)
  const [sessionTask, setSessionTask] = useState<TaskRecord | null>(null)

  /** 普通用户仅可见项目业务类定时任务执行记录, 平台运维定时任务与告警诊断仅管理员可见 */
  const visibleTasks =
    role === 'admin'
      ? tasks
      : tasks.filter((item) => item.type === 'scheduled' && item.scope !== 'platform')
  const safeSubPage: TaskSubPage =
    role !== 'admin' && (subPage === 'model' || subPage === 'tool' || subPage === 'skill' || subPage === 'param')
      ? 'records'
      : subPage

  const addRun = (task: TaskRecord) => {
    setTasks((prev) => [task, ...prev])
    setSelected(null)
    setSubPage('records')
  }

  /** 从任务计划的「最近执行」跳到执行记录详情 */
  const openRun = (taskId: string) => {
    const target = visibleTasks.find((item) => item.id === taskId)
    setSubPage('records')
    setSelected(target ?? null)
  }

  /** 重新运行: 生成一条新的执行中记录并插到列表最前 */
  const rerun = (task: TaskRecord) => {
    setTasks((prev) => [buildRerunTask(task), ...prev])
  }

  return (
    <DocProvider
      showFeat={__showFeat}
      features={FEATURES}
      accent="hsl(243 75% 59%)"
      onOpenDoc={setDocCode}
    >
      <PlatformShell activePage={safeSubPage} role={role} onPageChange={(page) => { setSubPage(page); setSelected(null) }}>
        {safeSubPage === 'records' ? (
          selected ? (
            <TaskDetailPage
              task={selected}
              onBack={() => setSelected(null)}
              onRerun={(task) => {
                const next = buildRerunTask(task)
                setTasks((prev) => [next, ...prev])
                setSelected(next)
              }}
              onOpenSession={setSessionTask}
              onDelete={(task) => {
                setTasks((prev) => prev.filter((item) => item.id !== task.id))
                setSelected(null)
              }}
            />
          ) : (
            <TaskListPage
              role={role}
              tasks={visibleTasks}
              onOpen={setSelected}
              onRerun={rerun}
              onOpenSession={setSessionTask}
              onDelete={(task) => setTasks((prev) => prev.filter((item) => item.id !== task.id))}
            />
          )
        ) : safeSubPage === 'param' ? (
          <TaskParamConfigPage />
        ) : safeSubPage === 'model' ? (
          <ModelManagementPage />
        ) : safeSubPage === 'tool' ? (
          <ToolManagementPage />
        ) : safeSubPage === 'skill' ? (
          <SkillManagementPage />
        ) : (
          <TaskConfigPage
            role={role}
            configs={configs}
            onChangeConfigs={setConfigs}
            onRunCreated={addRun}
            onOpenRun={openRun}
          />
        )}
      </PlatformShell>
      {sessionTask && (
        <AgentChatDrawer
          task={tasks.find((item) => item.id === sessionTask.id) ?? sessionTask}
          onClose={() => setSessionTask(null)}
          onUpdate={(next) => {
            setTasks((prev) => prev.map((item) => item.id === next.id ? next : item))
            setSelected((prev) => (prev && prev.id === next.id ? next : prev))
          }}
        />
      )}
      <AgentChatFab />
      <DocPanel code={docCode} onClose={() => setDocCode(null)} />
    </DocProvider>
  )
}

export default IntelligentTaskApp

export const SMART_TASK_MOCK_COUNT = TASKS.length