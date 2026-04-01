import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const DEMO = { email: 'demo@traceable.app', password: 'demo1234' }

export default function LoginPage() {
  const { login } = useAuth()
  const navigate  = useNavigate()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await login(email, password)
      navigate('/tasks')
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }

  const labelCls = 'block text-[11px] font-semibold tracking-widest uppercase text-text2 mb-1.5'
  const inputCls = 'w-full bg-surface2 border border-border1 rounded-sm px-3 py-2.5 text-text1 text-[13px] outline-none focus:border-primary transition-colors duration-150 mb-4'

  return (
    <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(ellipse_at_50%_0%,#2a1a0e_0%,#12100e_70%)] p-4">
      <div className="bg-surface border border-border1 rounded p-10 w-full max-w-[380px] shadow-[0_24px_64px_rgba(0,0,0,.6)]">
        <p className="font-serif text-[22px] font-bold text-primary tracking-wide mb-1">⬡ Traceable</p>
        <p className="text-[12px] text-text2 tracking-wide mb-8">Observability-first task management</p>

        <form onSubmit={handleSubmit}>
          <label className={labelCls}>Email</label>
          <input
            className={inputCls}
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoFocus
          />

          <label className={labelCls}>Password</label>
          <input
            className={inputCls}
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
          />

          {error && <p className="text-red-400 text-xs mb-3 -mt-2">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-[#1a0f05] font-semibold text-[13px] py-2.5 rounded-sm hover:bg-primary-h transition-all duration-150 disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {/* Demo credentials */}
        <div className="mt-5 p-3 bg-primary/[.06] border border-primary/20 rounded-sm">
          <p className="text-[11px] font-semibold text-primary tracking-widest uppercase mb-2">Demo Account</p>
          <div className="text-[12px] text-text2 flex justify-between mb-1">
            <span>Email</span>
            <span className="text-text1 font-mono">{DEMO.email}</span>
          </div>
          <div className="text-[12px] text-text2 flex justify-between mb-3">
            <span>Password</span>
            <span className="text-text1 font-mono">{DEMO.password}</span>
          </div>
          <button
            type="button"
            onClick={() => { setEmail(DEMO.email); setPassword(DEMO.password) }}
            className="w-full border border-border2 rounded-sm text-text2 text-[11px] py-1.5 hover:border-primary hover:text-primary transition-all duration-150"
          >
            ↳ Use demo credentials
          </button>
        </div>

        <p className="text-center text-[12px] text-text2 mt-4">
          No account?{' '}
          <Link to="/register" className="text-primary hover:text-primary-h transition-colors">
            Register
          </Link>
        </p>
      </div>
    </div>
  )
}
