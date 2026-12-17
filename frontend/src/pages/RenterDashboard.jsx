import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowLeftRight, ArrowUpRight, CarFront, Check,
  ChevronDown, ClipboardList, LayoutDashboard, LogOut, Menu, PanelLeftClose,
  PanelLeftOpen, Pencil, Plus, Receipt, Shield, Trash2, UserRound, X,
} from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useAppData } from '../context/AppDataContext.jsx'
import { formatPrice } from '../lib/formatters.js'
import { getRenterBookings, updateAdminBooking } from '../lib/bookingApi.js'
import { CarEditor } from './AdminDashboard.jsx'

const renterTabs = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'cars', label: 'My Car Listings', icon: CarFront },
  { id: 'requests', label: 'Booking Requests', icon: ClipboardList },
  { id: 'transactions', label: 'My Transactions', icon: Receipt },
]

function dateLabel(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

function statusLabel(status) {
  const label = status === 'Cancelled' ? 'Rejected' : status || 'Pending'
  return <span className={`status-badge status-${String(status || 'pending').toLowerCase()}`}>{label}</span>
}

function BookingTable({ bookings, currency, onDecision, busyId, transactions = false }) {
  if (!bookings.length) return <div className="admin-empty-state">{transactions ? 'Your completed booking activity will appear here.' : 'New booking requests for your cars will appear here.'}</div>
  return <div className="admin-table-wrap"><table className="admin-table renter-bookings-table"><thead><tr><th>Customer</th><th>Your car</th><th>Pickup / timing</th><th>Estimated cost</th><th>Status</th>{!transactions && <th>Decision</th>}</tr></thead><tbody>
    {bookings.map((booking) => <tr key={booking.id}>
      <td><span className="admin-user-name"><strong>{booking.customerName || 'Customer'}</strong><small>{booking.customerEmail}</small>{booking.customerPhone && <small>{booking.customerPhone}</small>}</span></td>
      <td><span className="admin-user-name"><strong>{booking.carName}</strong><small>{booking.carId}</small></span></td>
      <td>{booking.location || '—'}<small className="table-subline">{booking.pickupDate ? `${dateLabel(booking.pickupDate)} · ${booking.pickupTime || ''}` : 'Timing by arrangement'}{booking.durationDays ? ` · ${booking.durationDays} day${booking.durationDays === 1 ? '' : 's'}` : ''}</small><small className="table-subline">Received {dateLabel(booking.submittedAt)}</small></td>
      <td><strong>{formatPrice(booking.estimatedCost || 0, booking.currency || currency)}</strong></td>
      <td>{statusLabel(booking.status)}</td>
      {!transactions && <td>{booking.status === 'Pending' ? <div className="renter-decision-actions"><button type="button" className="renter-approve-button" disabled={busyId === booking.id} onClick={() => onDecision(booking, 'Confirmed')}><Check size={14} />Approve</button><button type="button" className="renter-reject-button" disabled={busyId === booking.id} onClick={() => onDecision(booking, 'Cancelled')}><X size={14} />Reject</button></div> : <span className="renter-decision-done">Decision recorded</span>}</td>}
    </tr>)}
  </tbody></table></div>
}

export default function RenterDashboard() {
  const { user, logout } = useAuth()
  const { inventory, settings, saveCar, deleteCar, refreshCars } = useAppData()
  const [activeTab, setActiveTab] = useState('overview')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [editingCar, setEditingCar] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [serverBookings, setServerBookings] = useState([])
  const [serverError, setServerError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [busyId, setBusyId] = useState('')
  const menuRef = useRef(null)
  const currency = settings.currency || 'ZAR'
  const unitLabel = settings.pricingUnit === 'trip' ? 'trip' : 'day'
  const ownedCars = inventory.filter((car) => car.ownerId === user.id)
  const bookings = useMemo(() => serverBookings.filter((item) => item.carOwnerId === user.id).sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0)), [serverBookings, user.id])
  const pendingBookings = bookings.filter((booking) => booking.status === 'Pending')
  const confirmedBookings = bookings.filter((booking) => booking.status === 'Confirmed')
  const totalValue = bookings.filter((booking) => ['Confirmed', 'Completed'].includes(booking.status) && (booking.currency || 'ZAR') === currency).reduce((sum, booking) => sum + Number(booking.estimatedCost || 0), 0)
  const initials = user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const result = await getRenterBookings()
        if (active) { setServerBookings(result); setServerError('') }
      } catch (error) {
        if (active) setServerError(error.message)
      }
    }
    load()
    window.addEventListener('focus', load)
    return () => { active = false; window.removeEventListener('focus', load) }
  }, [])

  useEffect(() => {
    if (!menuOpen) return undefined
    function close(event) {
      if (event.type === 'keydown' && event.key === 'Escape') setMenuOpen(false)
      if (event.type === 'pointerdown' && !menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    document.addEventListener('keydown', close)
    document.addEventListener('pointerdown', close)
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('pointerdown', close) }
  }, [menuOpen])

  function navigate(tab) { setActiveTab(tab); setMobileMenuOpen(false); setFeedback(null) }
  async function signOut() { await logout(); window.location.replace('/') }
  function editCar(car = null) { setEditingCar(car); setEditorOpen(true); setFeedback(null) }
  async function saveListing(car) {
    try { await saveCar(car); setEditorOpen(false); setFeedback({ message: 'Your car listing is saved and visible on Find a Car.' }) }
    catch (error) { setFeedback({ message: error.message, error: true }); throw error }
  }
  async function toggleAvailability(car) {
    try { await saveCar({ ...car, available: !car.available }); setFeedback({ message: `${car.name} is marked ${car.available ? 'unavailable' : 'available'}.` }) }
    catch (error) { setFeedback({ message: error.message, error: true }) }
  }
  async function removeCar(car) {
    if (!window.confirm(`Remove ${car.name} from Find a Car?`)) return
    try { await deleteCar(car.id); setFeedback({ message: `${car.name} was removed from your listings.` }) }
    catch (error) { setFeedback({ message: error.message, error: true }) }
  }
  async function decide(booking, status) {
    setBusyId(booking.id)
    try {
      const updated = await updateAdminBooking(booking.id, { status })
      setServerBookings((current) => current.map((item) => item.id === booking.id ? updated : item))
      await refreshCars()
      setFeedback({ message: status === 'Confirmed' ? 'Booking request approved. The car is now unavailable to customers.' : 'Booking request rejected.' })
    } catch (error) { setFeedback({ message: error.message, error: true }) }
    finally { setBusyId('') }
  }

  return <main className={`admin-console renter-console page-frame${collapsed ? ' is-collapsed' : ''}`}>
    <header className="admin-console-heading"><div className="admin-console-title"><button type="button" className="admin-mobile-menu-button" onClick={() => setMobileMenuOpen(true)} aria-label="Open renter menu" aria-expanded={mobileMenuOpen} aria-controls="renter-dashboard-sidebar"><Menu size={19} /></button><div><p className="product-eyebrow product-eyebrow-dark"><span />EasyRide owner workspace</p><h1>Renter Dashboard</h1></div></div><div className="admin-profile-menu-wrap" ref={menuRef}><button type="button" className="admin-profile-trigger" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><span className="admin-avatar" aria-hidden="true">{initials || 'ER'}</span><span className="admin-profile-copy"><small>Signed in as</small><strong>{user.fullName}</strong><em><Shield size={12} /> Renter</em></span><ChevronDown className={menuOpen ? 'is-open' : ''} size={16} /></button>{menuOpen && <div className="admin-profile-menu" role="menu"><a href="/account" role="menuitem"><UserRound size={15} />My Profile</a><a href="/account?tab=history" role="menuitem"><ClipboardList size={15} />My History</a><button type="button" role="menuitem" onClick={signOut}><LogOut size={15} />Logout</button></div>}</div></header>
    {mobileMenuOpen && <button className="admin-mobile-scrim" type="button" aria-label="Close renter menu" onClick={() => setMobileMenuOpen(false)} />}
    <div className="admin-console-layout"><aside id="renter-dashboard-sidebar" className={`admin-sidebar${collapsed ? ' is-collapsed' : ''}${mobileMenuOpen ? ' is-mobile-open' : ''}`}>
      <div className="admin-sidebar-top"><span className="admin-sidebar-label">YOUR ACCOUNT</span><button type="button" className="admin-collapse-button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed((value) => !value)}>{collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button><button type="button" className="admin-drawer-close" aria-label="Close renter menu" onClick={() => setMobileMenuOpen(false)}><X size={18} /></button></div>
      <nav aria-label="Renter dashboard sections">{renterTabs.map(({ id, label, icon: Icon }) => <button type="button" className={`admin-nav-item${activeTab === id ? ' is-active' : ''}`} key={id} title={collapsed ? label : undefined} onClick={() => navigate(id)}><Icon size={17} /><span>{label}</span>{id === 'requests' && pendingBookings.length > 0 && <small>{pendingBookings.length}</small>}</button>)}</nav>
      <div className="admin-sidebar-footer"><a href="/" className="admin-nav-item"><ArrowLeft size={17} /><span>Back to Main Site</span></a><button type="button" className="admin-nav-item admin-logout-item" onClick={signOut}><LogOut size={17} /><span>Logout</span></button></div>
    </aside>
    <section className="admin-console-main">
      {serverError && <p className="admin-feedback error" role="alert">Booking database connection: {serverError}</p>}
      {feedback && <p className={`admin-feedback${feedback.error ? ' error' : ''}`} role="status">{feedback.message}</p>}
      {activeTab === 'overview' && <section className="admin-dashboard-panel"><div className="admin-overview-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Owner overview</p><h2>Welcome, {user.fullName.split(' ')[0]}.</h2><p>Manage your car listings and the requests they receive.</p></div><div className="admin-overview-actions"><Button type="button" onClick={() => editCar(null)}><Plus size={15} /> List a Car</Button><button type="button" className="admin-secondary-button" onClick={() => navigate('requests')}><ClipboardList size={15} /> Review Requests{pendingBookings.length > 0 && <span className="admin-action-count">{pendingBookings.length}</span>}</button></div></div>
        <div className="admin-stats-grid admin-stats-grid-full"><article className="admin-stat-card"><span className="admin-stat-icon"><CarFront size={17} /></span><span className="admin-stat-label">My listed cars</span><strong>{ownedCars.length}</strong><small>Only your vehicle listings</small></article><article className="admin-stat-card"><span className="admin-stat-icon"><ClipboardList size={17} /></span><span className="admin-stat-label">Pending requests</span><strong>{pendingBookings.length}</strong><small>Waiting for your decision</small></article><article className="admin-stat-card"><span className="admin-stat-icon"><Check size={17} /></span><span className="admin-stat-label">Approved bookings</span><strong>{confirmedBookings.length}</strong><small>Requests you approved</small></article><article className="admin-stat-card"><span className="admin-stat-icon"><Receipt size={17} /></span><span className="admin-stat-label">Estimated transaction value</span><strong>{formatPrice(totalValue, currency)}</strong><small>Approved and completed requests in {currency}</small></article></div>
        <div className="admin-recent-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Your activity</p><h2>Recent booking requests</h2></div><button className="admin-text-button" type="button" onClick={() => navigate('requests')}>View all requests <ArrowUpRight size={14} /></button></div><BookingTable bookings={bookings.slice(0, 5)} currency={currency} onDecision={decide} busyId={busyId} /></div>
      </section>}
      {activeTab === 'cars' && <section className="admin-dashboard-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Your fleet</p><h2>My Car Listings</h2></div><Button type="button" onClick={() => editCar(null)}><Plus size={15} /> List a Car</Button></div>{ownedCars.length ? <div className="renter-car-list">{ownedCars.map((car) => <article className="renter-car-row" key={car.id}><img src={car.image} alt="" /><div className="admin-car-copy"><strong>{car.name}</strong><span>{car.year} · {car.category} / {car.bodyType} · {formatPrice(car.pricePerDay, currency)} per {unitLabel}</span><small>{car.transmission} · {car.fuelType} · {car.seats} seats</small></div><label className="admin-toggle"><input type="checkbox" checked={Boolean(car.available)} disabled={Boolean(car.rented)} onChange={() => toggleAvailability(car)} /><span>{car.rented ? 'Rented' : car.available ? 'Available' : 'Unavailable'}</span></label><div className="admin-row-actions"><button className="admin-icon-action" type="button" aria-label={`Edit ${car.name}`} onClick={() => editCar(car)}><Pencil size={15} /></button><button className="admin-icon-action danger" type="button" aria-label={`Delete ${car.name}`} onClick={() => removeCar(car)}><Trash2 size={15} /></button></div></article>)}</div> : <div className="admin-empty-state">You have not listed a car yet. Add your first vehicle to start receiving booking requests.</div>}</section>}
      {activeTab === 'requests' && <section className="admin-dashboard-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Requests for your cars</p><h2>Booking Requests</h2></div><span className="user-total"><ClipboardList size={15} />{bookings.length} requests</span></div><p className="renter-permission-note">You can approve or reject pending requests for your listings.</p><BookingTable bookings={bookings} currency={currency} onDecision={decide} busyId={busyId} /></section>}
      {activeTab === 'transactions' && <section className="admin-dashboard-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Your cars only</p><h2>My Transactions</h2></div><span className="user-total"><ArrowLeftRight size={15} />{bookings.length} records</span></div><p className="renter-permission-note">Transaction details below belong to booking requests for cars you listed.</p><BookingTable bookings={bookings} currency={currency} transactions /></section>}
    </section></div>
    {editorOpen && <CarEditor key={editingCar?.id || 'renter-new-car'} car={editingCar} inventory={inventory} currency={currency} unitLabel={unitLabel} onSave={saveListing} onClose={() => setEditorOpen(false)} />}
  </main>
}
