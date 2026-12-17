import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound, X } from 'lucide-react'
import { Button } from '../ui/Button.jsx'
import { authValidation } from '../../lib/authValidation.js'
import { useAuth } from '../../context/AuthContext.jsx'

const emptyFields = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
}

function FieldError({ id, children }) {
  if (!children) return null
  return <span className="login-field-error" id={id} role="alert">{children}</span>
}

function getLoginErrors(fields) {
  const errors = {}
  if (!authValidation.email.test(fields.email.trim())) errors.email = 'Enter a valid email address.'
  if (!fields.password) errors.password = 'Enter your password.'
  return errors
}

function getRegisterErrors(fields) {
  const errors = {}
  if (fields.fullName.trim().length < 2) errors.fullName = 'Enter your full name.'
  if (!authValidation.email.test(fields.email.trim())) errors.email = 'Enter a valid email address.'
  if (fields.phone.trim() && fields.phone.replace(/\D/g, '').length < 7) errors.phone = 'Enter a valid phone number or leave this field empty.'
  if (fields.password.length < 8) errors.password = 'Password must be at least 8 characters.'
  if (fields.confirmPassword !== fields.password) errors.confirmPassword = 'Passwords do not match.'
  return errors
}

function getResetErrors(fields) {
  const errors = {}
  if (!authValidation.email.test(fields.email.trim())) errors.email = 'Enter a valid email address.'
  if (fields.password.length < 8) errors.password = 'Password must be at least 8 characters.'
  if (fields.confirmPassword !== fields.password) errors.confirmPassword = 'Passwords do not match.'
  return errors
}

