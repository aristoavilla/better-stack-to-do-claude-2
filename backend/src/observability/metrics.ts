import { trace, SpanStatusCode } from '@opentelemetry/api'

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
