import { describe, it, expect, vi, beforeEach } from 'vitest'
import { processEmailMessage } from '../../src/mail/mail.worker'

const mockWhere = vi.fn()
const mockFrom = vi.fn().mockReturnValue({ where: mockWhere })
const mockUpdateWhere = vi.fn().mockResolvedValue(undefined)
const mockSet = vi.fn().mockReturnValue({ where: mockUpdateWhere })
const mockDb = {
  select: vi.fn().mockReturnValue({ from: mockFrom }),
  update: vi.fn().mockReturnValue({ set: mockSet }),
}

const mockResend = {
  emails: {
    send: vi.fn().mockResolvedValue({ id: 'resend-id' }),
  },
}

const mockLogger = {
  info: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
}

const mockEnv = {
  DATABASE_URL: 'postgresql://test',
  RESEND_API_KEY: 're_test',
  RESEND_FROM_EMAIL: 'noreply@test.com',
}

vi.mock('../../src/db', () => ({
  createDb: vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({ from: vi.fn().mockReturnValue({ where: vi.fn() }) }),
    update: vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }) }),
  }),
}))

vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: {
      send: vi.fn().mockResolvedValue({ id: 'resend-id' }),
    },
  })),
}))

describe('processEmailMessage', () => {
  let createDb: ReturnType<typeof vi.fn>
  let ResendMock: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    vi.clearAllMocks()

    // Re-import mocked modules to get fresh references
    const dbModule = await import('../../src/db')
    const resendModule = await import('resend')
    createDb = dbModule.createDb as ReturnType<typeof vi.fn>
    ResendMock = (resendModule as any).Resend as ReturnType<typeof vi.fn>

    // Set up mockDb with controlled mock functions
    mockWhere.mockReset()
    mockFrom.mockReset().mockReturnValue({ where: mockWhere })
    mockUpdateWhere.mockReset().mockResolvedValue(undefined)
    mockSet.mockReset().mockReturnValue({ where: mockUpdateWhere })
    mockDb.select.mockReset().mockReturnValue({ from: mockFrom })
    mockDb.update.mockReset().mockReturnValue({ set: mockSet })

    createDb.mockReturnValue(mockDb)

    // Set up mockResend
    mockResend.emails.send.mockReset().mockResolvedValue({ id: 'resend-id' })
    ResendMock.mockImplementation(() => mockResend)
  })

  it('fetches email, sends via Resend, updates status to success', async () => {
    mockWhere.mockResolvedValue([{
      id: 'email-uuid',
      to: 'user@example.com',
      template: 'otp',
      data: { code: '123456' },
    }])

    await processEmailMessage({ emailId: 'email-uuid' }, mockEnv as any, mockLogger)

    expect(mockResend.emails.send).toHaveBeenCalledOnce()
    const call = mockResend.emails.send.mock.calls[0][0]
    expect(call.to).toEqual(['user@example.com'])
    expect(call.text).toContain('123456')
    expect(call.from).toBe('noreply@test.com')

    expect(mockDb.update).toHaveBeenCalled()
    const setArgs = mockSet.mock.calls[0][0]
    expect(setArgs.status).toBe('success')
    expect(setArgs.error).toBeUndefined()
  })

  it('throws and updates status to failed when Resend errors', async () => {
    mockWhere.mockResolvedValue([{
      id: 'email-uuid',
      to: 'user@example.com',
      template: 'otp',
      data: { code: '123456' },
    }])
    mockResend.emails.send.mockRejectedValue(new Error('Resend down'))

    await expect(
      processEmailMessage({ emailId: 'email-uuid' }, mockEnv as any, mockLogger)
    ).rejects.toThrow('Resend down')

    expect(mockDb.update).toHaveBeenCalled()
    const setArgs = mockSet.mock.calls[0][0]
    expect(setArgs.status).toBe('failed')
    expect(setArgs.error).toContain('Resend down')
  })

  it('throws if email record is not found', async () => {
    mockWhere.mockResolvedValue([])

    await expect(
      processEmailMessage({ emailId: 'missing-id' }, mockEnv as any, mockLogger)
    ).rejects.toThrow('Email record not found: missing-id')
  })
})
