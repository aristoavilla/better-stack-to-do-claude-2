import { trace, context, propagation, SpanStatusCode } from '@opentelemetry/api'
import { emails } from '../models/schema'
import type { EmailQueueMessage } from '@traceable/shared'

type Db = { insert: Function }
type QueueBinding = { send: (msg: EmailQueueMessage) => Promise<void> }
type Logger = { info: Function; error: Function; warn: Function }

const tracer = trace.getTracer('mail.service')

export class MailService {
  constructor(
    private db: Db,
    private queue: QueueBinding,
    private logger: Logger,
  ) {}

  async sendMail(template: string, to: string, data: Record<string, string>): Promise<void> {
    return tracer.startActiveSpan('mail.send', async (span) => {
      try {
        span.setAttribute('mail.template', template)
        span.setAttribute('mail.to', to)

        const [row] = await (this.db as any)
          .insert(emails)
          .values({ to, template, data, status: 'queued' })
          .returning()

        const traceContext: Record<string, string> = {}
        propagation.inject(context.active(), traceContext)

        await this.queue.send({ emailId: row.id, traceContext })

        this.logger.info({ message: 'Email queued', emailId: row.id, template, to })
        span.setStatus({ code: SpanStatusCode.OK })
      } catch (err) {
        span.recordException(err as Error)
        span.setStatus({ code: SpanStatusCode.ERROR })
        throw err
      } finally {
        span.end()
      }
    })
  }

  async sendOtpEmail(email: string, code: string): Promise<void> {
    return this.sendMail('otp', email, { code })
  }

  async sendWelcomeEmail(email: string): Promise<void> {
    return this.sendMail('welcome', email, { email })
  }
}
