import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AuthService } from '../../src/services/auth.service'
import type { UserRow } from '../../src/models/schema'

const mockDb = {
  select: vi.fn(),
  insert: vi.fn(),
}

const mockLogger = {
  info: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
}

const mockMailService = {
  sendWelcomeEmail: vi.fn().mockResolvedValue(undefined),
}

describe('AuthService', () => {
  let service: AuthService

  beforeEach(() => {
    vi.clearAllMocks()
    mockMailService.sendWelcomeEmail.mockResolvedValue(undefined)
    service = new AuthService(mockDb as any, 'test-jwt-secret', mockLogger as any, mockMailService as any)
  })

  describe('register', () => {
    it('throws if email already exists', async () => {
      const existingUser: UserRow = {
        id: 'uuid-1', email: 'test@test.com',
        password: 'hashed', createdAt: new Date(),
      }
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([existingUser]),
        }),
      })

      await expect(
        service.register('test@test.com', 'password')
      ).rejects.toThrow('Email already in use')
    })

    it('returns a token and user when email is new', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      })
      const newUser: UserRow = {
        id: 'uuid-2', email: 'new@test.com',
        password: 'hashed', createdAt: new Date(),
      }
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([newUser]),
        }),
      })

      const result = await service.register('new@test.com', 'password123')
      expect(result.token).toBeTruthy()
      expect(result.user.email).toBe('new@test.com')
    })

    it('sends a welcome email after successful registration', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      })
      const newUser: UserRow = {
        id: 'uuid-2', email: 'new@test.com',
        password: 'hashed', createdAt: new Date(),
      }
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([newUser]),
        }),
      })

      await service.register('new@test.com', 'password123')
      expect(mockMailService.sendWelcomeEmail).toHaveBeenCalledOnce()
      expect(mockMailService.sendWelcomeEmail).toHaveBeenCalledWith('new@test.com')
    })
  })

  describe('login', () => {
    it('throws if user not found', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      })

      await expect(
        service.login('nobody@test.com', 'password')
      ).rejects.toThrow('Invalid credentials')
    })
  })
})
