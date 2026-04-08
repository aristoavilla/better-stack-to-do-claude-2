import { eq, and, asc } from 'drizzle-orm'
import { trace, context, propagation, SpanStatusCode } from '@opentelemetry/api'
import { tasks } from '../models/schema'
import type { CreateTaskInput, UpdateTaskInput, Task, QueueMessage } from '@traceable/shared'

type Db = { select: Function; insert: Function; update: Function; delete: Function }
type QueueBinding = { send: (msg: QueueMessage) => Promise<void> }
type Logger = { info: Function; error: Function; warn: Function }

const tracer = trace.getTracer('tasks.service')

export class TasksService {
  constructor(
    private db: Db,
    private queue: QueueBinding,
    private logger: Logger
  ) {}

  async list(userId: string, _filters: { status?: string; priority?: string }): Promise<Task[]> {
    return tracer.startActiveSpan('tasks.list', async (span) => {
      try {
        span.setAttribute('userId', userId)

        const rows = await tracer.startActiveSpan('db.select tasks', async (dbSpan) => {
          try {
            dbSpan.setAttribute('db.system', 'postgresql')
            dbSpan.setAttribute('db.operation', 'select')
            dbSpan.setAttribute('db.table', 'tasks')
            return await (this.db as any)
              .select()
              .from(tasks)
              .where(eq(tasks.userId, userId))
              .orderBy(asc(tasks.orderIndex))
          } catch (err) {
            dbSpan.recordException(err as Error)
            dbSpan.setStatus({ code: SpanStatusCode.ERROR })
            throw err
          } finally {
            dbSpan.end()
          }
        })

        span.setAttribute('result.count', rows.length)
        this.logger.info({ message: 'Tasks listed', userId, count: rows.length })
        return rows.map(rowToTask)
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }

  async create(
    userId: string,
    input: CreateTaskInput,
    _traceContextCarrier: Record<string, string>
  ): Promise<Task> {
    return tracer.startActiveSpan('tasks.create', async (span) => {
      try {
        if (!input.title?.trim()) throw new Error('Title is required')
        span.setAttribute('userId', userId)

        const row = await tracer.startActiveSpan('db.insert task', async (dbSpan) => {
          try {
            dbSpan.setAttribute('db.system', 'postgresql')
            dbSpan.setAttribute('db.operation', 'insert')
            dbSpan.setAttribute('db.table', 'tasks')
            const [r] = await (this.db as any)
              .insert(tasks)
              .values({
                userId,
                title: input.title.trim(),
                description: input.description ?? null,
                priority: input.priority ?? 'medium',
                dueDate: input.dueDate ? new Date(input.dueDate) : null,
                tags: input.tags ?? [],
              })
              .returning()
            return r
          } catch (err) {
            dbSpan.recordException(err as Error)
            dbSpan.setStatus({ code: SpanStatusCode.ERROR })
            throw err
          } finally {
            dbSpan.end()
          }
        })

        // Serialize active trace context into queue message for async linkage
        const traceContext: Record<string, string> = {}
        propagation.inject(context.active(), traceContext)

        await tracer.startActiveSpan('queue.send task.created', async (qSpan) => {
          try {
            qSpan.setAttribute('queue.action', 'task.created')
            qSpan.setAttribute('taskId', row.id)
            await this.queue.send({ taskId: row.id, userId, action: 'task.created', traceContext })
          } catch (err) {
            qSpan.recordException(err as Error)
            qSpan.setStatus({ code: SpanStatusCode.ERROR })
            throw err
          } finally {
            qSpan.end()
          }
        })

        span.setAttribute('taskId', row.id)
        this.logger.info({ message: 'Task created', userId, taskId: row.id })
        return rowToTask(row)
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }

  async update(taskId: string, userId: string, input: UpdateTaskInput): Promise<Task> {
    return tracer.startActiveSpan('tasks.update', async (span) => {
      try {
        span.setAttribute('taskId', taskId)
        span.setAttribute('userId', userId)

        await this.assertOwnership(taskId, userId)

        const row = await tracer.startActiveSpan('db.update task', async (dbSpan) => {
          try {
            dbSpan.setAttribute('db.system', 'postgresql')
            dbSpan.setAttribute('db.operation', 'update')
            dbSpan.setAttribute('db.table', 'tasks')
            const { dueDate, ...rest } = input
            const [r] = await (this.db as any)
              .update(tasks)
              .set({ ...rest, ...(dueDate !== undefined ? { dueDate: dueDate ? new Date(dueDate) : null } : {}), updatedAt: new Date() })
              .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
              .returning()
            return r
          } catch (err) {
            dbSpan.recordException(err as Error)
            dbSpan.setStatus({ code: SpanStatusCode.ERROR })
            throw err
          } finally {
            dbSpan.end()
          }
        })

        this.logger.info({ message: 'Task updated', userId, taskId })
        return rowToTask(row)
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }

  async updateStatus(taskId: string, userId: string, status: string): Promise<Task> {
    return this.update(taskId, userId, { status: status as Task['status'] })
  }

  async remove(taskId: string, userId: string): Promise<void> {
    return tracer.startActiveSpan('tasks.remove', async (span) => {
      try {
        span.setAttribute('taskId', taskId)
        span.setAttribute('userId', userId)

        await this.assertOwnership(taskId, userId)

        await tracer.startActiveSpan('db.delete task', async (dbSpan) => {
          try {
            dbSpan.setAttribute('db.system', 'postgresql')
            dbSpan.setAttribute('db.operation', 'delete')
            dbSpan.setAttribute('db.table', 'tasks')
            await (this.db as any)
              .delete(tasks)
              .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
          } catch (err) {
            dbSpan.recordException(err as Error)
            dbSpan.setStatus({ code: SpanStatusCode.ERROR })
            throw err
          } finally {
            dbSpan.end()
          }
        })

        this.logger.info({ message: 'Task deleted', userId, taskId })
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }

  private async assertOwnership(taskId: string, userId: string): Promise<void> {
    return tracer.startActiveSpan('db.assert task ownership', async (span) => {
      try {
        span.setAttribute('db.system', 'postgresql')
        span.setAttribute('db.operation', 'select')
        span.setAttribute('db.table', 'tasks')
        span.setAttribute('taskId', taskId)

        const rows = await (this.db as any)
          .select()
          .from(tasks)
          .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))

        if (rows.length === 0) throw new Error('Task not found')
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }
}

function rowToTask(row: any): Task {
  return {
    id:          row.id,
    userId:      row.userId,
    title:       row.title,
    description: row.description,
    status:      row.status,
    priority:    row.priority,
    dueDate:     row.dueDate ? row.dueDate.toISOString() : null,
    tags:        row.tags ?? [],
    orderIndex:  row.orderIndex,
    createdAt:   row.createdAt.toISOString(),
    updatedAt:   row.updatedAt.toISOString(),
  }
}
