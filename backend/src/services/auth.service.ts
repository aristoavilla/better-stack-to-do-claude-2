import { eq } from 'drizzle-orm'
import { sign } from 'hono/jwt'
import { trace, SpanStatusCode } from '@opentelemetry/api'
import { users } from '../models/schema'
import { hashPassword, verifyPassword } from '../utils/crypto'
import type { MailService } from '../mail/mail.service'
import type { AuthResponse } from '@traceable/shared'

type Db = { select: Function; insert: Function }
type Logger = { info: Function; error: Function; warn: Function }

const tracer = trace.getTracer('auth.service')

export class AuthService {
  constructor(
    private db: Db,
    private jwtSecret: string,
    private logger: Logger,
    private mailService: MailService,
  ) {}

  async register(email: string, password: string): Promise<AuthResponse> {
    return tracer.startActiveSpan('auth.register', async (span) => {
      try {
        span.setAttribute('user.email', email)

        const existing = await tracer.startActiveSpan('db.select user by email', async (dbSpan) => {
          try {
            dbSpan.setAttribute('db.system', 'postgresql')
            dbSpan.setAttribute('db.operation', 'select')
            dbSpan.setAttribute('db.table', 'users')
            return await (this.db as any).select().from(users).where(eq(users.email, email))
          } catch (err) {
            dbSpan.recordException(err as Error)
            dbSpan.setStatus({ code: SpanStatusCode.ERROR })
            throw err
          } finally {
            dbSpan.end()
          }
        })

        if (existing.length > 0) throw new Error('Email already in use')

        const hashed = await hashPassword(password)

        const user = await tracer.startActiveSpan('db.insert user', async (dbSpan) => {
          try {
            dbSpan.setAttribute('db.system', 'postgresql')
            dbSpan.setAttribute('db.operation', 'insert')
            dbSpan.setAttribute('db.table', 'users')
            const [u] = await (this.db as any)
              .insert(users)
              .values({ email, password: hashed })
              .returning()
            return u
          } catch (err) {
            dbSpan.recordException(err as Error)
            dbSpan.setStatus({ code: SpanStatusCode.ERROR })
            throw err
          } finally {
            dbSpan.end()
          }
        })

        await this.mailService.sendWelcomeEmail(user.email)

        const token = await sign(
          { sub: user.id, email: user.email, exp: Math.floor(Date.now() / 1000) + 86400 },
          this.jwtSecret
        )

        span.setAttribute('userId', user.id)
        this.logger.info({ message: 'User registered', userId: user.id })

        return {
          token,
          user: { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() },
        }
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    return tracer.startActiveSpan('auth.login', async (span) => {
      try {
        span.setAttribute('user.email', email)

        const user = await tracer.startActiveSpan('db.select user by email', async (dbSpan) => {
          try {
            dbSpan.setAttribute('db.system', 'postgresql')
            dbSpan.setAttribute('db.operation', 'select')
            dbSpan.setAttribute('db.table', 'users')
            const [u] = await (this.db as any).select().from(users).where(eq(users.email, email))
            return u
          } catch (err) {
            dbSpan.recordException(err as Error)
            dbSpan.setStatus({ code: SpanStatusCode.ERROR })
            throw err
          } finally {
            dbSpan.end()
          }
        })

        if (!user) throw new Error('Invalid credentials')

        const valid = await verifyPassword(password, user.password)
        if (!valid) throw new Error('Invalid credentials')

        const token = await sign(
          { sub: user.id, email: user.email, exp: Math.floor(Date.now() / 1000) + 86400 },
          this.jwtSecret
        )

        span.setAttribute('userId', user.id)
        this.logger.info({ message: 'User logged in', userId: user.id })

        return {
          token,
          user: { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() },
        }
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }
}
