import type { Context } from 'hono'
import { OtpService } from '../services/otp.service'
import { MailService } from '../mail/mail.service'
import { createLogger } from '../observability/logger'
import { createDb } from '../db'
import type { Env } from '../types'

function getOtpService(c: Context<{ Bindings: Env }>) {
  const mailService = new MailService(
    createDb(c.env) as any,
    c.env.EMAIL_QUEUE,
    createLogger(c.env, c.executionCtx),
  )
  return new OtpService(
    createDb(c.env) as any,
    c.env.OTP_STORE,
    c.env.JWT_SECRET,
    createLogger(c.env, c.executionCtx),
    mailService,
  )
}

export async function sendOtp(c: Context<{ Bindings: Env }>) {
  const { email } = await c.req.json<{ email: string }>()
  if (!email) return c.json({ error: 'Email required' }, 400)

  const service = getOtpService(c)
  await service.sendOtp(email)
  return c.json({ data: { message: 'Code sent' } })
}

export async function verifyOtp(c: Context<{ Bindings: Env }>) {
  const { email, code } = await c.req.json<{ email: string; code: string }>()
  if (!email || !code) return c.json({ error: 'Email and code required' }, 400)

  const service = getOtpService(c)
  const result = await service.verifyOtp(email, code)
  return c.json({ data: result })
}
