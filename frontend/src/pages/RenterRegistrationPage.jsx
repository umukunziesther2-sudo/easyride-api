import { useState } from 'react'
import { ArrowLeft, ArrowUpRight, CarFront, Eye, EyeOff, Mail, Phone, UserRound } from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { authValidation } from '../lib/authValidation.js'

export default function RenterRegistrationPage() {
  const { registerRenter } = useAuth()
  const [fields, setFields] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateField(event) {
    const { name, value } = event.target
    setFields((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
  }

  async function submit(event) {
    event.preventDefault()
    const nextErrors = {}
    if (fields.fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.'
    if (!authValidation.email.test(fields.email.trim())) nextErrors.email = 'Enter a valid email address.'
    if (fields.phone.trim() && fields.phone.replace(/\D/g, '').length < 7) nextErrors.phone = 'Enter a valid phone number or leave it empty.'
    if (fields.password.length < 8) nextErrors.password = 'Use at least 8 characters.'
    if (fields.password !== fields.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return }

    setIsSubmitting(true)
    setErrors({})
    try {
      await registerRenter({
        fullName: fields.fullName.trim(),
        email: fields.email.trim(),
        phone: fields.phone.trim(),
        password: fields.password,
      })
      window.location.replace('/renter')
    } catch (error) {
      setErrors({ form: error.message || 'Your renter account could not be created. Please try again.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  return <main className="renter-register-page page-frame">
    <a className="renter-register-back" href="/cars"><ArrowLeft size={14} /> Back to Find a Car</a>
    <section className="renter-register-card">
      <span className="renter-register-mark"><CarFront size={20} /></span>
      <p className="product-eyebrow product-eyebrow-dark"><span />EasyRide vehicle owners</p>
      <h1>Create your renter account</h1>
      <p className="renter-register-intro">List your car, review booking requests, and manage your transactions in one place.</p>
      <form className="renter-register-form" onSubmit={submit} noValidate>
        <label htmlFor="renter-full-name"><span>Full name</span><span className={`renter-register-input${errors.fullName ? ' has-error' : ''}`}><UserRound size={16} /><input id="renter-full-name" name="fullName" autoComplete="name" placeholder="Your full name" value={fields.fullName} onChange={updateField} aria-invalid={Boolean(errors.fullName)} /></span>{errors.fullName && <small className="renter-register-error">{errors.fullName}</small>}</label>
        <label htmlFor="renter-email"><span>Email address</span><span className={`renter-register-input${errors.email ? ' has-error' : ''}`}><Mail size={16} /><input id="renter-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={fields.email} onChange={updateField} aria-invalid={Boolean(errors.email)} /></span>{errors.email && <small className="renter-register-error">{errors.email}</small>}</label>
        <label htmlFor="renter-phone"><span>Phone number <small>(optional)</small></span><span className={`renter-register-input${errors.phone ? ' has-error' : ''}`}><Phone size={16} /><input id="renter-phone" name="phone" type="tel" autoComplete="tel" placeholder="Your phone number" value={fields.phone} onChange={updateField} aria-invalid={Boolean(errors.phone)} /></span>{errors.phone && <small className="renter-register-error">{errors.phone}</small>}</label>
        <label htmlFor="renter-password"><span>Password</span><span className={`renter-register-input${errors.password ? ' has-error' : ''}`}><input id="renter-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters" value={fields.password} onChange={updateField} aria-invalid={Boolean(errors.password)} /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span>{errors.password && <small className="renter-register-error">{errors.password}</small>}</label>
        <label htmlFor="renter-confirm-password"><span>Confirm password</span><span className={`renter-register-input${errors.confirmPassword ? ' has-error' : ''}`}><input id="renter-confirm-password" name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your password" value={fields.confirmPassword} onChange={updateField} aria-invalid={Boolean(errors.confirmPassword)} /><button type="button" aria-label={showConfirmPassword ? 'Hide password' : 'Show password'} onClick={() => setShowConfirmPassword((shown) => !shown)}>{showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span>{errors.confirmPassword && <small className="renter-register-error">{errors.confirmPassword}</small>}</label>
        {errors.form && <p className="renter-register-form-error" role="alert">{errors.form}</p>}
        <Button type="submit" className="renter-register-submit" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Create Renter Account'} <ArrowUpRight size={16} /></Button>
      </form>
      <p className="renter-register-login">Already have an account? <a href="/#login">Log in</a></p>
    </section>
  </main>
}