export default function LoginModal({ isOpen, onClose }) {
  const { login, register, resetPassword } = useAuth()
  const [isMounted, setIsMounted] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const [view, setView] = useState('login')
  const [fields, setFields] = useState(emptyFields)
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const dialogRef = useRef(null)

  useEffect(() => {
    let frame
    let timer

    if (isOpen) {
      setIsMounted(true)
      frame = window.requestAnimationFrame(() => setIsVisible(true))
    } else {
      setIsVisible(false)
      timer = window.setTimeout(() => {
        setIsMounted(false)
        setView('login')
        setFields(emptyFields)
        setErrors({})
        setFeedback(null)
        setShowPassword(false)
      }, 280)
    }

    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen || !isMounted) return undefined

    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.querySelector('input')?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = [...dialogRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href]')]
        if (!focusable.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [isOpen, isMounted, onClose])

  if (!isMounted) return null

  function changeView(nextView) {
    setView(nextView)
    setErrors({})
    setFeedback(null)
    setShowPassword(false)
    setFields((current) => ({ ...current, password: '', confirmPassword: '' }))
  }

  function updateField(name) {
    return (event) => {
      const value = event.target.value
      setFields((current) => ({ ...current, [name]: value }))
      setErrors((current) => ({ ...current, [name]: undefined }))
      setFeedback(null)
    }
  }

  async function handleLogin(event) {
    event.preventDefault()
    const nextErrors = getLoginErrors(fields)
    setErrors(nextErrors)
    setFeedback(null)
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      const profile = await login({ email: fields.email, password: fields.password })
      onClose()
      if (profile.role === 'admin') window.location.assign('/admin')
      else if (profile.role === 'renter') window.location.assign('/renter')
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'Unable to log in. Please try again.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleRegister(event) {
    event.preventDefault()
    const nextErrors = getRegisterErrors(fields)
    setErrors(nextErrors)
    setFeedback(null)
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await register(fields)
      onClose()
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'Unable to create your account. Please try again.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handlePasswordReset(event) {
    event.preventDefault()
    const nextErrors = getResetErrors(fields)
    setErrors(nextErrors)
    setFeedback(null)
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await resetPassword({ email: fields.email, password: fields.password })
      setView('login')
      setFields((current) => ({ ...current, password: '', confirmPassword: '' }))
      setErrors({})
      setFeedback({ type: 'success', text: 'If the account is eligible for a reset, instructions will be sent to the email address.' })
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'Unable to reset the password. Please try again.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const titles = {
    login: ['Welcome Back!', 'Login to continue your journey with EasyRide.'],
    register: ['Create Your Account', 'Join EasyRide and make every journey yours.'],
    reset: ['Reset Your Password', 'Get help restoring access to your EasyRide account.'],
  }
  const [title, subtitle] = titles[view]

  const modal = (
    <div
      className={`login-overlay${isVisible ? ' is-visible' : ''}`}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      aria-hidden={!isOpen}
    >
      <section className="login-card" role="dialog" aria-modal="true" aria-labelledby="login-title" ref={dialogRef}>
        <button className="login-close" type="button" aria-label="Close login modal" onClick={onClose}>
          <X size={19} strokeWidth={1.8} />
        </button>

        <div className="login-heading">
          <span className="login-brand-mark" aria-hidden="true"><span /></span>
          <h2 id="login-title">{title}</h2>
          <p>{subtitle}</p>
        </div>

        {view === 'login' && (
          <form className="login-form" noValidate onSubmit={handleLogin}>
            <label className="login-field" htmlFor="login-email">
              <span>Email</span>
              <span className={`login-input-wrap${errors.email ? ' has-error' : ''}`}>
                <Mail size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="login-email" name="email" type="email" autoComplete="username" placeholder="you@example.com" value={fields.email} onChange={updateField('email')} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'login-email-error' : undefined} />
              </span>
              <FieldError id="login-email-error">{errors.email}</FieldError>
            </label>

            <label className="login-field" htmlFor="login-password">
              <span className="login-password-label">
                <span>Password</span>
                <button className="login-text-link" type="button" onClick={() => changeView('reset')}>Forgot Password?</button>
              </span>
              <span className={`login-input-wrap${errors.password ? ' has-error' : ''}`}>
                <LockKeyhole size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={fields.password} onChange={updateField('password')} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'login-password-error' : undefined} />
                <button className="password-visibility" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
              <FieldError id="login-password-error">{errors.password}</FieldError>
            </label>

            {feedback && <p className={`login-message ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.text}</p>}
            <Button type="submit" className="login-submit" disabled={isSubmitting}>{isSubmitting ? 'Logging in…' : 'Login'}</Button>
            <p className="login-register">Don't have an account? <button className="login-text-link" type="button" onClick={() => changeView('register')}>Register</button></p>
            <p className="login-register renter-register-prompt">Listing your car? <a href="/renter/register">Create a renter account</a></p>
          </form>
        )}

        {view === 'register' && (
          <form className="login-form" noValidate onSubmit={handleRegister}>
            <label className="login-field" htmlFor="register-name">
              <span>Full Name</span>
              <span className={`login-input-wrap${errors.fullName ? ' has-error' : ''}`}>
                <UserRound size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="register-name" name="fullName" type="text" autoComplete="name" placeholder="Your full name" value={fields.fullName} onChange={updateField('fullName')} aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? 'register-name-error' : undefined} />
              </span>
              <FieldError id="register-name-error">{errors.fullName}</FieldError>
            </label>
            <label className="login-field" htmlFor="register-email">
              <span>Email</span>
              <span className={`login-input-wrap${errors.email ? ' has-error' : ''}`}>
                <Mail size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="register-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={fields.email} onChange={updateField('email')} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'register-email-error' : undefined} />
              </span>
              <FieldError id="register-email-error">{errors.email}</FieldError>
            </label>
            <label className="login-field" htmlFor="register-phone">
              <span>Phone Number <small>(optional)</small></span>
              <span className={`login-input-wrap${errors.phone ? ' has-error' : ''}`}>
                <Phone size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="register-phone" name="phone" type="tel" autoComplete="tel" placeholder="Your phone number" value={fields.phone} onChange={updateField('phone')} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'register-phone-error' : undefined} />
              </span>
              <FieldError id="register-phone-error">{errors.phone}</FieldError>
            </label>
            <label className="login-field" htmlFor="register-password">
              <span>Password</span>
              <span className={`login-input-wrap${errors.password ? ' has-error' : ''}`}>
                <LockKeyhole size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="register-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters" value={fields.password} onChange={updateField('password')} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'register-password-error' : undefined} />
                <button className="password-visibility" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
              <FieldError id="register-password-error">{errors.password}</FieldError>
            </label>
            <label className="login-field" htmlFor="register-confirm-password">
              <span>Confirm Password</span>
              <span className={`login-input-wrap${errors.confirmPassword ? ' has-error' : ''}`}>
                <LockKeyhole size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="register-confirm-password" name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your password" value={fields.confirmPassword} onChange={updateField('confirmPassword')} aria-invalid={Boolean(errors.confirmPassword)} aria-describedby={errors.confirmPassword ? 'register-confirm-error' : undefined} />
              </span>
              <FieldError id="register-confirm-error">{errors.confirmPassword}</FieldError>
            </label>

            {feedback && <p className={`login-message ${feedback.type}`} role="alert">{feedback.text}</p>}
            <Button type="submit" className="login-submit" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Create Account'}</Button>
            <p className="login-register">Already have an account? <button className="login-text-link" type="button" onClick={() => changeView('login')}>Login</button></p>
          </form>
        )}

        {view === 'reset' && (
          <form className="login-form" noValidate onSubmit={handlePasswordReset}>
            <p className="login-reset-note">Password reset is not available until verified email delivery is configured. Please contact EasyRide support for help accessing your account.</p>
            <label className="login-field" htmlFor="reset-email">
              <span>Email</span>
              <span className={`login-input-wrap${errors.email ? ' has-error' : ''}`}>
                <Mail size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="reset-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={fields.email} onChange={updateField('email')} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'reset-email-error' : undefined} />
              </span>
              <FieldError id="reset-email-error">{errors.email}</FieldError>
            </label>
            <label className="login-field" htmlFor="reset-password">
              <span>New Password</span>
              <span className={`login-input-wrap${errors.password ? ' has-error' : ''}`}>
                <LockKeyhole size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="reset-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters" value={fields.password} onChange={updateField('password')} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'reset-password-error' : undefined} />
                <button className="password-visibility" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
              <FieldError id="reset-password-error">{errors.password}</FieldError>
            </label>
            <label className="login-field" htmlFor="reset-confirm-password">
              <span>Confirm New Password</span>
              <span className={`login-input-wrap${errors.confirmPassword ? ' has-error' : ''}`}>
                <LockKeyhole size={17} strokeWidth={1.7} aria-hidden="true" />
                <input id="reset-confirm-password" name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your new password" value={fields.confirmPassword} onChange={updateField('confirmPassword')} aria-invalid={Boolean(errors.confirmPassword)} aria-describedby={errors.confirmPassword ? 'reset-confirm-error' : undefined} />
              </span>
              <FieldError id="reset-confirm-error">{errors.confirmPassword}</FieldError>
            </label>
            {feedback && <p className={`login-message ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.text}</p>}
            <Button type="submit" className="login-submit" disabled={isSubmitting}>{isSubmitting ? 'Updating password…' : 'Reset Password'}</Button>
            <p className="login-register">Already have an account? <button className="login-text-link" type="button" onClick={() => changeView('login')}>Login</button></p>
          </form>
        )}
      </section>
    </div>
  )

  return createPortal(modal, document.body)
}
