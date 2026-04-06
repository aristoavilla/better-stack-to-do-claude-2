import { Hono } from 'hono'
import { register, login } from '../controllers/auth.controller'
import { sendOtp, verifyOtp } from '../controllers/auth.otp.controller'
import type { Env } from '../types'

const auth = new Hono<{ Bindings: Env }>()

auth.post('/register', register)
auth.post('/login', login)
auth.post('/otp/send', sendOtp)
auth.post('/otp/verify', verifyOtp)

export default auth
