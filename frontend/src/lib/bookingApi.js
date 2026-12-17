import { apiRequest } from './apiClient.js'
import { deleteAdminContact, getAdminContacts, getMyContacts, updateAdminContact } from './contactApi.js'

export async function submitBooking(booking) {
  const result = await apiRequest('bookings', { method: 'POST', body: JSON.stringify(booking) })
  return result.booking
}

export async function getAdminBookings() {
  const [bookingsResult, contacts] = await Promise.all([apiRequest('bookings'), getAdminContacts()])
  return [...(bookingsResult.bookings || []), ...contacts].sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt))
}

export async function getRenterBookings() {
  const result = await apiRequest('bookings')
  return result.bookings || []
}

export async function getMyBookings() {
  const [bookingsResult, contacts] = await Promise.all([apiRequest('bookings/mine'), getMyContacts()])
  return [...(bookingsResult.bookings || []), ...contacts].sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt))
}

export async function updateAdminBooking(id, changes) {
  if (id.startsWith('contact_')) return updateAdminContact(id, changes)
  const result = await apiRequest('bookings', { method: 'PATCH', body: JSON.stringify({ id, ...changes }) })
  return result.booking
}

export function deleteAdminBooking(id) {
  if (id.startsWith('contact_')) return deleteAdminContact(id)
  return apiRequest(`bookings?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
}
