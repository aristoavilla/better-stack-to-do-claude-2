import { useState } from 'react'
import type { Task, TaskStatus } from '@traceable/shared'
import { StatusBadge, PriorityBadge } from './Badge'
import { useTasks } from '../context/TaskContext'

const STATUS_CYCLE: TaskStatus[] = ['pending', 'in_progress', 'completed']

interface Props {
  task: Task
  onEdit: (task: Task) => void
}

export default function TaskCard({ task, onEdit }: Props) {
  const { updateStatus, deleteTask } = useTasks()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  async function cycleStatus() {
    if (busy) return
    setBusy(true)
    const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(task.status) + 1) % STATUS_CYCLE.length]
    try { await updateStatus(task.id, next) } finally { setBusy(false) }
  }

  async function handleDelete() {
    if (!confirming) { setConfirming(true); return }
    setBusy(true)
    try { await deleteTask(task.id) } finally { setBusy(false); setConfirming(false) }
  }

  const done = task.status === 'completed'

  return (
    <div className="flex items-start gap-3 p-3.5 rounded bg-surface border border-border1 hover:border-border2 hover:bg-surface2 hover:-translate-y-px hover:shadow-lg hover:shadow-black/30 transition-all duration-150">
      {/* Status circle */}
      <button
        onClick={cycleStatus}
        disabled={busy}
        className={`w-[18px] h-[18px] flex-shrink-0 mt-0.5 rounded-full border-2 transition-all duration-150 flex items-center justify-center text-[10px] font-bold
          ${done ? 'bg-green-500 border-green-500 text-white' : 'border-border2 hover:border-primary'}`}
      >
        {done && '✓'}
      </button>

      {/* Body */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium mb-1 ${done ? 'line-through text-text3' : 'text-text1'}`}>
          {task.title}
        </p>
        {task.description && (
          <p className="text-xs text-text2 mb-2 truncate">{task.description}</p>
        )}
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={task.status} onClick={cycleStatus} />
          <PriorityBadge priority={task.priority} />
          {task.tags.map(tag => (
            <span key={tag} className="text-[10px] text-text3 bg-white/[.02] border border-border1 rounded-sm px-1.5 py-px">
              {tag}
            </span>
          ))}
          {task.dueDate && (
            <span className="ml-auto text-[11px] text-text3 whitespace-nowrap">
              📅 {new Date(task.dueDate).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-1.5 flex-shrink-0 mt-0.5">
        <button
          onClick={() => onEdit(task)}
          className="w-7 h-7 flex items-center justify-center rounded text-[13px] text-text3 border border-border1 hover:border-primary hover:text-primary transition-all duration-150"
          title="Edit task"
        >
          ✎
        </button>
        <button
          onClick={handleDelete}
          disabled={busy}
          title={confirming ? 'Click again to confirm delete' : 'Delete task'}
          className={`w-7 h-7 flex items-center justify-center rounded text-[13px] border transition-all duration-150 ${
            confirming
              ? 'border-red-500 text-red-400 bg-red-500/10'
              : 'border-border1 text-text3 hover:border-red-500 hover:text-red-400'
          }`}
        >
          {confirming ? '!' : '✕'}
        </button>
      </div>
    </div>
  )
}
