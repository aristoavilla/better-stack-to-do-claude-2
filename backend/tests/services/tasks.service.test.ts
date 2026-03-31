import { describe, it, expect, vi, beforeEach } from 'vitest'
import { TasksService } from '../../src/services/tasks.service'
import type { TaskRow } from '../../src/models/schema'

const mockDb = {
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}

const mockQueue = { send: vi.fn().mockResolvedValue(undefined) }
const mockLogger = { info: vi.fn(), error: vi.fn(), warn: vi.fn() }

const sampleTask: TaskRow = {
  id: 'task-uuid-1',
  userId: 'user-uuid-1',
  title: 'Test task',
  description: null,
  status: 'pending',
  priority: 'medium',
  dueDate: null,
  tags: [],
  orderIndex: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('TasksService', () => {
  let service: TasksService

  beforeEach(() => {
    vi.clearAllMocks()
    service = new TasksService(mockDb as any, mockQueue as any, mockLogger as any)
  })

  describe('list', () => {
    it('returns tasks for the given userId', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue([sampleTask]),
          }),
        }),
      })

      const result = await service.list('user-uuid-1', {})
      expect(result).toHaveLength(1)
      expect(result[0].id).toBe('task-uuid-1')
    })
  })

  describe('create', () => {
    it('inserts a task and sends a queue message', async () => {
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([sampleTask]),
        }),
      })

      const result = await service.create(
        'user-uuid-1',
        { title: 'Test task' },
        {}
      )

      expect(result.title).toBe('Test task')
      expect(mockQueue.send).toHaveBeenCalledOnce()
    })

    it('throws if title is empty', async () => {
      await expect(
        service.create('user-uuid-1', { title: '' }, {})
      ).rejects.toThrow('Title is required')
    })
  })

  describe('remove', () => {
    it('throws if task does not belong to user', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      })

      await expect(
        service.remove('task-uuid-1', 'wrong-user')
      ).rejects.toThrow('Task not found')
    })
  })
})
