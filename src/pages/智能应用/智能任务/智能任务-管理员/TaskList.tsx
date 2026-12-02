/** 执行记录页：统一任务运行台账（告警任务 + 定时任务），仅看结果、进详情、审批处置与审计 */
import { useMemo, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import { SearchBar } from '@/lib/search-bar'
import { TablePagination } from '@/lib/table-pagination'
import { type TaskRecord, type TaskType } from './data'
import type { TaskUserRole } from './_shared'
import { NewTag } from './feature-tags'
import { StatusBadge } from './StatusBadge'

const TYPE_META: Record<TaskType, { label: string }> = {
  alert: { label: '告警任务' },
  scheduled: { label: '定时任务' },
}

/** 表头疑问图标：悬停浮出说明气泡 */
function HeaderHint({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex items-center">
      <CircleHelp size={12} className="cursor-help text-[#a7acb3] hover:text-[#606266]" aria-label={text} />
      <span
        role="tooltip"
        className="pointer-events-none absolute left-[-8px] top-[20px] z-30 hidden w-[300px] whitespace-normal rounded-[4px] bg-[#1d2129] px-[10px] py-[6px] text-left text-[14px] font-normal leading-[18px] text-white shadow-[0_4px_12px_rgba(0,0,0,0.18)] group-hover:block"
      >
        {text}
      </span>
    </span>
  )
}
export function TaskListPage({
  role = 'admin',
  tasks,
  onOpen,
  onDelete,
  onRerun,
  onOpenSession,
}: {
  role?: TaskUserRole
  tasks: TaskRecord[]
  onOpen: (task: TaskRecord) => void
  onDelete: (task: TaskRecord) => void
  onRerun: (task: TaskRecord) => void
  onOpenSession: (task: TaskRecord) => void
}) {
  const isAdmin = role === 'admin'
  const [keyword, setKeyword] = useState('')
  const [searchField, setSearchField] = useState('nameId')
  const [typeValue, setTypeValue] = useState<'alert' | 'scheduled'>('alert')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [deleteTarget, setDeleteTarget] = useState<TaskRecord | null>(null)

  const searchFields = isAdmin
    ? [
        { label: '任务名&ID', value: 'nameId' },
        { label: '任务类型', value: 'type' },
      ]
    : [{ label: '任务名&ID', value: 'nameId' }]

  const resetFilters = () => {
    setKeyword('')
    setSearchField('nameId')
    setTypeValue('alert')
    setPage(1)
  }

  const handleFieldChange = (value: string) => {
    setSearchField(value)
    setKeyword('')
    setPage(1)
    if (value === 'type') setTypeValue('alert')
  }

  const filtered = useMemo(() => {
    if (isAdmin && searchField === 'type') {
      return tasks.filter((t) => t.type === typeValue)
    }
    const q = keyword.trim().toLowerCase()
    if (!q) return tasks
    return tasks.filter((t) => `${t.title} ${t.id} ${t.source}`.toLowerCase().includes(q))
  }, [isAdmin, keyword, searchField, typeValue, tasks])

  const isActive = (task: TaskRecord) => task.status === 'running' || task.status === 'pending'

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-[#F5F7FA]">
      <div className="flex flex-1 min-h-0 flex-col bg-white">
        <div className="shrink-0 pl-[18px] pr-[24px] pt-4 pb-3">
          <div className="flex items-center gap-[8px]">
            <h1 className="text-[20px] font-bold leading-[30px] text-[#000]">执行记录</h1>
            <NewTag code="FR-TASK-2" compact />
          </div>
          <p className="text-[15px] text-[#6c6c6c]">
            {isAdmin
              ? '统一查看智能任务的执行结果：告警诊断任务由告警中心 Webhook 触发，定时任务按配置周期运行；配置请到左侧「任务计划」。'
              : '查看本人定时任务的执行结果与分析报告；配置计划请到左侧「任务计划」。'}
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col px-[18px] pb-[12px] pt-[16px]">
          {/* 卡片内工具栏：过滤条位于表格正上方 */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[4px] border border-[#e6e8eb]">
            <div className="flex shrink-0 items-center justify-end gap-[10px] border-b border-[#f0f0f0] px-[16px] py-[12px]">
                <SearchBar
                value={keyword}
                onChange={(value) => { setKeyword(value); setPage(1) }}
                onSearch={() => {}}
                fields={searchFields}
                fieldValue={searchField}
                onFieldChange={handleFieldChange}
                placeholder={searchField === 'nameId' ? '请输入任务名称或 ID' : '请选择任务类型'}
                inputWidth={220}
                fieldWidth={120}
                showRefresh
                refreshTitle="重置筛选"
                onRefresh={resetFilters}
                showClear={searchField === 'nameId'}
                onClear={() => setKeyword('')}
                control={searchField === 'type' ? (
                  <select
                    value={typeValue}
                    onChange={(e) => { setTypeValue(e.target.value as 'alert' | 'scheduled'); setPage(1) }}
                    className="h-full w-full cursor-pointer bg-transparent px-3 text-[16px] text-[#1f2329] outline-none"
                  >
                    <option value="alert">告警任务</option>
                    <option value="scheduled">定时任务</option>
                  </select>
                ) : undefined}
                />
            </div>

            {/* 表头与数据放在同一张表内，横向滚动时一起移动 */}
            <div className="min-h-0 flex-1 overflow-auto px-[16px] pt-4 pb-1">
              <table className="w-full min-w-[898px] table-fixed border-collapse text-left">
                <colgroup>
                  <col className="w-[152px]" />
                  <col className="w-[92px]" />
                  <col className="w-[120px]" />
                  <col className="w-[82px]" />
                  <col className="w-[172px]" />
                  <col className="w-[120px]" />
                  <col className="w-[160px]" />
                </colgroup>
                <thead className="sticky top-0 z-10">
                  <tr className="h-[34px] bg-[#f3f5f7] text-[14px] font-normal text-[#606266]">
                    <th className="whitespace-nowrap px-[12px]">任务名称 &amp; ID</th>
                    <th className="whitespace-nowrap px-[12px]">任务类型</th>
                    <th className="whitespace-nowrap px-[12px]">
                      <span className="inline-flex items-center gap-[4px]">
                        触发来源
                        <HeaderHint
                          text={
                            isAdmin
                              ? '取自任务计划中的来源：告警诊断显示配置的告警策略 / 告警名称，定时任务显示配置的任务场景。'
                              : '取自定时任务计划配置的任务场景。'
                          }
                        />
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-[12px]">
                      <span className="inline-flex items-center gap-[4px]">
                        执行状态
                        <HeaderHint text="「待确认」表示任务已产出建议动作但尚未执行，请点击操作列的「打开会话」进行批准或驳回。" />
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-[12px]">触发时间</th>
                    <th className="whitespace-nowrap px-[12px]">耗时</th>
                    <th className="whitespace-nowrap px-[12px] text-left">操作</th>
                  </tr>
                </thead>
                <tbody className="text-[14px] text-[#606266]">
                  {filtered.length === 0 ? (
                    <tr><td colSpan={7} className="h-[80px] text-center text-[#a8abb2]">暂无符合条件的智能任务</td></tr>
                  ) : filtered.map((task) => (
                    <tr
                      key={task.id}
                      onClick={() => onOpen(task)}
                      className="cursor-pointer border-t border-[#f0f0f0] hover:bg-[#fafcff]"
                    >
                      <td className="px-[12px] py-[8px] align-middle">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            onOpen(task)
                          }}
                          title={task.title}
                          className="block max-w-full cursor-pointer truncate text-left text-[#166EFF] hover:text-[#0958D9] hover:underline"
                        >
                          {task.title}
                        </button>
                        <div className="mt-[2px] truncate font-mono text-[13px] text-[#a8abb2]">{task.id}</div>
                      </td>
                      <td className="whitespace-nowrap px-[12px] align-middle text-[#606266]">{TYPE_META[task.type].label}</td>
                      <td className="truncate px-[12px] align-middle text-[#303133]" title={task.source}>{task.source}</td>
                      <td className="px-[12px] align-middle"><StatusBadge status={task.status} /></td>
                      <td className="whitespace-nowrap px-[12px] align-middle font-mono text-[13px] text-[#8c8c8c]">{task.triggerTime}</td>
                      <td className="whitespace-nowrap px-[12px] align-middle font-mono text-[13px] text-[#8c8c8c]">{task.duration}</td>
                      <td className="px-[12px] align-middle text-left">
                        <div className="flex items-center justify-start gap-[10px]">
                          <button
                            type="button"
                            onClick={(event) => { event.stopPropagation(); onOpen(task) }}
                            className="cursor-pointer whitespace-nowrap text-[14px] text-[#166EFF] hover:text-[#0958D9]"
                          >
                            详情
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              onOpenSession(task)
                            }}
                            className="cursor-pointer whitespace-nowrap text-[14px] text-[#166EFF] hover:text-[#0958D9]"
                          >
                            打开会话
                          </button>
                          <button
                            type="button"
                            disabled={task.status === 'running' || task.status === 'pending'}
                            onClick={(event) => {
                              event.stopPropagation()
                              onRerun(task)
                            }}
                            className="cursor-pointer whitespace-nowrap text-[14px] text-[#166EFF] hover:text-[#0958D9] disabled:cursor-not-allowed disabled:text-[#a8abb2]"
                          >
                            重新运行
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              setDeleteTarget(task)
                            }}
                            className="cursor-pointer whitespace-nowrap text-[14px] text-[#FF4D4F] hover:text-[#CF1322]"
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="shrink-0 border-t border-[#f0f0f0] px-[16px] py-[10px]">
              <TablePagination
                className="justify-end"
                total={filtered.length}
                page={page}
                pageSize={pageSize}
                pageSizeOptions={[5, 10, 20]}
                onChange={({ page: nextPage, pageSize: nextPageSize }) => {
                  setPage(nextPage)
                  setPageSize(nextPageSize)
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/30 p-4" onClick={() => setDeleteTarget(null)}>
          <div className="w-full max-w-[420px] rounded-[8px] border border-[#e6e8eb] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.18)]" onClick={(event) => event.stopPropagation()}>
            <div className="px-[18px] pt-[18px] pb-[8px]">
              <h2 className="text-[17px] font-semibold text-[#1f2329]">删除本次运行记录？</h2>
              <p className="mt-[8px] text-[15px] leading-[20px] text-[#606266]">
                {isActive(deleteTarget)
                  ? '该任务仍在待确认或执行中，删除后将终止本次诊断流程；不影响定时计划与底层审计留存。'
                  : '仅删除本次运行记录，不影响定时计划与底层审计留存。'}
              </p>
              <p className="mt-[6px] truncate font-mono text-[13px] text-[#a8abb2]">{deleteTarget.id}</p>
            </div>
            <div className="flex justify-end gap-[8px] px-[18px] pt-[8px] pb-[16px]">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-[32px] cursor-pointer rounded-[4px] border border-[#dcdfe6] px-[14px] text-[15px] text-[#606266] hover:border-[#166EFF] hover:text-[#166EFF]">取消</button>
              <button
                type="button"
                onClick={() => {
                  onDelete(deleteTarget)
                  setDeleteTarget(null)
                }}
                className="h-[32px] cursor-pointer rounded-[4px] bg-[#FF4D4F] px-[14px] text-[15px] text-white hover:bg-[#CF1322]"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
