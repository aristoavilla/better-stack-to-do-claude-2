import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { routePath } from 'hono/route'
import { trace } from '@opentelemetry/api'
import { instrument, resolveConfig } from './observability/otel'
import { createLogger } from './observability/logger'
import { recordDuration, sendRequestMetrics } from './observability/metrics'
import { errorMiddleware } from './middlewares/error.middleware'
import authRoutes from './routes/auth'
import taskRoutes from './routes/tasks'
import { processQueueMessage } from './services/queue.consumer'
import { processEmailMessage } from './mail/mail.worker'
import type { Env } from './types'
import type { QueueMessage, EmailQueueMessage } from '@traceable/shared'

const app = new Hono<{ Bindings: Env }>()

// ── Middleware ──────────────────────────────────────────────────────────────

app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}))

// Name the active OTel span with method + matched route path (e.g. "GET /api/tasks/:id")
app.use('*', async (c, next) => {
  await next()
  const span = trace.getActiveSpan()
  if (span) {
    const route = routePath(c) ?? c.req.path
    span.updateName(`${c.req.method} ${route}`)
    span.setAttribute('http.route', route)
  }
})

// Request logging + duration tracking
app.use('*', async (c, next) => {
  const start = Date.now()
  const logger = createLogger(c.env, c.executionCtx)
  logger.info({ message: 'Request received', method: c.req.method, path: c.req.path })

  await next()

  const durationMs = recordDuration(start)
  sendRequestMetrics(c.env, c.executionCtx, {
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    durationMs,
  })
  logger.info({ message: 'Response sent', status: c.res.status })
})

// ── Routes ──────────────────────────────────────────────────────────────────

app.route('/api/auth', authRoutes)
app.route('/api/tasks', taskRoutes)

app.get('/health', (c) =>
  c.json({ status: 'ok', timestamp: new Date().toISOString(), service: c.env.OTEL_SERVICE_NAME })
)

// ── Error handler ───────────────────────────────────────────────────────────

app.onError(errorMiddleware)

// ── Worker export with OTel instrumentation ─────────────────────────────────
//
// instrument() wraps the worker handler with @microlabs/otel-cf-workers.
// This automatically:
//   - Creates a root span for every incoming HTTP request
//   - Propagates trace context from incoming headers
//   - Exports spans to Better Stack via OTLP
//
const worker = {
  fetch: app.fetch,

  async queue(
    batch: MessageBatch<QueueMessage | EmailQueueMessage>,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    const logger = createLogger(env, ctx)

    if (batch.queue === 'email-queue') {
      for (const message of batch.messages) {
        try {
          await processEmailMessage(message.body as EmailQueueMessage, env, logger)
          message.ack()
        } catch (err) {
          logger.error({ message: 'Email message failed, will retry', error: String(err) })
          message.retry()
        }
      }
    } else {
      for (const message of batch.messages) {
        try {
          await processQueueMessage(message.body as QueueMessage, logger)
          message.ack()
        } catch (err) {
          logger.error({ message: 'Message failed, will retry', error: String(err) })
          message.retry()
        }
      }
    }
  },
}

export default instrument(worker, resolveConfig)
