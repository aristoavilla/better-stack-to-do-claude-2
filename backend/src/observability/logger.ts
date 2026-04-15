import { trace } from '@opentelemetry/api'
import type { Env } from '../types'

export type Logger = ReturnType<typeof createLogger>

/**
 * Records a SQL query on the active OTel span using standard db.* semantic
 * conventions. Call this right before (or after) executing each query.
 */
export function logSqlQuery(query: string, params?: unknown[]) {
  const span = trace.getActiveSpan()
  if (!span) return
  span.setAttribute('db.system', 'postgresql')
  span.setAttribute('db.statement', query)
  if (params?.length) {
    span.setAttribute('db.statement.parameters', JSON.stringify(params))
  }
}

/**
 * Drizzle-compatible logger that records every executed query on the active
 * OTel span. Pass as `logger` when calling drizzle():
 *
 *   const db = drizzle(sql, { logger: otelDrizzleLogger })
 */
export const otelDrizzleLogger = {
  logQuery(query: string, params: unknown[]) {
    logSqlQuery(query, params)
  },
}

/**
 * Creates a structured logger that ships logs to Better Stack via the OTLP
 * logs endpoint. Each log entry is correlated with the active trace/span IDs
 * so logs appear alongside traces in the same Better Stack source.
 */
export function createLogger(env: Env, ctx?: ExecutionContext) {
  const token = env.BETTER_STACK_SOURCE_TOKEN
  const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT
    ? `${env.OTEL_EXPORTER_OTLP_ENDPOINT}/v1/logs`
    : null
  const serviceName = env.OTEL_SERVICE_NAME || 'traceable-todo-api'

  function ship(level: string, fields: Record<string, unknown>) {
    if (!endpoint || !token) return

    const span = trace.getActiveSpan()
    const spanContext = span?.spanContext()
    const now = Date.now()

    // OTLP JSON log record format
    const body = {
      resourceLogs: [{
        resource: {
          attributes: [
            { key: 'service.name', value: { stringValue: serviceName } },
          ],
        },
        scopeLogs: [{
          logRecords: [{
            timeUnixNano: String(now * 1_000_000),
            severityText: level.toUpperCase(),
            body: { stringValue: JSON.stringify(fields) },
            traceId: spanContext?.traceId ?? '',
            spanId:  spanContext?.spanId  ?? '',
            attributes: Object.entries(fields).map(([k, v]) => ({
              key: k,
              value: { stringValue: String(v) },
            })),
          }],
        }],
      }],
    }

    const promise = fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    }).catch(() => {
      // Silently ignore log shipping failures — observability should never
      // crash the application
    })
    // Register with waitUntil so the CF runtime (and OTel library) can track
    // the fetch span to completion instead of leaving it dangling
    ctx?.waitUntil(promise)
  }

  return {
    info(fields: Record<string, unknown>)  { ship('info',  fields) },
    warn(fields: Record<string, unknown>)  { ship('warn',  fields) },
    error(fields: Record<string, unknown>) { ship('error', fields) },
    flush(): Promise<void> { return Promise.resolve() },
  }
}
