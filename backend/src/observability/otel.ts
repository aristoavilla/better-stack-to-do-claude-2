import { instrument, ResolveConfigFn } from '@microlabs/otel-cf-workers'
import type { Env } from '../types'

/**
 * OTel configuration for @microlabs/otel-cf-workers.
 * Exports spans to Better Stack via their OTLP HTTP endpoint.
 * The Bearer token authenticates to your Better Stack tracing source.
 */
export const resolveConfig: ResolveConfigFn = (env: Env) => ({
  exporter: {
    url: env.OTEL_EXPORTER_OTLP_ENDPOINT,
    headers: {
      Authorization: `Bearer ${env.BETTER_STACK_SOURCE_TOKEN}`,
    },
  },
  service: {
    name: env.OTEL_SERVICE_NAME || 'traceable-todo-api',
  },
})

export { instrument }
