import { trace } from '@opentelemetry/api'
import { markError } from '../observability/metrics'
import type { Context } from 'hono'

const STATUS_MAP: Record<string, number> = {
  'Task not found':     404,
  'Email already in use': 409,
  'Invalid credentials': 401,
  'Title is required':  400,
}

/**
 * Global Hono error handler.
 * - Marks the active OTel span as errored
 * - Returns { error, traceId } so clients can look up the trace in Better Stack
 */
export function errorMiddleware(err: Error, c: Context) {
  markError(err)

  const span = trace.getActiveSpan()
  const traceId = span?.spanContext().traceId

  const status = STATUS_MAP[err.message] ?? 500

  console.error(JSON.stringify({
    level: 'error',
    message: err.message,
    traceId,
    stack: err.stack,
  }))

  return c.json({ error: err.message, traceId }, status as any)
}
