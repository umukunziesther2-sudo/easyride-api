import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, CalendarDays, CarFront, Clock3, MapPin, UserRound } from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { authValidation } from '../lib/authValidation.js'
import { formatPrice } from '../lib/formatters.js'
import { getMyBookings } from '../lib/bookingApi.js'

function formatDate(value) {
  if (!value) return 'Not provided'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not provided' : date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

function HistoryCard({ inquiry }) {
  const statusClass = inquiry.status.toLowerCase().replace(/\s+/g, '-')
  const isContact = inquiry.type === 'contact'
  return (
    <article className="history-card">
      {inquiry.carImage ? <img className="history-car-image" src={inquiry.carImage} alt={inquiry.carName} /> : <div className="history-car-placeholder"><CarFront size={28} /></div>}
      <div className="history-card-main">
        <div className="history-card-heading">
          <div><p>{isContact ? 'Contact message' : `Inquiry ${inquiry.id.split('_').at(-1).slice(0, 7)}`}</p><h3>{inquiry.carName}</h3></div>
          <span className={`status-badge status-${statusClass}`}>{inquiry.status}</span>
        </div>
        <div className="history-details-grid">
          <span><MapPin size={14} />{inquiry.location || 'Location to be confirmed'}</span>
          <span><CalendarDays size={14} />{inquiry.pickupDate ? `${formatDate(inquiry.pickupDate)} · ${inquiry.pickupTime || ''}` : 'Timing by arrangement'}</span>
          <span><Clock3 size={14} />{inquiry.durationDays ? `${inquiry.durationDays} day${inquiry.durationDays === 1 ? '' : 's'}` : 'Duration not set'}</span>
          <span><CarFront size={14} />Submitted {formatDate(inquiry.submittedAt)}</span>
        </div>
        {isContact && inquiry.notes && <p className="history-contact-message">{inquiry.notes}</p>}
        <div className="history-card-cost"><span>Estimated total</span><strong>{inquiry.estimatedCost ? formatPrice(inquiry.estimatedCost, inquiry.currency) : 'To be confirmed'}</strong></div>
      </div>
    </article>
  )
}

export default function AccountPage() {
  const { user, updateProfile } = useAuth()
  const [serverBookings, setServerBookings] = useState([])
  const [historyError, setHistoryError] = useState('')
  const [activeTab, setActiveTab] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'history' ? 'history' : 'profile')
  const [fields, setFields] = useState({
    fullName: user.fullName || '',
    email: user.email || '',
    phone: user.phone || '',
    preferredPickupLocation: user.preferredPickupLocation || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let active = true
    getMyBookings().then((bookings) => {
      if (active) { setServerBookings(bookings); setHistoryError('') }
    }).catch((error) => {
      if (active) setHistoryError(error.message || 'Your request history could not be loaded.')
    })
    return () => { active = false }
  }, [])
  const userInquiries = useMemo(() => {
    return [...serverBookings].sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0))
  }, [serverBookings])

  function updateField(event) {
    const { name, value } = event.target
    setFields((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setFeedback(null)
  }

  async function saveProfile(event) {
    event.preventDefault()
    const nextErrors = {}
    if (fields.fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.'
    if (!authValidation.email.test(fields.email.trim())) nextErrors.email = 'Enter a valid email address.'
    if (fields.phone.trim() && fields.phone.replace(/\D/g, '').length < 7) nextErrors.phone = 'Enter a valid phone number or leave this field empty.'
    if (fields.newPassword.length > 0 && fields.newPassword.length < 8) nextErrors.newPassword = 'Use at least 8 characters.'
    if ((fields.newPassword || fields.confirmPassword) && fields.newPassword !== fields.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'
    if (fields.newPassword && !fields.currentPassword) nextErrors.currentPassword = 'Enter your current password to change it.'
    setErrors(nextErrors)
    setFeedback(null)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    try {
      const updated = await updateProfile(fields)
      setFields((current) => ({ ...current, ...updated, currentPassword: '', newPassword: '', confirmPassword: '' }))
      setFeedback({ type: 'success', text: 'Your profile has been saved.' })
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'Your profile could not be saved.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="account-page page-frame">
      <header className="account-page-heading">
        <div><p className="product-eyebrow product-eyebrow-dark"><span />EasyRide account</p><h1>My Account</h1><p>Manage your details and keep track of your journeys.</p></div>
        <span className="account-user-mark"><UserRound size={21} />{user.fullName}</span>
      </header>

      <div className="account-tabs" role="tablist" aria-label="Account sections">
        <button type="button" role="tab" aria-selected={activeTab === 'profile'} className={activeTab === 'profile' ? 'is-active' : ''} onClick={() => setActiveTab('profile')}>Profile</button>
        <button type="button" role="tab" aria-selected={activeTab === 'history'} className={activeTab === 'history' ? 'is-active' : ''} onClick={() => setActiveTab('history')}>Inquiry & Booking History <span>{userInquiries.length}</span></button>
      </div>

      {activeTab === 'profile' ? (
        <section className="account-panel" role="tabpanel">
          <div className="account-panel-heading"><div><h2>Profile details</h2><p>Your information is saved securely to your EasyRide account.</p></div><span className="role-pill">{user.role}</span></div>
          <form className="account-profile-form" onSubmit={saveProfile} noValidate>
            <label className="account-field"><span>Full Name</span><input name="fullName" autoComplete="name" value={fields.fullName} onChange={updateField} aria-invalid={Boolean(errors.fullName)} />{errors.fullName && <small className="field-error">{errors.fullName}</small>}</label>
            <label className="account-field"><span>Email</span><input name="email" type="email" autoComplete="email" value={fields.email} onChange={updateField} aria-invalid={Boolean(errors.email)} />{errors.email && <small className="field-error">{errors.email}</small>}</label>
            <label className="account-field"><span>Phone Number <small>(optional)</small></span><input name="phone" type="tel" autoComplete="tel" value={fields.phone} onChange={updateField} aria-invalid={Boolean(errors.phone)} />{errors.phone && <small className="field-error">{errors.phone}</small>}</label>
            <label className="account-field"><span>Preferred Pickup Location</span><input name="preferredPickupLocation" autoComplete="street-address" placeholder="Suburb, city, or address" value={fields.preferredPickupLocation} onChange={updateField} /></label>
            <div className="account-password-section"><h3>Change password</h3><p>Leave password fields blank to keep your current password.</p></div>
            <label className="account-field"><span>Current Password</span><input name="currentPassword" type="password" autoComplete="current-password" value={fields.currentPassword} onChange={updateField} aria-invalid={Boolean(errors.currentPassword)} />{errors.currentPassword && <small className="field-error">{errors.currentPassword}</small>}</label>
            <label className="account-field"><span>New Password</span><input name="newPassword" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={fields.newPassword} onChange={updateField} aria-invalid={Boolean(errors.newPassword)} />{errors.newPassword && <small className="field-error">{errors.newPassword}</small>}</label>
            <label className="account-field"><span>Confirm New Password</span><input name="confirmPassword" type="password" autoComplete="new-password" value={fields.confirmPassword} onChange={updateField} aria-invalid={Boolean(errors.confirmPassword)} />{errors.confirmPassword && <small className="field-error">{errors.confirmPassword}</small>}</label>
            <div className="account-save-row">
              {feedback && <p className={`account-feedback ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.text}</p>}
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Profile'} <ArrowUpRight size={15} /></Button>
            </div>
          </form>
        </section>
      ) : (
        <section className="account-history" role="tabpanel">
          <div className="account-panel-heading"><div><h2>Your inquiries and bookings</h2><p>Updates from EasyRide will appear with each request.</p></div></div>
          {historyError && <p className="account-feedback error" role="alert">{historyError}</p>}
          {userInquiries.length ? (
            <div className="history-list">{userInquiries.map((inquiry) => <HistoryCard inquiry={inquiry} key={inquiry.id} />)}</div>
          ) : (
            <div className="account-empty-state"><span><CarFront size={21} /></span><h3>No inquiries yet</h3><p>When you inquire about a car, your request and pickup details will appear here.</p><Button asChild><a href="/cars">Find a Car <ArrowUpRight size={15} /></a></Button></div>
          )}
        </section>
      )}
    </main>
  )
}
