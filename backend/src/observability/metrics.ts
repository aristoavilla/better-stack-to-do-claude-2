import { trace, SpanStatusCode } from '@opentelemetry/api'
import type { Env } from '../types'

/** Records request duration as a span attribute. Call with the start timestamp. */
export function recordDuration(startMs: number): number {
  const duration = Date.now() - startMs
  const span = trace.getActiveSpan()
  span?.setAttribute('http.duration_ms', duration)
  return duration
}

/** Marks the active span as errored and attaches the error message. */
export function markError(error: unknown) {
  const span = trace.getActiveSpan()
  span?.setStatus({ code: SpanStatusCode.ERROR, message: String(error) })
  span?.setAttribute('error', true)
  span?.setAttribute('error.message', String(error))
}

/**
 * Sends HTTP request metrics to Better Stack via the OTLP metrics endpoint.
 * Records request duration (gauge) and request count (sum).
 * Registered with ctx.waitUntil so it doesn't block the response.
 */
export function sendRequestMetrics(
  env: Env,
  ctx: ExecutionContext,
  data: { method: string; path: string; status: number; durationMs: number }
) {
  const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT
  const token = env.BETTER_STACK_SOURCE_TOKEN
  if (!endpoint || !token) return

  const timeUnixNano = String(Date.now() * 1_000_000)
  const serviceName = env.OTEL_SERVICE_NAME || 'traceable-todo-api'
  const attrs = [
    { key: 'http.method',  value: { stringValue: data.method } },
    { key: 'http.route',   value: { stringValue: data.path } },
    { key: 'http.status_code', value: { intValue: data.status } },
  ]

  const body = {
    resourceMetrics: [{
      resource: {
        attributes: [
          { key: 'service.name', value: { stringValue: serviceName } },
        ],
      },
      scopeMetrics: [{
        metrics: [
          {
            name: 'http.request.duration',
            unit: 'ms',
            gauge: {
              dataPoints: [{ attributes: attrs, timeUnixNano, asDouble: data.durationMs }],
            },
          },
          {
            name: 'http.requests',
            unit: '1',
            sum: {
              dataPoints: [{ attributes: attrs, timeUnixNano, asInt: 1 }],
              aggregationTemporality: 2, // AGGREGATION_TEMPORALITY_CUMULATIVE
              isMonotonic: true,
            },
          },
        ],
      }],
    }],
  }

  const promise = fetch(`${endpoint}/v1/metrics`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  }).catch(() => {})

  ctx.waitUntil(promise)
}
