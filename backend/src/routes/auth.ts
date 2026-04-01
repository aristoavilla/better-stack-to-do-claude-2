import { Hono } from 'hono'
import { register, login } from '../controllers/auth.controller'
import type { Env } from '../types'

const auth = new Hono<{ Bindings: Env }>()

auth.post('/register', register)
auth.post('/login', login)

export default auth
