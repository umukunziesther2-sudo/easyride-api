import { apiRequest } from './apiClient.js'

export async function getSiteConfiguration() {
  return apiRequest('site-config')
}

export async function updateSiteConfiguration(changes) {
  return apiRequest('site-config', { method: 'PUT', body: JSON.stringify(changes) })
}
