import { apiRequest } from './apiClient.js'

export async function getCurrentUser() {
  const result = await apiRequest('auth/me')
  return result.user
}

export async function loginRequest(credentials) {
  const result = await apiRequest('auth/login', { method: 'POST', body: JSON.stringify(credentials) })
  return result.user
}

export async function registerRequest(details) {
  const result = await apiRequest('auth/register', { method: 'POST', body: JSON.stringify(details) })
  return result.user
}

export async function registerRenterRequest(details) {
  const result = await apiRequest('auth/register-renter', { method: 'POST', body: JSON.stringify(details) })
  return result.user
}

export function logoutRequest() {
  return apiRequest('auth/logout', { method: 'POST', body: '{}' })
}

export async function updateProfileRequest(details) {
  const result = await apiRequest('auth/profile', { method: 'PUT', body: JSON.stringify(details) })
  return result.user
}

export async function resetPasswordRequest(details) {
  const result = await apiRequest('auth/password-reset', { method: 'POST', body: JSON.stringify(details) })
  return result
}

export async function listUsersRequest() {
  const result = await apiRequest('admin/users')
  return result.users || []
}

export async function updateUserRequest(id, changes) {
  const result = await apiRequest(`admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(changes) })
  return result.user
}

export async function createManagedUserRequest(details) {
  const result = await apiRequest('admin/users', { method: 'POST', body: JSON.stringify(details) })
  return result.user
}
