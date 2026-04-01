import { verify } from 'hono/jwt'
import { createMiddleware } from 'hono/factory'
import type { Env } from '../types'

export type AuthVariables = {
  userId: string
  userEmail: string
}

/**
 * Extracts and verifies the JWT from the Authorization header.
 * On success, sets userId and userEmail in the Hono context.
 */
export const authMiddleware = createMiddleware<{ Bindings: Env; Variables: AuthVariables }>(
  async (c, next) => {
    const authHeader = c.req.header('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const token = authHeader.slice(7)
    try {
      const payload = await verify(token, c.env.JWT_SECRET, 'HS256')
      c.set('userId', String(payload.sub))
      c.set('userEmail', String(payload.email))
      await next()
    } catch {
      return c.json({ error: 'Invalid or expired token' }, 401)
    }
  }
)
