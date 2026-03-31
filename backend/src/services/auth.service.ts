import { eq } from 'drizzle-orm'
import { sign } from 'hono/jwt'
import { users } from '../models/schema'
import { hashPassword, verifyPassword } from '../utils/crypto'
import type { AuthResponse } from '@traceable/shared'

type Db = { select: Function; insert: Function }
type Logger = { info: Function; error: Function; warn: Function }

export class AuthService {
  constructor(
    private db: Db,
    private jwtSecret: string,
    private logger: Logger
  ) {}

  async register(email: string, password: string): Promise<AuthResponse> {
    const existing = await (this.db as any)
      .select()
      .from(users)
      .where(eq(users.email, email))

    if (existing.length > 0) {
      throw new Error('Email already in use')
    }

    const hashed = await hashPassword(password)

    const [user] = await (this.db as any)
      .insert(users)
      .values({ email, password: hashed })
      .returning()

    const token = await sign(
      { sub: user.id, email: user.email, exp: Math.floor(Date.now() / 1000) + 86400 },
      this.jwtSecret
    )

    this.logger.info({ message: 'User registered', userId: user.id })

    return {
      token,
      user: { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() },
    }
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const [user] = await (this.db as any)
      .select()
      .from(users)
      .where(eq(users.email, email))

    if (!user) {
      throw new Error('Invalid credentials')
    }

    const valid = await verifyPassword(password, user.password)
    if (!valid) {
      throw new Error('Invalid credentials')
    }

    const token = await sign(
      { sub: user.id, email: user.email, exp: Math.floor(Date.now() / 1000) + 86400 },
      this.jwtSecret
    )

    this.logger.info({ message: 'User logged in', userId: user.id })

    return {
      token,
      user: { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() },
    }
  }
}
