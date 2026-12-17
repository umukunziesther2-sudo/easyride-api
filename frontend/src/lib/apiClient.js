const API_ROOT = (import.meta.env.PROD
  ? '/api'
  : (import.meta.env.VITE_EASYRIDE_API_URL || '/api')).replace(/\/+$/, '')

export async function apiRequest(path, options = {}) {
  let response
  try {
    const headers = { ...(options.headers || {}) }
    if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json'
    response = await fetch(`${API_ROOT}/${path.replace(/^\/+/, '')}`, {
      credentials: 'include',
      ...options,
      headers,
    })
  } catch {
    throw new Error('Could not reach the EasyRide API. Make sure the Node.js Express backend is running.')
  }

  let result = {}
  try { result = await response.json() } catch { /* status message below */ }
  if (!response.ok) throw new Error(result.error || 'The request could not be completed.')
  return result
}
