export interface User {
  id: string
  email: string
  createdAt: string
}

export type TaskStatus = 'pending' | 'in_progress' | 'completed'
export type TaskPriority = 'low' | 'medium' | 'high'

export interface Task {
  id: string
  userId: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  dueDate: string | null
  tags: string[]
  orderIndex: number
  createdAt: string
  updatedAt: string
}

export interface CreateTaskInput {
  title: string
  description?: string
  priority?: TaskPriority
  dueDate?: string
  tags?: string[]
}

export interface UpdateTaskInput {
  title?: string
  description?: string
  status?: TaskStatus
  priority?: TaskPriority
  dueDate?: string
  tags?: string[]
  orderIndex?: number
}

export interface AuthResponse {
  token: string
  user: User
}

export interface ApiResponse<T> {
  data: T
}

export interface ApiError {
  error: string
  traceId?: string
}

export interface QueueMessage {
  taskId: string
  userId: string
  action: 'task.created' | 'task.updated' | 'task.deleted'
  traceContext: Record<string, string>
}

export interface EmailQueueMessage {
  emailId: string
  traceContext: Record<string, string>
}
