import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MailService } from '../../src/mail/mail.service'

const mockReturning = vi.fn()
const mockValues = vi.fn().mockReturnValue({ returning: mockReturning })
const mockDb = {
  insert: vi.fn().mockReturnValue({ values: mockValues }),
}

const mockQueue = {
  send: vi.fn().mockResolvedValue(undefined),
}

const mockLogger = {
  info: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
}

function makeService() {
  return new MailService(mockDb as any, mockQueue as any, mockLogger)
}

describe('MailService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.insert.mockReturnValue({ values: mockValues })
    mockValues.mockReturnValue({ returning: mockReturning })
    mockQueue.send.mockResolvedValue(undefined)
  })

  describe('sendMail', () => {
    it('inserts an email row with status queued', async () => {
      mockReturning.mockResolvedValue([{ id: 'email-uuid' }])
      const service = makeService()
      await service.sendMail('otp', 'user@example.com', { code: '123456' })

      expect(mockDb.insert).toHaveBeenCalledOnce()
      const insertedValues = mockValues.mock.calls[0][0]
      expect(insertedValues.to).toBe('user@example.com')
      expect(insertedValues.template).toBe('otp')
      expect(insertedValues.data).toEqual({ code: '123456' })
      expect(insertedValues.status).toBe('queued')
    })

    it('sends only the emailId to the queue', async () => {
      mockReturning.mockResolvedValue([{ id: 'email-uuid' }])
      const service = makeService()
      await service.sendMail('otp', 'user@example.com', { code: '123456' })

      expect(mockQueue.send).toHaveBeenCalledOnce()
      expect(mockQueue.send).toHaveBeenCalledWith({ emailId: 'email-uuid' })
    })
  })

  describe('sendOtpEmail', () => {
    it('calls sendMail with otp template and code data', async () => {
      mockReturning.mockResolvedValue([{ id: 'email-uuid' }])
      const service = makeService()
      await service.sendOtpEmail('user@example.com', '654321')

      const insertedValues = mockValues.mock.calls[0][0]
      expect(insertedValues.template).toBe('otp')
      expect(insertedValues.data).toEqual({ code: '654321' })
    })
  })

  describe('sendWelcomeEmail', () => {
    it('calls sendMail with welcome template and email data', async () => {
      mockReturning.mockResolvedValue([{ id: 'email-uuid' }])
      const service = makeService()
      await service.sendWelcomeEmail('user@example.com')

      const insertedValues = mockValues.mock.calls[0][0]
      expect(insertedValues.template).toBe('welcome')
      expect(insertedValues.data).toEqual({ email: 'user@example.com' })
    })
  })
})
