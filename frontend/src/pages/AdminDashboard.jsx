import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowUpRight, CalendarClock, CarFront, Check, ChevronDown, ClipboardList,
  Download, FileText, LayoutDashboard, LogOut, Menu, PanelLeftClose,
  PanelLeftOpen, Pencil, Plus, Search, Settings, Shield, Trash2, UserPlus, UserRound, UsersRound, Eye, EyeOff, X,
} from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useAppData } from '../context/AppDataContext.jsx'
import { formatPrice } from '../lib/formatters.js'
import { deleteAdminBooking, getAdminBookings, updateAdminBooking } from '../lib/bookingApi.js'
import { uploadCarImage } from '../lib/carsApi.js'

const navItems = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'cars', label: 'Cars / Fleet', icon: CarFront },
  { id: 'inquiries', label: 'Inquiries & Bookings', icon: ClipboardList },
  { id: 'users', label: 'Users & Roles', icon: UsersRound },
  { id: 'content', label: 'Website Content', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
]

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

function StatusBadge({ status }) {
  return <span className={`status-badge status-${String(status || 'pending').toLowerCase()}`}>{status || 'Pending'}</span>
}

function StatCard({ icon: Icon, label, value, note }) {
  return <article className="admin-stat-card"><span className="admin-stat-icon"><Icon size={17} /></span><span className="admin-stat-label">{label}</span><strong>{value}</strong><small>{note}</small></article>
}

function downloadCsv(rows) {
  const columns = [
    ['Customer Name', 'customerName'], ['Email', 'customerEmail'], ['Phone', 'customerPhone'],
    ['Type', 'type'], ['Selected Car', 'carName'], ['Pickup / Delivery Location', 'location'],
    ['Estimated Cost', 'estimatedCost'], ['Currency', 'currency'], ['Pickup Date', 'pickupDate'],
    ['Pickup Time', 'pickupTime'], ['Duration', 'durationDays'], ['Submitted', 'submittedAt'],
    ['Status', 'status'], ['Internal Note', 'internalNote'], ['Customer Notes', 'notes'],
  ]
  const escape = (value) => {
    const safe = String(value ?? '').replace(/[\r\n]+/g, ' ')
    const formulaSafe = /^[=+\-@]/.test(safe) ? `'${safe}` : safe
    return `"${formulaSafe.replace(/"/g, '""')}"`
  }
  const content = [columns.map(([label]) => escape(label)).join(','), ...rows.map((row) => columns.map(([, key]) => escape(row[key])).join(','))].join('\r\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `easyride-inquiries-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function InquiryRow({ inquiry, statuses, currency, onStatusChange, onSaveNote, onDelete }) {
  const [note, setNote] = useState(inquiry.internalNote || '')
  const [noteSaved, setNoteSaved] = useState(true)
  useEffect(() => { setNote(inquiry.internalNote || ''); setNoteSaved(true) }, [inquiry.internalNote])
  const contact = inquiry.type === 'contact'
  const when = [inquiry.pickupDate && formatDate(inquiry.pickupDate), inquiry.pickupTime].filter(Boolean).join(' · ')
  return (
    <tr>
      <td><div className="admin-inquiry-car">{inquiry.carImage && <img src={inquiry.carImage} alt="" />}<span><strong>{inquiry.customerName || 'Guest'}</strong><small>{inquiry.customerEmail || 'No email provided'}</small>{inquiry.customerPhone && <small>{inquiry.customerPhone}</small>}</span></div></td>
      <td><span className="admin-request-kind">{contact ? 'Contact message' : inquiry.carName || 'Vehicle inquiry'}</span>{inquiry.carId && <small className="table-subline">{inquiry.carId}</small>}{contact && inquiry.notes && <small className="table-subline admin-message-preview">{inquiry.notes}</small>}</td>
      <td>{inquiry.location || '—'}<small className="table-subline">{when || 'No pickup time'}{inquiry.durationDays ? ` · ${inquiry.durationDays} day${inquiry.durationDays === 1 ? '' : 's'}` : ''}</small></td>
      <td><strong>{formatPrice(inquiry.estimatedCost || 0, inquiry.currency || currency)}</strong></td>
      <td>{formatDate(inquiry.submittedAt)}</td>
      <td><select className="status-select" value={inquiry.status || 'Pending'} onChange={(event) => onStatusChange(inquiry.id, event.target.value)} aria-label={`Update ${inquiry.customerName || 'customer'} inquiry status`}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></td>
      <td><div className="admin-note-editor"><input value={note} onChange={(event) => { setNote(event.target.value); setNoteSaved(false) }} placeholder="Add internal note" aria-label={`Internal note for ${inquiry.customerName || 'inquiry'}`} /><button type="button" disabled={noteSaved} onClick={() => { onSaveNote(inquiry.id, note); setNoteSaved(true) }}>Save</button></div></td>
      <td><button type="button" className="admin-icon-action danger" aria-label="Delete inquiry" onClick={() => onDelete(inquiry)}> <Trash2 size={15} /></button></td>
    </tr>
  )
}

function InquiryManager({ inquiries, statuses, currency, onStatusChange, onSaveNote, onDelete, filterUser, clearUserFilter, initialStatusFilter = 'All' }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter)
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...inquiries].filter((inquiry) => {
      const matchesStatus = statusFilter === 'All' || inquiry.status === statusFilter
      const matchesUser = !filterUser || inquiry.userId === filterUser.id || inquiry.customerEmail?.toLowerCase() === filterUser.email.toLowerCase()
      const haystack = [inquiry.customerName, inquiry.customerEmail, inquiry.customerPhone, inquiry.carName, inquiry.carId, inquiry.location, inquiry.notes].join(' ').toLowerCase()
      return matchesStatus && matchesUser && (!query || haystack.includes(query))
    }).sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0))
  }, [inquiries, search, statusFilter, filterUser])
  return (
    <section className="admin-dashboard-panel">
      <div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Customer requests</p><h2>{filterUser ? `${filterUser.fullName}’s history` : 'Inquiries & bookings'}</h2>{filterUser && <button className="admin-text-button" type="button" onClick={clearUserFilter}>Show all inquiries</button>}</div><button className="admin-secondary-button" type="button" onClick={() => downloadCsv(filtered)}><Download size={15} /> Export CSV</button></div>
      <div className="admin-list-toolbar"><label className="admin-search"><Search size={16} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, vehicle, email, location…" /></label><label className="admin-filter-label">Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label><span className="admin-result-count">{filtered.length} request{filtered.length === 1 ? '' : 's'}</span></div>
      {filtered.length ? <div className="admin-table-wrap"><table className="admin-table admin-inquiries-table"><thead><tr><th>Customer</th><th>Request</th><th>Location / timing</th><th>Estimated cost</th><th>Submitted</th><th>Status</th><th>Internal note</th><th aria-label="Actions" /></tr></thead><tbody>{filtered.map((inquiry) => <InquiryRow key={inquiry.id} inquiry={inquiry} statuses={statuses} currency={currency} onStatusChange={onStatusChange} onSaveNote={onSaveNote} onDelete={onDelete} />)}</tbody></table></div> : <div className="admin-empty-state">No submissions match these filters.</div>}
    </section>
  )
}

