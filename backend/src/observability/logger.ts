import { trace } from '@opentelemetry/api'
import type { Env } from '../types'

export type Logger = ReturnType<typeof createLogger>

/**
 * Creates a structured logger that ships logs to Better Stack Logtail
 * via their HTTP ingest API. Each log entry is enriched with the active
 * traceId and spanId so you can correlate logs with traces in Better Stack.
 */
export function createLogger(env: Env) {
  const LOGTAIL_ENDPOINT = 'https://in.logtail.com/'
  const token = env.BETTER_STACK_SOURCE_TOKEN

  function enriched(fields: Record<string, unknown>) {
    const span = trace.getActiveSpan()
    const spanContext = span?.spanContext()
    return {
      ...fields,
      traceId:   spanContext?.traceId,
      spanId:    spanContext?.spanId,
      service:   env.OTEL_SERVICE_NAME,
      timestamp: new Date().toISOString(),
    }
  }

  function ship(level: string, fields: Record<string, unknown>) {
    const payload = { ...enriched(fields), level }
    // Fire-and-forget: don't await so logs never block the response path
    fetch(LOGTAIL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify([payload]),
    }).catch(() => {
      // Silently ignore log shipping failures — observability should never
      // crash the application
    })
  }

  return {
    info(fields: Record<string, unknown>)  { ship('info',  fields) },
    warn(fields: Record<string, unknown>)  { ship('warn',  fields) },
    error(fields: Record<string, unknown>) { ship('error', fields) },
    // No-op flush — fire-and-forget approach doesn't need explicit flushing
    flush(): Promise<void> { return Promise.resolve() },
  }
}
