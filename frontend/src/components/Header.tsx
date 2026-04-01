import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

export default function Header() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <header className="h-[52px] bg-surface border-b border-border1 flex items-center gap-4 px-6 flex-shrink-0">
      <div className="font-serif text-[18px] font-bold text-primary tracking-wide flex-1">
        ⬡ Traceable{' '}
        <span className="font-sans text-[13px] font-normal text-text2 ml-2">Tasks</span>
      </div>
      {user && (
        <div className="flex items-center gap-3 text-[12px] text-text2">
          <div className="w-7 h-7 rounded-full bg-gold flex items-center justify-center text-[11px] font-bold text-[#1a0f05]">
            {user.email[0].toUpperCase()}
          </div>
          <span className="hidden sm:inline">{user.email}</span>
          <button
            onClick={handleLogout}
            className="border border-border2 rounded-sm px-2.5 py-1 text-[11px] hover:border-primary hover:text-primary transition-all duration-150"
          >
            Sign out
          </button>
        </div>
      )}
    </header>
  )
}
