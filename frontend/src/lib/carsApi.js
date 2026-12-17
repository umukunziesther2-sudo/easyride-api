import { apiRequest } from './apiClient.js'

export async function getCars() {
  const result = await apiRequest('cars')
  return result.cars || []
}

export async function createCar(car) {
  const result = await apiRequest('cars', { method: 'POST', body: JSON.stringify(car) })
  return result.car
}

export async function updateCar(id, car) {
  const result = await apiRequest(`cars/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(car) })
  return result.car
}

export function deleteCarRequest(id) {
  return apiRequest(`cars/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function uploadCarImage(file) {
  const image = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('That image could not be read. Try another image.'))
    reader.readAsDataURL(file)
  })
  const result = await apiRequest('cars/upload', { method: 'POST', body: JSON.stringify({ image }) })
  return result.url
}
