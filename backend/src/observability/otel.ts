import { instrument, ResolveConfigFn } from '@microlabs/otel-cf-workers'
import type { Env } from '../types'

/**
 * OTel configuration for @microlabs/otel-cf-workers.
 * Exports spans to Better Stack via their OTLP HTTP endpoint.
 * The Bearer token authenticates to your Better Stack tracing source.
 */
export const resolveConfig: ResolveConfigFn = (env: Env) => {
  const serviceName = env.OTEL_SERVICE_NAME || 'traceable-todo-api'
  const hasRealEndpoint =
    env.OTEL_EXPORTER_OTLP_ENDPOINT?.startsWith('https://') &&
    !!env.BETTER_STACK_SOURCE_TOKEN

  if (!hasRealEndpoint) {
    // No valid OTLP endpoint — disable export (local dev / placeholder creds)
    return { spanProcessors: [], service: { name: serviceName } }
  }

  return {
    exporter: {
      url: `${env.OTEL_EXPORTER_OTLP_ENDPOINT}/v1/traces`,
      headers: { Authorization: `Bearer ${env.BETTER_STACK_SOURCE_TOKEN}` },
    },
    service: { name: serviceName },
  }
}

export { instrument }
