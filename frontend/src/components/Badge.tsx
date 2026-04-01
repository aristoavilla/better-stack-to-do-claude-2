import type { TaskStatus, TaskPriority } from '@traceable/shared'

const statusStyles: Record<TaskStatus, string> = {
  pending:     'bg-text2/10 text-text2 border border-text2/30',
  in_progress: 'bg-primary/10 text-primary border border-primary/30',
  completed:   'bg-green-500/10 text-green-400 border border-green-500/25',
}

const priorityStyles: Record<TaskPriority, string> = {
  low:    'bg-green-500/10 text-green-500 border border-green-500/20',
  medium: 'bg-orange-500/10 text-orange-400 border border-orange-500/25',
  high:   'bg-red-500/10 text-red-400 border border-red-500/30',
}

const statusLabels: Record<TaskStatus, string> = {
  pending: 'Pending', in_progress: 'In Progress', completed: 'Completed',
}

export function StatusBadge({ status, onClick }: { status: TaskStatus; onClick?: () => void }) {
  return (
    <span
      className={`text-[10px] font-semibold tracking-widest uppercase px-2 py-0.5 rounded-sm cursor-pointer select-none ${statusStyles[status]}`}
      onClick={onClick}
      title="Click to cycle status"
    >
      {statusLabels[status]}
    </span>
  )
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <span className={`text-[10px] font-semibold tracking-widest uppercase px-2 py-0.5 rounded-sm ${priorityStyles[priority]}`}>
      {priority}
    </span>
  )
}