const emptyCarForm = {
  name: '', category: 'Everyday', bodyType: 'Sedan', year: new Date().getFullYear(), pricePerDay: '',
  transmission: 'Automatic', fuelType: 'Petrol', seats: 5, dailyKm: '300 km/day', engine: '', luggage: '3 medium bags',
  image: '', description: '', features: '', available: true,
}

export function CarEditor({ car, inventory, currency, unitLabel, onSave, onClose }) {
  const [form, setForm] = useState(() => car ? { ...emptyCarForm, ...car, available: car.listedAvailable ?? car.available, features: (car.features || []).join(', ') } : { ...emptyCarForm })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  function update(event) { const { name, value, type, checked } = event.target; setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value })) }
  async function uploadImage(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('Choose an image file.'); return }
    if (file.size > 4 * 1024 * 1024) { setError('Choose an image smaller than 4 MB.'); return }
    setUploadingImage(true)
    try {
      const imageUrl = await uploadCarImage(file)
      setForm((current) => ({ ...current, image: imageUrl }))
      setError('')
    } catch (uploadError) { setError(uploadError.message || 'The image could not be uploaded.') }
    finally { setUploadingImage(false); event.target.value = '' }
  }
  async function submit(event) {
    event.preventDefault(); setError('')
    if (!form.name.trim() || !form.engine.trim() || !form.description.trim()) { setError('Complete the vehicle name, engine, and description.'); return }
    if (!Number(form.pricePerDay) || Number(form.pricePerDay) < 1) { setError('Enter a valid price.'); return }
    const slug = form.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const existingSlug = inventory.find((item) => item.id === slug && item.id !== car?.id)
    const primaryImage = form.image.trim()
    if (!primaryImage) { setError('Upload a vehicle photo before saving.'); return }
    const carFields = { ...form }
    const updatedCar = {
      ...carFields, id: car?.id || (existingSlug ? `${slug}-${Date.now().toString().slice(-5)}` : slug),
      name: form.name.trim(), year: Number(form.year), pricePerDay: Number(form.pricePerDay), seats: Number(form.seats),
      image: primaryImage, gallery: [primaryImage],
      features: form.features.split(',').map((feature) => feature.trim()).filter(Boolean),
      available: Boolean(form.available), listedAt: car?.listedAt || new Date().toISOString().slice(0, 10),
    }
    setSaving(true)
    try { await onSave(updatedCar); onClose() } catch (saveError) { setError(saveError.message || 'The vehicle could not be saved.') } finally { setSaving(false) }
  }
  return <div className="admin-editor-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="admin-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="car-editor-title"><header className="admin-editor-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Fleet management</p><h2 id="car-editor-title">{car ? 'Edit vehicle' : 'Add a new car'}</h2></div><button className="admin-icon-action" type="button" aria-label="Close vehicle editor" onClick={onClose}><X size={19} /></button></header>
    <form onSubmit={submit}><div className="car-editor-grid">
      <label><span>Car name / model</span><input name="name" value={form.name} onChange={update} placeholder="e.g. Toyota Corolla Cross" required /></label>
      <label><span>Year</span><input name="year" type="number" min="1990" max="2035" value={form.year} onChange={update} required /></label>
      <label><span>Category</span><input name="category" value={form.category} onChange={update} required /></label>
      <label><span>Body type</span><input name="bodyType" value={form.bodyType} onChange={update} required /></label>
      <label><span>Price ({currency} / {unitLabel})</span><input name="pricePerDay" type="number" min="1" value={form.pricePerDay} onChange={update} required /></label>
      <label><span>Seats</span><input name="seats" type="number" min="1" max="12" value={form.seats} onChange={update} required /></label>
      <label><span>Transmission</span><select name="transmission" value={form.transmission} onChange={update}><option>Automatic</option><option>Manual</option></select></label>
      <label><span>Fuel type</span><select name="fuelType" value={form.fuelType} onChange={update}><option>Petrol</option><option>Diesel</option><option>Hybrid</option><option>Electric</option></select></label>
      <label><span>Included distance</span><input name="dailyKm" value={form.dailyKm} onChange={update} required /></label>
      <label><span>Luggage</span><input name="luggage" value={form.luggage} onChange={update} required /></label>
      <label className="admin-field-wide"><span>Engine</span><input name="engine" value={form.engine} onChange={update} required /></label>
      <label className="admin-field-wide"><span>Vehicle photo <small>(uploaded to Cloudinary; JPEG, PNG, WebP, or AVIF up to 4 MB)</small></span><span className="car-photo-upload">{form.image && <img className="car-photo-preview" src={form.image} alt="Selected vehicle" />}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" required={!form.image} disabled={uploadingImage} onChange={uploadImage} />{uploadingImage && <small>Uploading photo...</small>}</span></label>
      <label className="admin-field-wide"><span>Description</span><textarea name="description" rows="3" value={form.description} onChange={update} required /></label>
      <label className="admin-field-wide"><span>Features <small>(comma separated)</small></span><input name="features" value={form.features} onChange={update} placeholder="Parking sensors, Apple CarPlay" /></label>
      <label className="admin-availability-field"><input name="available" type="checkbox" checked={Boolean(form.available)} onChange={update} /><span>Available to rent</span></label>
    </div>{error && <p className="admin-feedback error" role="alert">{error}</p>}<div className="car-editor-actions"><button className="admin-secondary-button" type="button" onClick={onClose}>Cancel</button><Button type="submit" disabled={saving || uploadingImage}>{uploadingImage ? 'Uploading photo...' : saving ? 'Saving…' : car ? 'Save Changes' : 'Add Vehicle'} <Check size={15} /></Button></div></form></section></div>
}

