import type { Context } from 'hono'
import { TasksService } from '../services/tasks.service'
import { createLogger } from '../observability/logger'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import type { Env } from '../types'
import type { AuthVariables } from '../middlewares/auth.middleware'
import type { CreateTaskInput, UpdateTaskInput } from '@traceable/shared'

type AppContext = Context<{ Bindings: Env; Variables: AuthVariables }>

function getTasksService(c: AppContext) {
  const sql = neon(c.env.DATABASE_URL)
  const db = drizzle(sql)
  const logger = createLogger(c.env)
  return new TasksService(db as any, c.env.TASK_QUEUE, logger)
}

export async function listTasks(c: AppContext) {
  const userId = c.get('userId')
  const { status, priority } = c.req.query()
  const service = getTasksService(c)
  const tasks = await service.list(userId, { status, priority })
  return c.json({ data: tasks })
}

export async function createTask(c: AppContext) {
  const userId = c.get('userId')
  const input = await c.req.json<CreateTaskInput>()
  const service = getTasksService(c)
  const task = await service.create(userId, input, {})
  return c.json({ data: task }, 201)
}

export async function updateTask(c: AppContext) {
  const userId = c.get('userId')
  const taskId = c.req.param('id')
  const input = await c.req.json<UpdateTaskInput>()
  const service = getTasksService(c)
  const task = await service.update(taskId!, userId, input)
  return c.json({ data: task })
}

export async function updateTaskStatus(c: AppContext) {
  const userId = c.get('userId')
  const taskId = c.req.param('id')
  const { status } = await c.req.json<{ status: string }>()
  const service = getTasksService(c)
  const task = await service.updateStatus(taskId!, userId, status)
  return c.json({ data: task })
}

export async function deleteTask(c: AppContext) {
  const userId = c.get('userId')
  const taskId = c.req.param('id')
  const service = getTasksService(c)
  await service.remove(taskId!, userId)
  return c.body(null, 204)
}
