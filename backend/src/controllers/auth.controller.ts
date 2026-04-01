import type { Context } from 'hono'
import { AuthService } from '../services/auth.service'
import { createLogger } from '../observability/logger'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import type { Env } from '../types'

function getAuthService(env: Env) {
  const sql = neon(env.DATABASE_URL)
  const db = drizzle(sql)
  const logger = createLogger(env)
  return new AuthService(db as any, env.JWT_SECRET, logger)
}

export async function register(c: Context<{ Bindings: Env }>) {
  const { email, password } = await c.req.json<{ email: string; password: string }>()
  if (!email || !password) return c.json({ error: 'Email and password required' }, 400)

  const service = getAuthService(c.env)
  const result = await service.register(email, password)
  return c.json({ data: result }, 201)
}

export async function login(c: Context<{ Bindings: Env }>) {
  const { email, password } = await c.req.json<{ email: string; password: string }>()
  if (!email || !password) return c.json({ error: 'Email and password required' }, 400)

  const service = getAuthService(c.env)
  const result = await service.login(email, password)
  return c.json({ data: result })
}