function CarManagement({ inventory, currency, unitLabel, onSave, onDelete, onEdit }) {
  const [search, setSearch] = useState('')
  const [availability, setAvailability] = useState('All')
  const visible = inventory.filter((car) => {
    const query = search.trim().toLowerCase()
    return (!query || `${car.name} ${car.category} ${car.bodyType} ${car.id}`.toLowerCase().includes(query)) && (availability === 'All' || car.available === (availability === 'Available'))
  })
  return <section className="admin-dashboard-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />EasyRide fleet</p><h2>Cars / Fleet Management</h2></div><Button type="button" onClick={() => onEdit(null)}><Plus size={15} /> Add New Car</Button></div>
    <div className="admin-list-toolbar"><label className="admin-search"><Search size={16} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search make, model, category…" /></label><label className="admin-filter-label">Availability<select value={availability} onChange={(event) => setAvailability(event.target.value)}><option>All</option><option>Available</option><option>Unavailable</option></select></label><span className="admin-result-count">{visible.length} of {inventory.length} cars</span></div>
    {visible.length ? <div className="admin-table-wrap"><table className="admin-table admin-cars-table"><thead><tr><th>Vehicle</th><th>Category</th><th>Rate</th><th>Specifications</th><th>Availability</th><th>Actions</th></tr></thead><tbody>{visible.map((car) => <tr key={car.id}><td><div className="admin-inquiry-car">{car.image && <img src={car.image} alt="" />}<span><strong>{car.name}</strong><small>{car.year} · {car.id}</small></span></div></td><td>{car.category}<small className="table-subline">{car.bodyType}</small></td><td><strong>{formatPrice(car.pricePerDay, currency)}</strong><small className="table-subline">per {unitLabel}</small></td><td>{car.transmission} · {car.fuelType}<small className="table-subline">{car.seats} seats · {car.engine}</small></td><td><label className="admin-toggle"><input type="checkbox" checked={Boolean(car.available)} disabled={Boolean(car.rented)} onChange={() => onSave({ ...car, available: !car.available })} /><span>{car.rented ? 'Rented' : car.available ? 'Available' : 'Unavailable'}</span></label></td><td><div className="admin-row-actions"><button type="button" className="admin-icon-action" onClick={() => onEdit(car)} aria-label={`Edit ${car.name}`}><Pencil size={15} /></button><button type="button" className="admin-icon-action danger" onClick={() => onDelete(car)} aria-label={`Delete ${car.name}`}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div> : <div className="admin-empty-state">{inventory.length ? 'No cars match your search.' : 'No vehicles have been added yet. Add a car to publish it on Find a Car.'}</div>}
  </section>
}

function UserCreateModal({ onClose, onCreate }) {
  const [draft, setDraft] = useState({ fullName: '', email: '', phone: '', role: 'customer', password: '', confirmPassword: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  function update(event) { const { name, value } = event.target; setDraft((current) => ({ ...current, [name]: value })) }
  async function submit(event) {
    event.preventDefault()
    setError('')
    if (draft.fullName.trim().length < 2) { setError('Enter the user’s full name.'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) { setError('Enter a valid email address.'); return }
    if (draft.phone && (draft.phone.replace(/\D/g, '').length < 7 || draft.phone.length > 40)) { setError('Enter a valid phone number or leave it empty.'); return }
    if (draft.password.length < 8 || new TextEncoder().encode(draft.password).length > 72) { setError('Use a password between 8 and 72 characters.'); return }
    if (draft.password !== draft.confirmPassword) { setError('The passwords do not match.'); return }
    setSaving(true)
    try {
      await onCreate({ fullName: draft.fullName.trim(), email: draft.email.trim().toLowerCase(), phone: draft.phone.trim(), role: draft.role, password: draft.password })
      onClose()
    } catch (createError) { setError(createError.message || 'The account could not be created.') }
    finally { setSaving(false) }
  }
  return <div className="admin-editor-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="admin-editor-dialog admin-user-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="user-create-title"><header className="admin-editor-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Account access</p><h2 id="user-create-title">Add a new user</h2></div><button className="admin-icon-action" type="button" aria-label="Close add user form" onClick={onClose}><X size={19} /></button></header>
    <form onSubmit={submit}><div className="admin-user-create-grid">
      <label><span>Full name</span><input name="fullName" autoComplete="name" value={draft.fullName} onChange={update} required /></label>
      <label><span>Email address</span><input name="email" type="email" autoComplete="email" value={draft.email} onChange={update} required /></label>
      <label><span>Phone number <small>(optional)</small></span><input name="phone" type="tel" autoComplete="tel" value={draft.phone} onChange={update} /></label>
      <label><span>Account role</span><select name="role" value={draft.role} onChange={update}><option value="customer">Customer</option><option value="renter">Renter</option><option value="admin">Admin</option></select></label>
      <label><span>Initial password <small>(8–72 characters)</small></span><span className="admin-password-input"><input name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={draft.password} onChange={update} required /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
      <label><span>Confirm password</span><input name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={draft.confirmPassword} onChange={update} required /></label>
    </div>{error && <p className="admin-feedback error" role="alert">{error}</p>}<p className="admin-user-create-note">The user can sign in with this email and initial password. You can change their role or suspend the account here later.</p><div className="car-editor-actions"><button className="admin-secondary-button" type="button" onClick={onClose}>Cancel</button><Button type="submit" disabled={saving}>{saving ? 'Creating account...' : 'Create User'} <UserPlus size={15} /></Button></div></form></section></div>
}

function UserEditModal({ user, onClose, onUpdate }) {
  const [draft, setDraft] = useState({ fullName: user.fullName || '', email: user.email || '', phone: user.phone || '', preferredPickupLocation: user.preferredPickupLocation || '', password: '', confirmPassword: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  function update(event) { const { name, value } = event.target; setDraft((current) => ({ ...current, [name]: value })) }
  async function submit(event) {
    event.preventDefault()
    setError('')
    if (draft.fullName.trim().length < 2) { setError('Enter the user’s full name.'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) { setError('Enter a valid email address.'); return }
    if (draft.phone && (draft.phone.replace(/\D/g, '').length < 7 || draft.phone.length > 40)) { setError('Enter a valid phone number or leave it empty.'); return }
    if (draft.preferredPickupLocation.length > 240) { setError('Pickup location must be 240 characters or fewer.'); return }
    if (draft.password && (draft.password.length < 8 || new TextEncoder().encode(draft.password).length > 72)) { setError('Use a password between 8 and 72 characters.'); return }
    if (draft.password !== draft.confirmPassword) { setError('The passwords do not match.'); return }
    const changes = {
      fullName: draft.fullName.trim(), email: draft.email.trim().toLowerCase(),
      phone: draft.phone.trim(), preferredPickupLocation: draft.preferredPickupLocation.trim(),
      ...(draft.password ? { password: draft.password } : {}),
    }
    setSaving(true)
    try { await onUpdate(user.id, changes); onClose() }
    catch (updateError) { setError(updateError.message || 'The account could not be updated.') }
    finally { setSaving(false) }
  }
  return <div className="admin-editor-overlay" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}><section className="admin-editor-dialog admin-user-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="user-edit-title"><header className="admin-editor-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Account access</p><h2 id="user-edit-title">Edit user</h2></div><button className="admin-icon-action" type="button" aria-label="Close edit user form" disabled={saving} onClick={onClose}><X size={19} /></button></header>
    <form onSubmit={submit}><div className="admin-user-create-grid">
      <label><span>Full name</span><input name="fullName" autoComplete="name" value={draft.fullName} onChange={update} required /></label>
      <label><span>Email address</span><input name="email" type="email" autoComplete="email" value={draft.email} onChange={update} required /></label>
      <label><span>Phone number <small>(optional)</small></span><input name="phone" type="tel" autoComplete="tel" value={draft.phone} onChange={update} /></label>
      <label><span>Preferred pickup location <small>(optional)</small></span><input name="preferredPickupLocation" value={draft.preferredPickupLocation} onChange={update} /></label>
      <label><span>New password <small>(leave blank to keep current)</small></span><span className="admin-password-input"><input name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={draft.password} onChange={update} /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
      <label><span>Confirm new password</span><input name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={draft.confirmPassword} onChange={update} /></label>
    </div>{error && <p className="admin-feedback error" role="alert">{error}</p>}<p className="admin-user-create-note">Role and account status remain editable directly in the users table.</p><div className="car-editor-actions"><button className="admin-secondary-button" type="button" disabled={saving} onClick={onClose}>Cancel</button><Button type="submit" disabled={saving}>{saving ? 'Saving changes...' : 'Save Changes'} <Check size={15} /></Button></div></form></section></div>
}

function UsersManagement({ users, inquiries, currentUser, onRoleChange, onStatusChange, onViewHistory, onCreateUser, onUpdateUser }) {
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const visibleUsers = users.filter((account) => `${account.fullName} ${account.email} ${account.phone}`.toLowerCase().includes(search.trim().toLowerCase()))
  return <section className="admin-dashboard-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Account access</p><h2>Users & Roles</h2></div><div className="admin-user-heading-actions"><span className="user-total"><UsersRound size={15} />{users.length} accounts</span><Button type="button" onClick={() => setCreateOpen(true)}><UserPlus size={15} /> Add User</Button></div></div>
    <div className="admin-list-toolbar"><label className="admin-search"><Search size={16} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, phone…" /></label><span className="admin-result-count">{visibleUsers.length} accounts</span></div>
        {visibleUsers.length ? <div className="admin-table-wrap"><table className="admin-table user-management-table"><thead><tr><th>Account</th><th>Phone</th><th>Joined</th><th>Inquiries</th><th>Role</th><th>Account status</th><th>Actions</th></tr></thead><tbody>{visibleUsers.map((account) => { const total = inquiries.filter((item) => item.userId === account.id || item.customerEmail?.toLowerCase() === account.email.toLowerCase()).length; return <tr key={account.id}><td><span className="admin-user-name"><strong>{account.fullName}{currentUser.id === account.id ? ' (you)' : ''}</strong><small>{account.email}</small></span></td><td>{account.phone || '—'}</td><td>{formatDate(account.createdAt)}</td><td>{total}</td><td><select className="role-select" value={account.role} onChange={(event) => onRoleChange(account, event.target.value)} aria-label={`Change ${account.fullName} role`}><option value="customer">Customer</option><option value="renter">Renter</option><option value="admin">Admin</option></select></td><td><select className="role-select" value={account.isActive === false ? 'suspended' : 'active'} disabled={account.id === currentUser.id} onChange={(event) => onStatusChange(account, event.target.value === 'active')} aria-label={`Change ${account.fullName} account status`}><option value="active">Active</option><option value="suspended">Suspended</option></select></td><td><div className="admin-user-row-actions"><button className="admin-text-button" type="button" onClick={() => setEditingUser(account)}><Pencil size={13} /> Edit</button><button className="admin-text-button" type="button" onClick={() => onViewHistory(account)}>History <ArrowUpRight size={13} /></button></div></td></tr> })}</tbody></table></div> : <div className="admin-empty-state">No accounts match your search.</div>}
    {createOpen && <UserCreateModal onClose={() => setCreateOpen(false)} onCreate={onCreateUser} />}
    {editingUser && <UserEditModal user={editingUser} onClose={() => setEditingUser(null)} onUpdate={onUpdateUser} />}
  </section>
}

function ContentManagement({ content, onSave }) {
  const [draft, setDraft] = useState(content)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { setDraft(content) }, [content])
  const update = (key) => (event) => { setDraft((current) => ({ ...current, [key]: event.target.value })); setSaved(false) }
  async function submit(event) { event.preventDefault(); setError(''); try { await onSave(draft); setSaved(true) } catch (saveError) { setSaved(false); setError(saveError.message || 'Website content could not be saved.') } }
  return <section className="admin-dashboard-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Public website</p><h2>Website Content</h2></div><span className="admin-live-label"><span />Changes appear on the main site</span></div><form className="admin-content-form" onSubmit={submit}>
    <fieldset><legend>Hero section</legend><label><span>Headline</span><textarea rows="2" value={draft.heroHeadline} onChange={update('heroHeadline')} /></label><label><span>Supporting text</span><textarea rows="3" value={draft.heroSubtext} onChange={update('heroSubtext')} /></label></fieldset>
    <fieldset><legend>About section</legend><label><span>Headline</span><textarea rows="2" value={draft.aboutHeadline} onChange={update('aboutHeadline')} /></label><label><span>About text</span><textarea rows="3" value={draft.aboutText} onChange={update('aboutText')} /></label><label><span>Highlights <small>(one per line)</small></span><textarea rows="3" value={draft.aboutHighlights} onChange={update('aboutHighlights')} /></label></fieldset>
    <fieldset><legend>Contact details</legend><div className="admin-content-fields"><label><span>Phone</span><input value={draft.phone} onChange={update('phone')} /></label><label><span>WhatsApp number</span><input value={draft.whatsapp} onChange={update('whatsapp')} /></label><label><span>Email</span><input type="email" value={draft.email} onChange={update('email')} /></label><label><span>Address / locations</span><input value={draft.address} onChange={update('address')} /></label><label className="admin-field-wide"><span>Business hours</span><input value={draft.businessHours} onChange={update('businessHours')} /></label></div></fieldset>
    {error && <p className="admin-feedback error" role="alert">{error}</p>}<div className="admin-form-actions">{saved && <span className="admin-saved-message">Website content saved.</span>}<Button type="submit"><Check size={15} /> Save Website Content</Button></div>
  </form></section>
}

function SettingsManagement({ settings, onSave }) {
  const [draft, setDraft] = useState(settings)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { setDraft(settings) }, [settings])
  async function submit(event) { event.preventDefault(); setError(''); try { await onSave(draft); setSaved(true) } catch (saveError) { setSaved(false); setError(saveError.message || 'Settings could not be saved.') } }
  return <section className="admin-dashboard-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Platform preferences</p><h2>Settings</h2></div></div><form className="admin-settings-form" onSubmit={submit}>
    <label><span>Display currency</span><small>Used on vehicle listings, detail pages, and estimates.</small><select value={draft.currency} onChange={(event) => { setDraft((current) => ({ ...current, currency: event.target.value })); setSaved(false) }}><option value="ZAR">South African Rand (ZAR)</option><option value="USD">US Dollar (USD)</option><option value="RWF">Rwandan Franc (RWF)</option><option value="EUR">Euro (EUR)</option><option value="GBP">British Pound (GBP)</option></select></label>
    <label><span>Pricing unit</span><small>Rates and rental estimates use this unit across the site.</small><select value={draft.pricingUnit} onChange={(event) => { setDraft((current) => ({ ...current, pricingUnit: event.target.value })); setSaved(false) }}><option value="day">Per day</option><option value="trip">Per trip</option></select></label>
    <label className="admin-preference-toggle"><input type="checkbox" checked={Boolean(draft.inquiryNotifications)} onChange={(event) => { setDraft((current) => ({ ...current, inquiryNotifications: event.target.checked })); setSaved(false) }} /><span><strong>Inquiry email notifications</strong><small>Save the preference; outgoing email requires a server mail provider.</small></span></label>
    {error && <p className="admin-feedback error" role="alert">{error}</p>}<div className="admin-form-actions">{saved && <span className="admin-saved-message">Settings saved.</span>}<Button type="submit"><Check size={15} /> Save Settings</Button></div>
  </form><p className="admin-settings-note">Cars, booking requests, contact messages, website content, and platform settings are stored in the EasyRide database. Historical inquiries keep their saved currency; changing the display currency does not convert past prices.</p></section>
}

export default function AdminDashboard() {
  const { user, users, updateUserRole, updateUserStatus, createManagedUser, updateManagedUser, logout } = useAuth()
  const { inventory, inquiryStatuses, content, settings, dataError, saveCar, deleteCar, saveSiteContent, saveSiteSettings, refreshCars } = useAppData()
  const [activeTab, setActiveTab] = useState('overview')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [editingCar, setEditingCar] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [filterUser, setFilterUser] = useState(null)
  const [inquiryFilterSeed, setInquiryFilterSeed] = useState('All')
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef(null)
  const [serverBookings, setServerBookings] = useState([])
  const [bookingServerError, setBookingServerError] = useState('')
  const currency = settings.currency || 'ZAR'
  const unitLabel = settings.pricingUnit === 'trip' ? 'trip' : 'day'
  const inquiries = serverBookings
  const pendingCount = inquiries.filter((inquiry) => inquiry.status === 'Pending').length
  const confirmedCount = inquiries.filter((inquiry) => inquiry.status === 'Confirmed').length
  const completedCount = inquiries.filter((inquiry) => inquiry.status === 'Completed').length
  const availableCount = inventory.filter((car) => car.available).length
  const estimatedRevenue = inquiries.filter((inquiry) => ['Confirmed', 'Completed'].includes(inquiry.status) && (inquiry.currency || 'ZAR') === currency).reduce((total, inquiry) => total + Number(inquiry.estimatedCost || 0), 0)
  const latest = [...inquiries].sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0)).slice(0, 5)
  const avatarInitials = user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  useEffect(() => {
    if (!profileMenuOpen) return undefined
    function closeMenu(event) {
      if (event.type === 'keydown' && event.key === 'Escape') setProfileMenuOpen(false)
      if (event.type === 'pointerdown' && !profileMenuRef.current?.contains(event.target)) setProfileMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeMenu)
    document.addEventListener('keydown', closeMenu)
    return () => {
      document.removeEventListener('pointerdown', closeMenu)
      document.removeEventListener('keydown', closeMenu)
    }
  }, [profileMenuOpen])

  useEffect(() => {
    let active = true
    async function loadBookings() {
      try {
        const bookings = await getAdminBookings()
        if (active) {
          setServerBookings(bookings)
          setBookingServerError('')
        }
      } catch (error) {
        if (active) setBookingServerError(error.message)
      }
    }
    loadBookings()
    window.addEventListener('focus', loadBookings)
    return () => {
      active = false
      window.removeEventListener('focus', loadBookings)
    }
  }, [])

  function notify(message, isError = false) { setFeedback({ message, isError }) }
  function changeTab(tab) { setActiveTab(tab); setFeedback(''); setMobileMenuOpen(false); if (tab === 'inquiries') setInquiryFilterSeed('All') }
  async function handleStatus(id, status) {
    try {
      const updated = await updateAdminBooking(id, { status })
      setServerBookings((current) => current.map((submission) => submission.id === id ? updated : submission))
      if (id.startsWith('booking_')) await refreshCars()
      notify(id.startsWith('booking_') && status === 'Confirmed' ? 'Booking confirmed. The car is now unavailable to customers.' : 'Inquiry status updated.')
    } catch (error) { notify(error.message, true) }
  }
  async function handleNote(id, note) {
    try {
      const updated = await updateAdminBooking(id, { internalNote: note })
      setServerBookings((current) => current.map((submission) => submission.id === id ? updated : submission))
      notify('Internal note saved.')
    } catch (error) { notify(error.message, true) }
  }
  async function handleInquiryDelete(inquiry) {
    if (!window.confirm(`Delete the ${inquiry.type === 'contact' ? 'contact message' : 'inquiry'} from ${inquiry.customerName || 'this customer'}?`)) return
    try {
      await deleteAdminBooking(inquiry.id)
      setServerBookings((current) => current.filter((submission) => submission.id !== inquiry.id))
      notify('Submission deleted.')
    } catch (error) { notify(error.message, true) }
  }
  async function handleCarSave(car) { try { await saveCar(car); setEditorOpen(false); notify(`${car.name} saved. The public fleet is updated.`) } catch (error) { notify(error.message, true); throw error } }
  async function handleCarDelete(car) { if (!window.confirm(`Remove ${car.name} from the Find a Car inventory?`)) return; try { await deleteCar(car.id); notify(`${car.name} removed from inventory.`) } catch (error) { notify(error.message, true) } }
  async function handleRole(account, role) { try { await updateUserRole(account.id, role); notify(`${account.fullName} is now ${role}.`) } catch (error) { notify(error.message, true) } }
  async function handleUserStatus(account, active) { try { await updateUserStatus(account.id, active); notify(`${account.fullName} is ${active ? 'active' : 'suspended'}.`) } catch (error) { notify(error.message, true) } }
  async function handleUserCreate(details) { try { const account = await createManagedUser(details); notify(`${account.fullName} has been added.`); return account } catch (error) { notify(error.message, true); throw error } }
  async function handleUserUpdate(userId, changes) { try { const account = await updateManagedUser(userId, changes); notify(`${account.fullName} has been updated.`); return account } catch (error) { notify(error.message, true); throw error } }
  function openEditor(car = null) { setEditingCar(car); setEditorOpen(true); setFeedback('') }
  async function signOut() { await logout(); window.location.replace('/') }

  return <main className={`admin-console page-frame${sidebarCollapsed ? ' is-collapsed' : ''}`}>
    <header className="admin-console-heading"><div className="admin-console-title"><button type="button" className="admin-mobile-menu-button" onClick={() => setMobileMenuOpen(true)} aria-label="Open admin menu" aria-expanded={mobileMenuOpen} aria-controls="admin-dashboard-sidebar"><Menu size={19} /></button><div><p className="product-eyebrow product-eyebrow-dark"><span />EasyRide management</p><h1>Admin Dashboard</h1></div></div><div className="admin-profile-menu-wrap" ref={profileMenuRef}><button type="button" className="admin-profile-trigger" aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)}><span className="admin-avatar" aria-hidden="true">{avatarInitials || 'AD'}</span><span className="admin-profile-copy"><small>Signed in as</small><strong>{user.fullName}</strong><em><Shield size={12} /> Administrator</em></span><ChevronDown className={profileMenuOpen ? 'is-open' : ''} size={16} /></button>{profileMenuOpen && <div className="admin-profile-menu" role="menu"><a href="/account" role="menuitem"><UserRound size={15} />My Profile</a><button type="button" role="menuitem" onClick={signOut}><LogOut size={15} />Logout</button></div>}</div></header>
    {mobileMenuOpen && <button className="admin-mobile-scrim" type="button" aria-label="Close admin menu" onClick={() => setMobileMenuOpen(false)} />}
    <div className="admin-console-layout">
      <aside id="admin-dashboard-sidebar" className={`admin-sidebar${sidebarCollapsed ? ' is-collapsed' : ''}${mobileMenuOpen ? ' is-mobile-open' : ''}`}>
        <div className="admin-sidebar-top"><span className="admin-sidebar-label">WORKSPACE</span><button type="button" className="admin-collapse-button" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button><button type="button" className="admin-drawer-close" onClick={() => setMobileMenuOpen(false)} aria-label="Close admin menu"><X size={18} /></button></div>
        <nav aria-label="Admin dashboard sections">{navItems.map(({ id, label, icon: Icon }) => <button type="button" className={`admin-nav-item${activeTab === id ? ' is-active' : ''}`} key={id} onClick={() => changeTab(id)} title={sidebarCollapsed ? label : undefined}><Icon size={17} /><span>{label}</span>{id === 'inquiries' && pendingCount > 0 && <small>{pendingCount}</small>}</button>)}</nav>
        <div className="admin-sidebar-footer"><a href="/" className="admin-nav-item"><ArrowLeft size={17} /><span>Back to Main Site</span></a><button type="button" className="admin-nav-item admin-logout-item" onClick={signOut}><LogOut size={17} /><span>Logout</span></button></div>
      </aside>
      <section className="admin-console-main">
        {(bookingServerError || dataError) && <p className="admin-feedback error" role="alert">Dashboard data could not be loaded: {[bookingServerError, dataError].filter(Boolean).join(' ')}</p>}
        {feedback && <p className={`admin-feedback${feedback.isError ? ' error' : ''}`} role="status">{feedback.message}</p>}
        {activeTab === 'overview' && <section className="admin-dashboard-panel"><div className="admin-overview-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Command center</p><h2>Good day, {user.fullName.split(' ')[0]}.</h2><p>Here’s what’s happening across EasyRide today.</p></div><div className="admin-overview-actions"><Button type="button" onClick={() => { changeTab('cars'); openEditor(null) }}><Plus size={15} /> Add New Car</Button><button type="button" className="admin-secondary-button" onClick={() => { setFilterUser(null); setInquiryFilterSeed('Pending'); setActiveTab('inquiries'); setMobileMenuOpen(false); setFeedback('') }}><ClipboardList size={15} /> Review Pending Inquiries{pendingCount > 0 && <span className="admin-action-count">{pendingCount}</span>}</button></div></div>
          <div className="admin-stats-grid admin-stats-grid-full"><StatCard icon={CarFront} label="Total cars" value={inventory.length} note="Live vehicles in Find a Car" /><StatCard icon={Check} label="Available / unavailable" value={`${availableCount} / ${inventory.length - availableCount}`} note="Current fleet status" /><StatCard icon={ClipboardList} label="Pending inquiries" value={pendingCount} note="Awaiting a decision" /><StatCard icon={CalendarClock} label="Confirmed / completed" value={`${confirmedCount} / ${completedCount}`} note="Bookings by status" /><StatCard icon={UsersRound} label="Total users" value={users.length} note="Registered accounts" /><StatCard icon={ArrowUpRight} label="Estimated revenue" value={formatPrice(estimatedRevenue, currency)} note="Confirmed and completed" /></div>
          <div className="admin-recent-panel"><div className="admin-section-heading"><div><p className="product-eyebrow product-eyebrow-dark"><span />Latest activity</p><h2>Recent inquiries</h2></div><button className="admin-text-button" type="button" onClick={() => changeTab('inquiries')}>Manage all submissions <ArrowUpRight size={14} /></button></div>{latest.length ? <div className="admin-activity-list">{latest.map((inquiry) => <article className="admin-activity-item" key={inquiry.id}><span className="admin-activity-icon">{inquiry.type === 'contact' ? <FileText size={16} /> : <CarFront size={16} />}</span><div><strong>{inquiry.customerName || 'Guest'} · {inquiry.carName || 'Contact message'}</strong><span>{inquiry.customerEmail} · {formatDate(inquiry.submittedAt)}</span></div><StatusBadge status={inquiry.status} />{inquiry.estimatedCost > 0 && <b>{formatPrice(inquiry.estimatedCost, inquiry.currency || currency)}</b>}</article>)}</div> : <div className="admin-empty-state">New vehicle inquiries and contact messages will appear here.</div>}</div>
        </section>}
        {activeTab === 'cars' && <CarManagement inventory={inventory} currency={currency} unitLabel={unitLabel} onSave={handleCarSave} onDelete={handleCarDelete} onEdit={openEditor} />}
        {activeTab === 'inquiries' && <InquiryManager inquiries={inquiries} statuses={inquiryStatuses} currency={currency} onStatusChange={handleStatus} onSaveNote={handleNote} onDelete={handleInquiryDelete} filterUser={filterUser} clearUserFilter={() => setFilterUser(null)} initialStatusFilter={inquiryFilterSeed} />}
        {activeTab === 'users' && <UsersManagement users={users} inquiries={inquiries} currentUser={user} onRoleChange={handleRole} onStatusChange={handleUserStatus} onCreateUser={handleUserCreate} onUpdateUser={handleUserUpdate} onViewHistory={(account) => { setFilterUser(account); changeTab('inquiries') }} />}
        {activeTab === 'content' && <ContentManagement content={content} onSave={async (draft) => { try { await saveSiteContent(draft); notify('Website content saved and published.'); } catch (error) { notify(error.message, true); throw error } }} />}
        {activeTab === 'settings' && <SettingsManagement settings={settings} onSave={async (draft) => { try { await saveSiteSettings(draft); notify('Platform settings saved.'); } catch (error) { notify(error.message, true); throw error } }} />}
      </section>
    </div>
    {editorOpen && <CarEditor key={editingCar?.id || 'new-car'} car={editingCar} inventory={inventory} currency={currency} unitLabel={unitLabel} onSave={handleCarSave} onClose={() => setEditorOpen(false)} />}
  </main>
}
