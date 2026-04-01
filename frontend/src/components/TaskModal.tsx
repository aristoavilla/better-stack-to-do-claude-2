import { useState, useEffect } from 'react'
import type { Task, CreateTaskInput, TaskPriority } from '@traceable/shared'
import { useTasks } from '../context/TaskContext'

interface Props {
  task?: Task | null
  onClose: () => void
}

export default function TaskModal({ task, onClose }: Props) {
  const { createTask, updateTask } = useTasks()
  const [title, setTitle]       = useState(task?.title ?? '')
  const [description, setDesc]  = useState(task?.description ?? '')
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium')
  const [dueDate, setDueDate]   = useState(task?.dueDate ? task.dueDate.slice(0, 10) : '')
  const [tags, setTags]         = useState(task?.tags.join(', ') ?? '')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) { setError('Title is required'); return }
    setLoading(true)
    setError('')
    try {
      const input: CreateTaskInput = {
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        dueDate: dueDate || undefined,
        tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      }
      if (task) {
        await updateTask(task.id, input)
      } else {
        await createTask(input)
      }
      onClose()
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }

  const label = 'block text-[11px] font-semibold tracking-widest uppercase text-text2 mb-1.5'
  const input = 'w-full bg-surface2 border border-border1 rounded-sm px-3 py-2 text-text1 text-[13px] outline-none focus:border-primary transition-colors duration-150 mb-4'

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-border2 rounded p-7 w-full max-w-[440px] shadow-[0_32px_80px_rgba(0,0,0,.7)]"
      >
        <h2 className="font-serif text-[17px] text-primary mb-5 tracking-wide">
          {task ? 'Edit Task' : 'New Task'}
        </h2>

        <label className={label}>Title</label>
        <input
          className={input}
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="What needs to be done?"
          autoFocus
        />

        <label className={label}>Description</label>
        <textarea
          className={`${input} resize-y min-h-[72px]`}
          value={description}
          onChange={e => setDesc(e.target.value)}
          placeholder="Optional details..."
        />

        <div className="flex gap-3">
          <div className="flex-1">
            <label className={label}>Priority</label>
            <select className={input} value={priority} onChange={e => setPriority(e.target.value as TaskPriority)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div className="flex-1">
            <label className={label}>Due Date</label>
            <input type="date" className={input} value={dueDate} onChange={e => setDueDate(e.target.value)} />
          </div>
        </div>

        <label className={label}>Tags (comma separated)</label>
        <input
          className={input}
          value={tags}
          onChange={e => setTags(e.target.value)}
          placeholder="backend, observability"
        />

        {error && <p className="text-red-400 text-xs mb-3 -mt-2">{error}</p>}

        <div className="flex justify-end gap-2 mt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-[12px] text-text2 border border-border2 rounded-sm hover:border-text2 transition-all duration-150"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 text-[12px] font-semibold bg-primary text-[#1a0f05] rounded-sm hover:bg-primary-h transition-all duration-150 disabled:opacity-60"
          >
            {loading ? 'Saving...' : task ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </div>
  )
}
