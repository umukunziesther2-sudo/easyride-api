import { createHash } from 'node:crypto'
import { Router } from 'express'
import { prisma } from '../db.js'
import { requireAuth, requireRole } from '../auth.js'

const router = Router()
const idPattern = /^[a-z0-9][a-z0-9-]{1,119}$/i
const imageDataPattern = /^data:image\/(png|jpe?g|webp|avif);base64,([a-z\d+/]+=*)$/i

function serializeCar(car, rented = false) {
  return {
    ...car,
    listedAvailable: car.available,
    available: car.available && !rented,
    rented,
    ownerName: car.owner?.fullName || '',
    listedAt: car.listedAt.toISOString(),
    createdAt: car.createdAt.toISOString(),
    updatedAt: car.updatedAt.toISOString(),
  }
}

function parseCar(body = {}) {
  const text = (key, max, fallback = '') => typeof body[key] === 'string' ? body[key].trim().slice(0, max) : fallback
  const name = text('name', 180)
  const category = text('category', 80)
  const bodyType = text('bodyType', 80)
  const transmission = text('transmission', 40)
  const fuelType = text('fuelType', 40)
  const year = Number(body.year)
  const pricePerDay = Number(body.pricePerDay)
  const seats = Number(body.seats)
  if (name.length < 2 || !category || !bodyType || !transmission || !fuelType) throw new Error('Complete the vehicle name, category, body type, transmission, and fuel type.')
  if (!Number.isInteger(year) || year < 1990 || year > new Date().getFullYear() + 2) throw new Error('Enter a valid vehicle year.')
  if (!Number.isFinite(pricePerDay) || pricePerDay < 1 || pricePerDay > 1_000_000_000) throw new Error('Enter a valid vehicle price.')
  if (!Number.isInteger(seats) || seats < 1 || seats > 12) throw new Error('Enter a seating capacity between 1 and 12.')
  const list = (key, maxLength) => Array.isArray(body[key])
    ? body[key].filter((item) => typeof item === 'string').map((item) => item.trim().slice(0, maxLength)).filter(Boolean).slice(0, 30)
    : []
  const gallery = list('gallery', 5000)
  const image = text('image', 5000) || gallery[0] || ''
  if (!image) throw new Error('Add a primary image URL or upload a vehicle image.')
  return {
    name, year, category, bodyType, pricePerDay, transmission, fuelType, seats,
    dailyKm: text('dailyKm', 80), engine: text('engine', 120), luggage: text('luggage', 120),
    available: typeof body.available === 'boolean' ? body.available : true,
    image, gallery: gallery.length ? gallery : [image],
    description: typeof body.description === 'string' ? body.description.slice(0, 12000) : '',
    features: list('features', 180),
  }
}

router.get('/', async (_request, response) => {
  const cars = await prisma.carListing.findMany({ include: { owner: { select: { fullName: true } } }, orderBy: { listedAt: 'desc' } })
  const activeBookings = cars.length ? await prisma.bookingRequest.findMany({
    where: { carId: { in: cars.map((car) => car.id) }, status: 'CONFIRMED' },
    select: { carId: true },
  }) : []
  const rentedCarIds = new Set(activeBookings.map((booking) => booking.carId))
  response.json({ cars: cars.map((car) => serializeCar(car, rentedCarIds.has(car.id))) })
})

router.post('/upload', requireAuth, requireRole('ADMIN', 'RENTER'), async (request, response) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim()
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim()
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim()
  if (!cloudName || !apiKey || !apiSecret) return response.status(503).json({ error: 'Vehicle image uploads are not configured on the server.' })
  const data = typeof request.body?.image === 'string' ? request.body.image : ''
  const match = data.match(imageDataPattern)
  if (!match || Buffer.byteLength(data, 'utf8') > 6 * 1024 * 1024 || Buffer.from(match[2], 'base64').byteLength > 4 * 1024 * 1024) {
    return response.status(400).json({ error: 'Choose a valid image smaller than 4 MB.' })
  }
  const timestamp = Math.floor(Date.now() / 1000)
  const folder = 'easyride/cars'
  const signature = createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest('hex')
  const form = new URLSearchParams({ file: data, api_key: apiKey, timestamp: String(timestamp), folder, signature })
  let upload
  try {
    upload = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form,
    })
  } catch {
    return response.status(502).json({ error: 'Could not reach Cloudinary. Check the server connection and try again.' })
  }
  const result = await upload.json().catch(() => ({}))
  if (!upload.ok || typeof result.secure_url !== 'string') {
    console.error('Cloudinary vehicle image upload failed:', result.error?.message || upload.status)
    const reason = typeof result.error?.message === 'string' ? ` ${result.error.message.slice(0, 220)}` : ''
    return response.status(502).json({ error: `The image upload failed.${reason}` })
  }
  response.status(201).json({ url: result.secure_url })
})

router.get('/:id', async (request, response) => {
  const car = await prisma.carListing.findUnique({ where: { id: request.params.id }, include: { owner: { select: { fullName: true } } } })
  if (!car) return response.status(404).json({ error: 'That vehicle could not be found.' })
  const activeBooking = await prisma.bookingRequest.findFirst({ where: { carId: car.id, status: 'CONFIRMED' }, select: { id: true } })
  response.json({ car: serializeCar(car, Boolean(activeBooking)) })
})

router.post('/', requireAuth, requireRole('ADMIN', 'RENTER'), async (request, response) => {
  let data
  try { data = parseCar(request.body) } catch (error) { return response.status(400).json({ error: error.message }) }
  const id = typeof request.body?.id === 'string' ? request.body.id.trim() : ''
  if (!idPattern.test(id)) return response.status(400).json({ error: 'The vehicle ID must contain only letters, numbers, and hyphens.' })
  let car
  try {
    car = await prisma.carListing.create({
      data: { id, ...data, ownerId: request.user.role === 'RENTER' ? request.user.id : null },
      include: { owner: { select: { fullName: true } } },
    })
  } catch (error) {
    if (error?.code === 'P2002') return response.status(409).json({ error: 'A vehicle with this ID already exists.' })
    throw error
  }
  response.status(201).json({ car: serializeCar(car) })
})

router.put('/:id', requireAuth, requireRole('ADMIN', 'RENTER'), async (request, response) => {
  let data
  try { data = parseCar(request.body) } catch (error) { return response.status(400).json({ error: error.message }) }
  const current = await prisma.carListing.findUnique({ where: { id: request.params.id } })
  if (!current) return response.status(404).json({ error: 'That vehicle could not be found.' })
  if (request.user.role === 'RENTER' && current.ownerId !== request.user.id) return response.status(403).json({ error: 'You can only edit vehicles that you listed.' })
  const car = await prisma.carListing.update({
    where: { id: current.id }, data,
    include: { owner: { select: { fullName: true } } },
  })
  const activeBooking = await prisma.bookingRequest.findFirst({ where: { carId: car.id, status: 'CONFIRMED' }, select: { id: true } })
  response.json({ car: serializeCar(car, Boolean(activeBooking)) })
})

router.delete('/:id', requireAuth, requireRole('ADMIN', 'RENTER'), async (request, response) => {
  const current = await prisma.carListing.findUnique({ where: { id: request.params.id } })
  if (!current) return response.status(404).json({ error: 'That vehicle could not be found.' })
  if (request.user.role === 'RENTER' && current.ownerId !== request.user.id) return response.status(403).json({ error: 'You can only remove vehicles that you listed.' })
  await prisma.carListing.delete({ where: { id: current.id } })
  response.json({ ok: true })
})

export default router
