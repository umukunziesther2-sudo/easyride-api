import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAppData } from '../../context/AppDataContext.jsx'

export default function SiteFooter() {
  const { user } = useAuth()
  const { content, createInquiry } = useAppData()
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  function submitContact(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    try {
      createInquiry({
        type: 'contact',
        userId: user?.id || null,
        customerName: String(formData.get('contactName')).trim(),
        customerEmail: String(formData.get('contactEmail')).trim(),
        customerPhone: String(formData.get('contactPhone') || '').trim(),
        carName: 'Contact message',
        location: '',
        estimatedCost: 0,
        notes: String(formData.get('contactMessage')).trim(),
      })
      event.currentTarget.reset()
      setSent(true)
      setError('')
    } catch (submitError) {
      setError(submitError.message || 'Your message could not be saved. Please try again.')
      setSent(false)
    }
  }

  const whatsappNumber = content.whatsapp.replace(/[^\d+]/g, '').replace(/^\+/, '')
  return (
    <footer className="site-footer" id="contact">
      <div className="footer-main">
        <div className="footer-brand-block">
          <a className="footer-brand" href="/#home">EasyRide<span>.</span></a>
          <p>Good journeys start here.</p>
          <div className="footer-contact-details">
            <a href={`tel:${content.phone.replace(/\s/g, '')}`}>{content.phone}</a>
            <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">WhatsApp {content.whatsapp} <ArrowUpRight size={13} /></a>
            <a href={`mailto:${content.email}`}>{content.email}</a>
            <span>{content.address}</span>
            <span>{content.businessHours}</span>
          </div>
        </div>
        <form className="footer-contact-form" onSubmit={submitContact}>
          <div><p className="footer-form-eyebrow">Have a question?</p><h2>Get in touch.</h2></div>
          {sent ? <p className="footer-form-success" role="status">Thanks — your message is saved in the EasyRide admin inbox on this device.</p> : <>
            <div className="footer-form-row"><label><span>Your name</span><input name="contactName" autoComplete="name" defaultValue={user?.fullName || ''} required /></label><label><span>Email address</span><input name="contactEmail" type="email" autoComplete="email" defaultValue={user?.email || ''} required /></label></div>
            <label><span>Phone <small>(optional)</small></span><input name="contactPhone" type="tel" autoComplete="tel" defaultValue={user?.phone || ''} /></label>
            <label><span>Message</span><textarea name="contactMessage" rows="3" required /></label>
            {error && <p className="footer-form-error" role="alert">{error}</p>}
            <button type="submit">Send message <ArrowUpRight size={15} /></button>
          </>}
        </form>
      </div>
      <small className="footer-copyright">© 2026 EasyRide. All journeys welcome.</small>
    </footer>
  )
}
