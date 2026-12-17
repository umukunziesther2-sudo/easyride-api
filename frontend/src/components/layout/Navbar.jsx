import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react'
import { Button } from '../ui/Button.jsx'
import LoginModal from '../auth/LoginModal.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

const links = [
  ['Home', '/#home'],
  ['Find a Car', '/cars'],
  ['About', '/#about'],
  ['Contact', '/#contact'],
]

function UserMenu({ user, onLogout, mobile = false }) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef(null)
  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

  useEffect(() => {
    function closeMenu(event) {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeMenu)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMenu)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  return (
    <div className={`user-menu${mobile ? ' mobile-user-menu' : ''}`} ref={menuRef}>
      <button className="profile-trigger" type="button" aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
        <span className="profile-avatar">{initials || <UserRound size={15} />}</span>
        <span className="profile-name">{user.fullName.split(/\s+/)[0]}</span>
        <ChevronDown size={14} className={isOpen ? 'profile-chevron is-open' : 'profile-chevron'} />
      </button>
      {isOpen && (
        <div className="profile-dropdown">
          <div className="profile-identity"><strong>{user.fullName}</strong><span>{user.email}</span></div>
          <a href="/account">My Profile</a>
          <a href="/account?tab=history">My History</a>
          {user.role === 'admin' && <a href="/admin">Admin Dashboard</a>}
          {user.role === 'renter' && <a href="/renter">Renter Dashboard</a>}
          <button className="logout-button" type="button" onClick={onLogout}><LogOut size={15} />Log out</button>
        </div>
      )}
    </div>
  )
}

export default function Navbar({ variant = 'overlay' }) {
  const [isOpen, setIsOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const closeLogin = useCallback(() => setLoginOpen(false), [])
  const { user, logout } = useAuth()

  function openLogin() {
    setIsOpen(false)
    setLoginOpen(true)
  }

  async function handleLogout() {
    setIsOpen(false)
    await logout()
  }

  useEffect(() => {
    if (window.location.hash === '#login') setLoginOpen(true)
  }, [])

  return (
    <header className={`site-header${variant === 'solid' ? ' site-header-solid' : ''}`}>
      <nav className="navigation page-frame" aria-label="Main navigation">
        <a className="brand" href="/#home" aria-label="EasyRide home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>easyride</span>
        </a>

        <div className={`nav-links${isOpen ? ' nav-links-open' : ''}`} id="primary-navigation">
          {links.map(([label, href]) => (
            <a key={label} href={href} onClick={() => setIsOpen(false)}>{label}</a>
          ))}
          {user ? (
            <UserMenu user={user} onLogout={handleLogout} mobile />
          ) : (
            <button className="login-trigger mobile-login-trigger" type="button" onClick={openLogin}>Login</button>
          )}
          <Button variant="light" asChild className="mobile-rent">
            <a href="/cars" onClick={() => setIsOpen(false)}>Rent a Car <ArrowUpRight size={15} /></a>
          </Button>
        </div>

        <div className="header-actions">
          {user ? <UserMenu user={user} onLogout={handleLogout} /> : <button className="login-trigger desktop-login-trigger" type="button" onClick={openLogin}>Login</button>}
          <Button variant="light" asChild className="desktop-rent">
            <a href="/cars">Rent a Car <ArrowUpRight size={15} /></a>
          </Button>
        </div>

        <button
          className="menu-toggle"
          type="button"
          aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isOpen}
          aria-controls="primary-navigation"
          onClick={() => setIsOpen((open) => !open)}
        >
          {isOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>
      <LoginModal isOpen={loginOpen} onClose={closeLogin} />
    </header>
  )
}
