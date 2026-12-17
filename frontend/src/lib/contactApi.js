import { apiRequest } from './apiClient.js'

export async function submitContact(message) {
  const result = await apiRequest('contact', { method: 'POST', body: JSON.stringify(message) })
  return result.submission
}

export async function getAdminContacts() {
  const result = await apiRequest('contact')
  return result.submissions || []
}

export async function getMyContacts() {
  const result = await apiRequest('contact/mine')
  return result.submissions || []
}

export async function updateAdminContact(id, changes) {
  const result = await apiRequest(`contact/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(changes) })
  return result.submission
}

export function deleteAdminContact(id) {
  return apiRequest(`contact/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
