import type { Context } from 'hono'
import { AuthService } from '../services/auth.service'
import { MailService } from '../mail/mail.service'
import { createLogger } from '../observability/logger'
import { createDb } from '../db'
import type { Env } from '../types'

function getAuthService(c: Context<{ Bindings: Env }>) {
  const mailService = new MailService(
    createDb(c.env) as any,
    c.env.EMAIL_QUEUE,
    createLogger(c.env, c.executionCtx),
  )
  return new AuthService(
    createDb(c.env) as any,
    c.env.JWT_SECRET,
    createLogger(c.env, c.executionCtx),
    mailService,
  )
}

export async function register(c: Context<{ Bindings: Env }>) {
  const { email, password } = await c.req.json<{ email: string; password: string }>()
  if (!email || !password) return c.json({ error: 'Email and password required' }, 400)

  const service = getAuthService(c)
  const result = await service.register(email, password)
  return c.json({ data: result }, 201)
}

export async function login(c: Context<{ Bindings: Env }>) {
  const { email, password } = await c.req.json<{ email: string; password: string }>()
  if (!email || !password) return c.json({ error: 'Email and password required' }, 400)

  const service = getAuthService(c)
  const result = await service.login(email, password)
  return c.json({ data: result })
}
