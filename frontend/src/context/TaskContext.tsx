import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react'
import type { Task, CreateTaskInput, UpdateTaskInput, TaskStatus } from '@traceable/shared'
import { api } from '../services/api'
import { useAuth } from './AuthContext'

interface TaskContextValue {
  tasks:        Task[]
  loading:      boolean
  error:        string | null
  createTask:   (input: CreateTaskInput) => Promise<void>
  updateTask:   (id: string, input: UpdateTaskInput) => Promise<void>
  updateStatus: (id: string, status: TaskStatus) => Promise<void>
  deleteTask:   (id: string) => Promise<void>
  refresh:      () => Promise<void>
}

const TaskContext = createContext<TaskContextValue | null>(null)

export function TaskProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth()
  const [tasks, setTasks]     = useState<Task[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const res = await api.tasks.list(token)
      setTasks(res.data)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { refresh() }, [refresh])

  const createTask = useCallback(async (input: CreateTaskInput) => {
    if (!token) return
    const res = await api.tasks.create(input, token)
    setTasks(prev => [res.data, ...prev])
  }, [token])

  const updateTask = useCallback(async (id: string, input: UpdateTaskInput) => {
    if (!token) return
    const res = await api.tasks.update(id, input, token)
    setTasks(prev => prev.map(t => t.id === id ? res.data : t))
  }, [token])

  const updateStatus = useCallback(async (id: string, status: TaskStatus) => {
    if (!token) return
    const res = await api.tasks.updateStatus(id, status, token)
    setTasks(prev => prev.map(t => t.id === id ? res.data : t))
  }, [token])

  const deleteTask = useCallback(async (id: string) => {
    if (!token) return
    await api.tasks.remove(id, token)
    setTasks(prev => prev.filter(t => t.id !== id))
  }, [token])

  return (
    <TaskContext.Provider value={{ tasks, loading, error, createTask, updateTask, updateStatus, deleteTask, refresh }}>
      {children}
    </TaskContext.Provider>
  )
}

export function useTasks() {
  const ctx = useContext(TaskContext)
  if (!ctx) throw new Error('useTasks must be used inside TaskProvider')
  return ctx
}
