import type {
  AuthResponse, Task, CreateTaskInput, UpdateTaskInput,
  ApiResponse, TaskStatus,
} from '@traceable/shared'

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8787'

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
  const res = await fetch(`${BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error((err as any).error || res.statusText)
  }
  if (res.status === 204) return null as T
  return res.json()
}

export const api = {
  auth: {
    register: (email: string, password: string) =>
      request<ApiResponse<AuthResponse>>('/api/auth/register', {
        method: 'POST', body: JSON.stringify({ email, password }),
      }),
    login: (email: string, password: string) =>
      request<ApiResponse<AuthResponse>>('/api/auth/login', {
        method: 'POST', body: JSON.stringify({ email, password }),
      }),
    sendOtp: (email: string) =>
      request<ApiResponse<{ message: string }>>('/api/auth/otp/send', {
        method: 'POST', body: JSON.stringify({ email }),
      }),
    verifyOtp: (email: string, code: string) =>
      request<ApiResponse<AuthResponse>>('/api/auth/otp/verify', {
        method: 'POST', body: JSON.stringify({ email, code }),
      }),
  },
  tasks: {
    list: (token: string) =>
      request<ApiResponse<Task[]>>('/api/tasks', {}, token),
    create: (input: CreateTaskInput, token: string) =>
      request<ApiResponse<Task>>('/api/tasks', {
        method: 'POST', body: JSON.stringify(input),
      }, token),
    update: (id: string, input: UpdateTaskInput, token: string) =>
      request<ApiResponse<Task>>(`/api/tasks/${id}`, {
        method: 'PUT', body: JSON.stringify(input),
      }, token),
    updateStatus: (id: string, status: TaskStatus, token: string) =>
      request<ApiResponse<Task>>(`/api/tasks/${id}/status`, {
        method: 'PATCH', body: JSON.stringify({ status }),
      }, token),
    remove: (id: string, token: string) =>
      request<null>(`/api/tasks/${id}`, { method: 'DELETE' }, token),
  },
}
