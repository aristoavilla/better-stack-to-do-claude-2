/**
 * Database seed script — inserts demo accounts if they don't already exist.
 *
 * Run with: cd backend && pnpm db:seed
 * Requires DATABASE_URL in environment.
 */
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { eq } from 'drizzle-orm'
import { users } from './models/schema'
import { hashPassword } from './utils/crypto'

const sql = neon(process.env.DATABASE_URL!)
const db = drizzle(sql)

const seeds = [
  { email: 'demo@traceable.app',  password: 'demo1234' },
  { email: 'admin@traceable.app', password: 'admin1234' },
]

;(async () => {
  for (const seed of seeds) {
    const existing = await db.select().from(users).where(eq(users.email, seed.email))
    if (existing.length === 0) {
      const hashed = await hashPassword(seed.password)
      await db.insert(users).values({ email: seed.email, password: hashed })
      console.log(`Created ${seed.email}`)
    } else {
      console.log(`Skipped ${seed.email} (already exists)`)
    }
  }

  console.log('Seed complete.')
  process.exit(0)
})()
