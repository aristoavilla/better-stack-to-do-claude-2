import { eq } from 'drizzle-orm'
import { sign } from 'hono/jwt'
import { Resend } from 'resend'
import { trace, SpanStatusCode } from '@opentelemetry/api'
import { users } from '../models/schema'
import type { AuthResponse } from '@traceable/shared'

type Db = { select: Function; insert: Function }
type Logger = { info: Function; error: Function; warn: Function }

const tracer = trace.getTracer('otp.service')

export class OtpService {
  private resend: Resend

  constructor(
    private db: Db,
    private kv: KVNamespace,
    private jwtSecret: string,
    private fromEmail: string,
    private logger: Logger,
    resendApiKey: string,
  ) {
    this.resend = new Resend(resendApiKey)
  }

  private kvKey(email: string) {
    return `otp:${email}`
  }

  async sendOtp(email: string): Promise<void> {
    return tracer.startActiveSpan('otp.send', async (span) => {
      try {
        span.setAttribute('user.email', email)

        const array = new Uint32Array(1)
        crypto.getRandomValues(array)
        const code = String(100000 + (array[0] % 900000)).padStart(6, '0')

        await this.kv.put(this.kvKey(email), code, { expirationTtl: 600 })

        await this.resend.emails.send({
          from: this.fromEmail,
          to: [email],
          subject: 'Your Traceable login code',
          text: `Your login code is: ${code}\n\nIt expires in 10 minutes.\n\nIf you did not request this, ignore this email.`,
        })

        this.logger.info({ message: 'OTP sent', email })
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }

  async verifyOtp(email: string, code: string): Promise<AuthResponse> {
    return tracer.startActiveSpan('otp.verify', async (span) => {
      try {
        span.setAttribute('user.email', email)

        const stored = await this.kv.get(this.kvKey(email))
        if (!stored || stored !== code) {
          throw new Error('Invalid or expired code')
        }

        await this.kv.delete(this.kvKey(email))

        const existing = await (this.db as any)
          .select()
          .from(users)
          .where(eq(users.email, email))

        let user = existing[0]

        if (!user) {
          const [created] = await (this.db as any)
            .insert(users)
            .values({ email, password: null })
            .returning()
          user = created
          this.logger.info({ message: 'User auto-created via OTP', userId: user.id })
        }

        const token = await sign(
          { sub: user.id, email: user.email, exp: Math.floor(Date.now() / 1000) + 86400 },
          this.jwtSecret
        )

        span.setAttribute('userId', user.id)
        this.logger.info({ message: 'OTP verified', userId: user.id })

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
