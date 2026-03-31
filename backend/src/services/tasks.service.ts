import { eq, and, asc } from 'drizzle-orm'
import { trace, context, propagation } from '@opentelemetry/api'
import { tasks } from '../models/schema'
import type { CreateTaskInput, UpdateTaskInput, Task, QueueMessage } from '@traceable/shared'

type Db = { select: Function; insert: Function; update: Function; delete: Function }
type QueueBinding = { send: (msg: QueueMessage) => Promise<void> }
type Logger = { info: Function; error: Function; warn: Function }

export class TasksService {
  constructor(
    private db: Db,
    private queue: QueueBinding,
    private logger: Logger
  ) {}

  async list(userId: string, _filters: { status?: string; priority?: string }): Promise<Task[]> {
    const span = trace.getActiveSpan()
    span?.setAttribute('db.operation', 'select tasks')
    span?.setAttribute('userId', userId)

    const rows = await (this.db as any)
      .select()
      .from(tasks)
      .where(eq(tasks.userId, userId))
      .orderBy(asc(tasks.orderIndex))

    this.logger.info({ message: 'Tasks listed', userId, count: rows.length })
    return rows.map(rowToTask)
  }

  async create(
    userId: string,
    input: CreateTaskInput,
    _traceContextCarrier: Record<string, string>
  ): Promise<Task> {
    if (!input.title?.trim()) throw new Error('Title is required')

    const span = trace.getActiveSpan()
    span?.setAttribute('db.operation', 'insert task')

    const [row] = await (this.db as any)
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

    // Serialize active trace context into queue message for async linkage
    const traceContext: Record<string, string> = {}
    propagation.inject(context.active(), traceContext)

    await this.queue.send({
      taskId: row.id,
      userId,
      action: 'task.created',
      traceContext,
    })

    span?.setAttribute('taskId', row.id)
    this.logger.info({ message: 'Task created', userId, taskId: row.id })

    return rowToTask(row)
  }

  async update(taskId: string, userId: string, input: UpdateTaskInput): Promise<Task> {
    await this.assertOwnership(taskId, userId)

    const span = trace.getActiveSpan()
    span?.setAttribute('db.operation', 'update task')
    span?.setAttribute('taskId', taskId)

    const [row] = await (this.db as any)
      .update(tasks)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning()

    this.logger.info({ message: 'Task updated', userId, taskId })
    return rowToTask(row)
  }

  async updateStatus(taskId: string, userId: string, status: string): Promise<Task> {
    return this.update(taskId, userId, { status: status as Task['status'] })
  }

  async remove(taskId: string, userId: string): Promise<void> {
    await this.assertOwnership(taskId, userId)

    const span = trace.getActiveSpan()
    span?.setAttribute('db.operation', 'delete task')
    span?.setAttribute('taskId', taskId)

    await (this.db as any)
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))

    this.logger.info({ message: 'Task deleted', userId, taskId })
  }

  private async assertOwnership(taskId: string, userId: string): Promise<void> {
    const rows = await (this.db as any)
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))

    if (rows.length === 0) throw new Error('Task not found')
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
