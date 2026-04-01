import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 6) { setError('Password must be at least 6 characters'); return }
    setLoading(true)
    setError('')
    try {
      await register(email, password)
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
        <p className="text-[12px] text-text2 tracking-wide mb-8">Create your account</p>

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
            placeholder="Min. 6 characters"
          />

          {error && <p className="text-red-400 text-xs mb-3 -mt-2">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-[#1a0f05] font-semibold text-[13px] py-2.5 rounded-sm hover:bg-primary-h transition-all duration-150 disabled:opacity-60"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-[12px] text-text2 mt-4">
          Have an account?{' '}
          <Link to="/login" className="text-primary hover:text-primary-h transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
