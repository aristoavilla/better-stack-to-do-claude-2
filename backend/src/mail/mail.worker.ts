import { eq } from 'drizzle-orm'
import { Resend } from 'resend'
import { trace, context, propagation, SpanStatusCode } from '@opentelemetry/api'
import { emails } from '../models/schema'
import { createDb } from '../db'
import { welcomeTemplate, otpTemplate } from './templates'
import type { EmailQueueMessage } from '@traceable/shared'
import type { Env } from '../types'

type Logger = { info: Function; error: Function; warn: Function }

export async function processEmailMessage(
  msg: EmailQueueMessage,
  env: Env,
  logger: Logger,
): Promise<void> {
  // Must be obtained inside the function so it resolves to the WorkerTracer
  // set up by @microlabs/otel-cf-workers at invocation time.
  const tracer = trace.getTracer('mail.worker')

  const parentContext = propagation.extract(context.active(), msg.traceContext)
  const remoteSpanCtx = trace.getSpanContext(parentContext)

  return tracer.startActiveSpan('mail.worker.process', {}, parentContext, async (span) => {
    const db = createDb(env)
    const resend = new Resend(env.RESEND_API_KEY)

    try {
      span.setAttribute('mail.emailId', msg.emailId)

      const [row] = await (db as any)
        .select()
        .from(emails)
        .where(eq(emails.id, msg.emailId))

      if (!row) throw new Error(`Email record not found: ${msg.emailId}`)

      const { subject, html, text } = row.template === 'welcome'
        ? welcomeTemplate(row.data as { email: string })
        : otpTemplate(row.data as { code: string })

      await resend.emails.send({
        from: env.RESEND_FROM_EMAIL,
        to: [row.to],
        subject,
        html,
        text,
      })

      await (db as any)
        .update(emails)
        .set({ status: 'success', updatedAt: new Date() })
        .where(eq(emails.id, msg.emailId))

      logger.info({ message: 'Email sent', emailId: msg.emailId, template: row.template })
      span.setStatus({ code: SpanStatusCode.OK })
    } catch (err) {
      span.recordException(err as Error)
      span.setStatus({ code: SpanStatusCode.ERROR })

      try {
        await (db as any)
          .update(emails)
          .set({ status: 'failed', error: String(err), updatedAt: new Date() })
          .where(eq(emails.id, msg.emailId))
      } catch (_) {
        // Best effort — don't mask the original error
      }

      logger.error({ message: 'Email failed', emailId: msg.emailId, error: String(err) })
      throw err
    } finally {
      span.end()
      // Flush spans belonging to the originating HTTP trace before the Worker exits.
      // The queue handler only auto-flushes its own traceId; cross-trace spans need
      // an explicit flush so they are exported and appear in the HTTP trace in Better Stack.
      if (remoteSpanCtx?.traceId) {
        await (tracer as any).forceFlush?.(remoteSpanCtx.traceId)
      }
    }
  })
}
