import { useEffect, useState } from 'react'
import { ArrowUpRight, CalendarClock, CarFront, MapPin, X } from 'lucide-react'
import { Button } from '../ui/Button.jsx'
import { formatPrice } from '../../lib/formatters.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAppData } from '../../context/AppDataContext.jsx'

function localDateValue() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 10)
}

export default function CarInquiryModal({ car, onClose }) {
  const { user } = useAuth()
  const { createInquiry, settings, content } = useAppData()
  const unit = settings.pricingUnit === 'trip' ? 'trip' : 'day'
  const [duration, setDuration] = useState('1')
  const [submitted, setSubmitted] = useState(false)
  const [emailDraft, setEmailDraft] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const estimatedCost = unit === 'trip' ? car.pricePerDay : car.pricePerDay * Math.max(1, Number(duration) || 1)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  async function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const pickupDate = form.get('pickupDate')
    const pickupTime = form.get('pickupTime')
    const days = Math.max(1, Number(form.get('duration')) || 1)
    const total = unit === 'trip' ? car.pricePerDay : car.pricePerDay * days
    const subject = encodeURIComponent(`EasyRide car inquiry: ${car.name}`)
    const body = encodeURIComponent([
      'Hello EasyRide,',
      '',
      `Vehicle: ${car.name} (${car.id})`,
      `Year / category: ${car.year} / ${car.category}`,
      `Rate per ${unit}: ${formatPrice(car.pricePerDay, settings.currency)}`,
      `Requested duration: ${days} day${days === 1 ? '' : 's'}`,
      `Estimated rental cost: ${formatPrice(total, settings.currency)}`,
      `Pickup / delivery location: ${form.get('location')}`,
      `Requested pickup: ${pickupDate} at ${pickupTime}`,
      '',
      `Name: ${form.get('name')}`,
      `Email: ${form.get('email')}`,
      `Phone: ${form.get('phone') || 'Not provided'}`,
      `Notes: ${form.get('notes') || 'None'}`,
      '',
      'Please confirm availability and the final rental cost.',
    ].join('\n'))
    const draft = `mailto:${encodeURIComponent(content.email || 'hello@easyride.example')}?subject=${subject}&body=${body}`

    setIsSubmitting(true)
    setSubmitError('')
    try {
      createInquiry({
        userId: user?.id || null,
        customerName: String(form.get('name')),
        customerEmail: String(form.get('email')),
        customerPhone: String(form.get('phone') || user?.phone || ''),
        carId: car.id,
        carName: car.name,
        carYear: car.year,
        carImage: car.image,
        dailyRate: car.pricePerDay,
        currency: settings.currency || 'ZAR',
        pricingUnit: unit,
        estimatedCost: total,
        location: String(form.get('location')),
        pickupDate: String(pickupDate),
        pickupTime: String(pickupTime),
        durationDays: days,
        notes: String(form.get('notes') || ''),
      })
      setEmailDraft(settings.inquiryNotifications ? draft : '')
      setSubmitted(true)
      if (settings.inquiryNotifications) window.location.href = draft
    } catch (error) {
      setSubmitError(error.message || 'We could not save this inquiry. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="car-inquiry-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="car-inquiry-dialog" role="dialog" aria-modal="true" aria-labelledby="inquiry-dialog-title">
        <div className="inquiry-dialog-header">
          <div>
            <p className="product-eyebrow product-eyebrow-dark"><span />EasyRide inquiry</p>
            <h2 id="inquiry-dialog-title">{submitted ? 'Your inquiry is ready' : 'Tell us about your trip'}</h2>
          </div>
          <button type="button" className="inquiry-close" aria-label="Close inquiry form" onClick={onClose}><X size={19} /></button>
        </div>

        {submitted ? (
          <div className="inquiry-confirmation">
            <div className="inquiry-confirmation-icon"><CarFront size={22} /></div>
            <h3>{settings.inquiryNotifications ? 'Email draft prepared' : 'Inquiry saved'}</h3>
            <p>{settings.inquiryNotifications ? 'Your inquiry is saved to your account history. Your email app should open with the details included; review and send it to contact EasyRide.' : 'Your inquiry is saved to your account history and the EasyRide team can review it in the admin dashboard.'}</p>
            <div className="inquiry-confirmation-actions">
              {settings.inquiryNotifications && <Button variant="primary" asChild><a href={emailDraft}>Open email draft <ArrowUpRight size={15} /></a></Button>}
              <button type="button" className="inquiry-cancel" onClick={onClose}>Close</button>
            </div>
          </div>
        ) : (
          <>
            <div className="inquiry-car-summary">
              <span className="inquiry-car-icon"><CarFront size={18} /></span>
              <span className="inquiry-car-copy"><small>Selected vehicle · {car.year} · ID {car.id}</small><strong>{car.name}</strong></span>
              <span className="inquiry-car-rate"><strong>{formatPrice(car.pricePerDay, settings.currency)}</strong><small>/ {unit}</small></span>
            </div>

            <form className="inquiry-form" onSubmit={handleSubmit}>
              <div className="inquiry-section-label"><MapPin size={15} /><span>Where and when</span></div>
              <div className="inquiry-fields">
                <label className="inquiry-field inquiry-field-full" htmlFor="inquiry-location">
                  <span>Pickup / delivery location</span>
                  <input id="inquiry-location" name="location" type="text" placeholder="Suburb, city, or delivery address" autoComplete="street-address" defaultValue={user?.preferredPickupLocation || ''} autoFocus required />
                </label>
                <label className="inquiry-field" htmlFor="inquiry-pickup-date">
                  <span>Pickup date</span>
                  <input id="inquiry-pickup-date" name="pickupDate" type="date" min={localDateValue()} defaultValue={localDateValue()} required />
                </label>
                <label className="inquiry-field" htmlFor="inquiry-pickup-time">
                  <span>Pickup time</span>
                  <input id="inquiry-pickup-time" name="pickupTime" type="time" defaultValue="09:00" required />
                </label>
                <label className="inquiry-field" htmlFor="inquiry-duration">
                  <span>Rental duration</span>
                  <span className="inquiry-input-suffix"><input id="inquiry-duration" name="duration" type="number" min="1" max="90" step="1" value={duration} onChange={(event) => setDuration(event.target.value)} required /><span>days</span></span>
                </label>
                <div className="inquiry-cost-preview" aria-live="polite">
                  <span><small>Estimated rental cost</small><strong>{formatPrice(estimatedCost, settings.currency)}</strong></span>
                  <small>{unit === 'trip' ? `${formatPrice(car.pricePerDay, settings.currency)} × 1 trip` : `${formatPrice(car.pricePerDay, settings.currency)} × ${Math.max(1, Number(duration) || 1)} day${Number(duration) === 1 ? '' : 's'}`}</small>
                </div>
              </div>

              <div className="inquiry-section-label inquiry-contact-label"><CalendarClock size={15} /><span>Your contact details</span></div>
              <div className="inquiry-fields">
                <label className="inquiry-field" htmlFor="inquiry-name">
                  <span>Name</span>
                  <input id="inquiry-name" name="name" type="text" autoComplete="name" placeholder="Your name" defaultValue={user?.fullName || ''} required />
                </label>
                <label className="inquiry-field" htmlFor="inquiry-email">
                  <span>Email</span>
                  <input id="inquiry-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" defaultValue={user?.email || ''} required />
                </label>
                <label className="inquiry-field inquiry-field-full" htmlFor="inquiry-phone">
                  <span>Phone <small>(optional)</small></span>
                  <input id="inquiry-phone" name="phone" type="tel" autoComplete="tel" placeholder="Your phone number" defaultValue={user?.phone || ''} />
                </label>
                <label className="inquiry-field inquiry-field-full" htmlFor="inquiry-notes">
                  <span>Notes <small>(optional)</small></span>
                  <textarea id="inquiry-notes" name="notes" rows="3" placeholder="Anything else we should know?" />
                </label>
              </div>

              <p className="inquiry-estimate-note">Estimate uses the listed rate per {unit}. EasyRide will confirm availability and the final cost.</p>
              {submitError && <p className="login-message error" role="alert">{submitError}</p>}
              <Button type="submit" className="inquiry-submit" disabled={isSubmitting}>{isSubmitting ? 'Saving inquiry...' : settings.inquiryNotifications ? 'Continue to Email' : 'Save Inquiry'} <ArrowUpRight size={16} /></Button>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
