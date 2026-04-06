import { describe, it, expect, vi, beforeEach } from 'vitest'
import { OtpService } from '../../src/services/otp.service'

const mockWhere = vi.fn()
const mockFrom = vi.fn().mockReturnValue({ where: mockWhere })
const mockReturning = vi.fn()
const mockValues = vi.fn().mockReturnValue({ returning: mockReturning })

const mockDb = {
  select: vi.fn().mockReturnValue({ from: mockFrom }),
  insert: vi.fn().mockReturnValue({ values: mockValues }),
}

const mockKv = {
  put: vi.fn().mockResolvedValue(undefined),
  get: vi.fn(),
  delete: vi.fn().mockResolvedValue(undefined),
}

const mockResend = {
  emails: {
    send: vi.fn().mockResolvedValue({ id: 'email-id' }),
  },
}

const mockLogger = {
  info: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
}

vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => mockResend),
}))

function makeService() {
  return new OtpService(
    mockDb as any,
    mockKv as any,
    'test-jwt-secret',
    'noreply@test.com',
    mockLogger,
    're_test_key',
  )
}

describe('OtpService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset chained mocks after clearAllMocks
    mockDb.select.mockReturnValue({ from: mockFrom })
    mockFrom.mockReturnValue({ where: mockWhere })
    mockDb.insert.mockReturnValue({ values: mockValues })
    mockValues.mockReturnValue({ returning: mockReturning })
    mockKv.put.mockResolvedValue(undefined)
    mockKv.delete.mockResolvedValue(undefined)
    mockResend.emails.send.mockResolvedValue({ id: 'email-id' })
  })

  describe('sendOtp', () => {
    it('stores a 6-digit code in KV with 600s TTL', async () => {
      const service = makeService()
      await service.sendOtp('test@example.com')

      expect(mockKv.put).toHaveBeenCalledOnce()
      const [key, code, opts] = mockKv.put.mock.calls[0]
      expect(key).toBe('otp:test@example.com')
      expect(code).toMatch(/^\d{6}$/)
      expect(opts).toEqual({ expirationTtl: 600 })
    })

    it('sends email via Resend', async () => {
      const service = makeService()
      await service.sendOtp('test@example.com')

      expect(mockResend.emails.send).toHaveBeenCalledOnce()
      const call = mockResend.emails.send.mock.calls[0][0]
      expect(call.to).toEqual(['test@example.com'])
      expect(call.from).toBe('noreply@test.com')
      expect(call.text).toContain('Your login code is:')
    })
  })

  describe('verifyOtp', () => {
    it('throws on missing KV entry', async () => {
      mockKv.get.mockResolvedValue(null)
      const service = makeService()
      await expect(service.verifyOtp('test@example.com', '123456'))
        .rejects.toThrow('Invalid or expired code')
    })

    it('throws on code mismatch', async () => {
      mockKv.get.mockResolvedValue('654321')
      const service = makeService()
      await expect(service.verifyOtp('test@example.com', '123456'))
        .rejects.toThrow('Invalid or expired code')
    })

    it('deletes KV entry after successful verification', async () => {
      mockKv.get.mockResolvedValue('123456')
      mockWhere.mockResolvedValue([{ id: 'user-uuid', email: 'test@example.com', createdAt: new Date() }])
      const service = makeService()
      await service.verifyOtp('test@example.com', '123456')
      expect(mockKv.delete).toHaveBeenCalledWith('otp:test@example.com')
    })

    it('returns a token and user on success', async () => {
      mockKv.get.mockResolvedValue('123456')
      mockWhere.mockResolvedValue([{ id: 'user-uuid', email: 'test@example.com', createdAt: new Date() }])
      const service = makeService()
      const result = await service.verifyOtp('test@example.com', '123456')
      expect(result.token).toBeTruthy()
      expect(result.user.email).toBe('test@example.com')
    })

    it('auto-creates user when not found', async () => {
      mockKv.get.mockResolvedValue('123456')
      mockWhere.mockResolvedValue([]) // no existing user
      mockReturning.mockResolvedValue([{ id: 'user-uuid', email: 'test@example.com', createdAt: new Date() }])
      const service = makeService()
      const result = await service.verifyOtp('test@example.com', '123456')
      expect(mockDb.insert).toHaveBeenCalled()
      expect(result.user.email).toBe('test@example.com')
    })
  })
})
