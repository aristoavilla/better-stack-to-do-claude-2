import { useState } from 'react'
import type { Task } from '@traceable/shared'
import { useTasks } from '../context/TaskContext'
import Header from '../components/Header'
import TaskCard from '../components/TaskCard'
import TaskModal from '../components/TaskModal'

export default function TasksPage() {
  const { tasks, loading, error } = useTasks()
  const [modalOpen, setModalOpen] = useState(false)
  const [editTask, setEditTask]   = useState<Task | null>(null)
  const [statusFilter, setStatus] = useState('all')
  const [prioFilter, setPrio]     = useState('all')

  function openCreate() { setEditTask(null); setModalOpen(true) }
  function openEdit(task: Task) { setEditTask(task); setModalOpen(true) }
  function closeModal() { setModalOpen(false); setEditTask(null) }

  const filtered = tasks.filter(t =>
    (statusFilter === 'all' || t.status   === statusFilter) &&
    (prioFilter   === 'all' || t.priority === prioFilter)
  )

  const selectCls = 'bg-surface border border-border1 rounded-sm text-text2 px-2.5 py-1.5 text-[12px] outline-none focus:border-primary transition-colors cursor-pointer'

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      <Header />

      {/* Toolbar */}
      <div className="flex items-center gap-2.5 px-6 py-3.5 bg-surface2 border-b border-border1 flex-shrink-0">
        <button
          onClick={openCreate}
          className="flex items-center gap-1.5 bg-primary text-[#1a0f05] text-[12px] font-semibold px-3.5 py-1.5 rounded-sm hover:bg-primary-h transition-all duration-150"
        >
          <span className="text-base leading-none">＋</span> New Task
        </button>

        <select className={selectCls} value={statusFilter} onChange={e => setStatus(e.target.value)}>
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>

        <select className={selectCls} value={prioFilter} onChange={e => setPrio(e.target.value)}>
          <option value="all">All Priority</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <span className="ml-auto text-[11px] text-text3 tracking-wide">
          {filtered.length} task{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Task list */}
      <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-2">
        {loading && (
          <p className="text-text2 text-sm text-center py-16">Loading...</p>
        )}
        {!loading && error && (
          <p className="text-red-400 text-sm text-center py-16">{error}</p>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className="text-center py-16">
            <p className="text-text2 text-sm mb-2">No tasks yet</p>
            <button
              onClick={openCreate}
              className="text-primary text-sm hover:text-primary-h underline transition-colors"
            >
              Create your first task
            </button>
          </div>
        )}
        {filtered.map(task => (
          <TaskCard key={task.id} task={task} onEdit={openEdit} />
        ))}
      </div>

      {modalOpen && <TaskModal task={editTask} onClose={closeModal} />}
    </div>
  )
}
