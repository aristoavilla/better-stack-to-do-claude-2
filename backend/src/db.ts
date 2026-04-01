import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { otelDrizzleLogger } from './observability/logger'
import type { Env } from './types'

export function createDb(env: Env) {
  return drizzle(neon(env.DATABASE_URL), { logger: otelDrizzleLogger })
}
