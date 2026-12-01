/** 任务状态徽标: 圆点 + 文案（执行记录列表与详情共用） */
import { type TaskStatus } from './data'

const STATUS_META: Record<TaskStatus, { label: string; text: string; dot: string }> = {
  running: { label: '执行中', text: 'text-[#166EFF]', dot: 'bg-[#166EFF]' },
  pending: { label: '待确认', text: 'text-[#FA8C16]', dot: 'bg-[#FA8C16]' },
  completed: { label: '已完成', text: 'text-[#52C41A]', dot: 'bg-[#52C41A]' },
  failed: { label: '失败', text: 'text-[#FF4D4F]', dot: 'bg-[#FF4D4F]' },
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={`inline-flex items-center gap-[6px] whitespace-nowrap text-[14px] ${meta.text}`}>
      <span className={`h-[6px] w-[6px] shrink-0 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}
