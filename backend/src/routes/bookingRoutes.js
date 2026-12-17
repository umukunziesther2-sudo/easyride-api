import { Router } from 'express'
import { prisma } from '../db.js'
import { attachOptionalUser, requireAuth, requireRole } from '../auth.js'

const router = Router()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const validStatuses = { Pending: 'PENDING', Confirmed: 'CONFIRMED', Completed: 'COMPLETED', Cancelled: 'CANCELLED' }

function serializeBooking(booking) {
  return {
    id: `booking_${booking.id}`,
    userId: booking.userId,
    carOwnerId: booking.carOwnerId,
    customerName: booking.customerName,
    customerEmail: booking.customerEmail,
    customerPhone: booking.customerPhone,
    carId: booking.carId,
    carName: booking.carName,
    carYear: booking.carYear,
    carImage: booking.carImage,
    dailyRate: booking.dailyRate,
    currency: booking.currency,
    pricingUnit: booking.pricingUnit,
    estimatedCost: booking.estimatedCost,
    location: booking.location,
    pickupDate: booking.pickupDate,
    pickupTime: booking.pickupTime,
    durationDays: booking.durationDays,
    notes: booking.notes,
    internalNote: booking.internalNote,
    status: booking.status[0] + booking.status.slice(1).toLowerCase(),
    submittedAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
  }
}

function idFromRequest(value) {
  return typeof value === 'string' ? value.replace(/^booking_/, '') : ''
}

router.post('/', attachOptionalUser, async (request, response) => {
  const body = request.body || {}
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : ''
  const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase() : ''
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : ''
  const carId = typeof body.carId === 'string' ? body.carId.trim() : ''
  const location = typeof body.location === 'string' ? body.location.trim() : ''
  const durationDays = Number(body.durationDays)
  const pickupDate = typeof body.pickupDate === 'string' ? body.pickupDate.trim() : ''
  const pickupTime = typeof body.pickupTime === 'string' ? body.pickupTime.trim() : ''

  if (customerName.length < 2 || customerName.length > 120) return response.status(400).json({ error: 'Enter your name.' })
  if (!emailPattern.test(customerEmail) || customerEmail.length > 254) return response.status(400).json({ error: 'Enter a valid email address.' })
  if (!carId || carId.length > 120) return response.status(400).json({ error: 'Choose a valid car.' })
  if (!location || location.length > 240) return response.status(400).json({ error: 'Enter a pickup or delivery location.' })
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365) return response.status(400).json({ error: 'Choose a rental duration between 1 and 365 days.' })
  if (customerPhone && customerPhone.length > 40) return response.status(400).json({ error: 'Phone number is too long.' })
  if (pickupDate && (!/^\d{4}-\d{2}-\d{2}$/.test(pickupDate) || Number.isNaN(Date.parse(`${pickupDate}T00:00:00Z`)) || new Date(`${pickupDate}T00:00:00Z`).toISOString().slice(0, 10) !== pickupDate)) {
    return response.status(400).json({ error: 'Enter a valid pickup date in YYYY-MM-DD format.' })
  }
  if (pickupTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(pickupTime)) return response.status(400).json({ error: 'Enter a valid pickup time in HH:MM 24-hour format.' })
  const car = await prisma.carListing.findUnique({ where: { id: carId } })
  if (!car) return response.status(404).json({ error: 'That car is no longer listed. Please choose another vehicle.' })
  if (!car.available) return response.status(409).json({ error: 'That car is currently unavailable. Please choose another vehicle.' })
  const activeBooking = await prisma.bookingRequest.findFirst({ where: { carId, status: 'CONFIRMED' }, select: { id: true } })
  if (activeBooking) return response.status(409).json({ error: 'That car is currently rented. Please choose another vehicle.' })
  const configuration = await prisma.siteConfiguration.findUnique({ where: { id: 'main' }, select: { settings: true } })
  const settings = configuration?.settings && typeof configuration.settings === 'object' ? configuration.settings : {}
  const currency = typeof settings.currency === 'string' && /^[A-Z]{3,8}$/.test(settings.currency) ? settings.currency : 'ZAR'
  const pricingUnit = settings.pricingUnit === 'trip' ? 'trip' : 'day'
  const estimatedCost = car.pricePerDay * (pricingUnit === 'trip' ? 1 : durationDays)

  const booking = await prisma.bookingRequest.create({
    data: {
      userId: request.user?.id || null,
      carOwnerId: car.ownerId,
      customerName,
      customerEmail,
      customerPhone,
      carId,
      carName: car.name,
      carYear: car.year,
      carImage: car.image.slice(0, 4000),
      dailyRate: car.pricePerDay,
      currency,
      pricingUnit,
      estimatedCost,
      location,
      pickupDate,
      pickupTime,
      durationDays,
      notes: typeof body.notes === 'string' ? body.notes.slice(0, 5000) : '',
    },
  })
  response.status(201).json({ booking: serializeBooking(booking) })
})

router.get('/mine', requireAuth, async (request, response) => {
  const bookings = await prisma.bookingRequest.findMany({
    where: { userId: request.user.id },
    orderBy: { createdAt: 'desc' },
  })
  response.json({ bookings: bookings.map(serializeBooking) })
})

router.get('/', requireAuth, requireRole('ADMIN', 'RENTER'), async (request, response) => {
  const bookings = await prisma.bookingRequest.findMany({
    where: request.user.role === 'ADMIN' ? undefined : { carOwnerId: request.user.id },
    orderBy: { createdAt: 'desc' },
  })
  response.json({ bookings: bookings.map(serializeBooking) })
})

router.patch('/', requireAuth, requireRole('ADMIN', 'RENTER'), async (request, response) => {
  const id = idFromRequest(request.body?.id)
  if (!uuidPattern.test(id)) return response.status(400).json({ error: 'Choose a valid booking.' })
  const current = await prisma.bookingRequest.findUnique({ where: { id } })
  if (!current) return response.status(404).json({ error: 'That booking could not be found.' })

  const data = {}
  if (request.body?.status !== undefined) {
    const status = validStatuses[request.body.status]
    if (!status) return response.status(400).json({ error: 'Choose a valid booking status.' })
    if (request.user.role === 'RENTER') {
      if (current.carOwnerId !== request.user.id || current.status !== 'PENDING' || !['CONFIRMED', 'CANCELLED'].includes(status)) {
        return response.status(403).json({ error: 'You can only approve or reject pending requests for your listed cars.' })
      }
    }
    data.status = status
  }
  if (request.body?.internalNote !== undefined) {
    if (request.user.role !== 'ADMIN') return response.status(403).json({ error: 'Only admins can add internal notes.' })
    if (typeof request.body.internalNote !== 'string') return response.status(400).json({ error: 'Enter a valid internal note.' })
    data.internalNote = request.body.internalNote.slice(0, 5000)
  }
  if (!Object.keys(data).length) return response.status(400).json({ error: 'No booking changes were provided.' })
  let booking
  if (data.status === 'CONFIRMED') {
    let outcome
    try {
      outcome = await prisma.$transaction(async (transaction) => {
        const latest = await transaction.bookingRequest.findUnique({ where: { id } })
        if (!latest) return { error: { status: 404, message: 'That booking could not be found.' } }
        if (request.user.role === 'RENTER' && (latest.carOwnerId !== request.user.id || latest.status !== 'PENDING')) {
          return { error: { status: 403, message: 'You can only approve pending requests for your listed cars.' } }
        }
        const car = await transaction.carListing.findUnique({ where: { id: latest.carId } })
        if (!car || !car.available) return { error: { status: 409, message: 'This car is unavailable and cannot be confirmed.' } }
        const activeBooking = await transaction.bookingRequest.findFirst({
          where: { carId: latest.carId, status: 'CONFIRMED', id: { not: latest.id } },
          select: { id: true },
        })
        if (activeBooking) return { error: { status: 409, message: 'This car already has an active rental.' } }
        return { booking: await transaction.bookingRequest.update({ where: { id }, data }) }
      }, { isolationLevel: 'Serializable' })
    } catch (error) {
      if (error?.code === 'P2034') return response.status(409).json({ error: 'Another rental for this car was confirmed first. Refresh the car list and try again.' })
      throw error
    }
    if (outcome.error) return response.status(outcome.error.status).json({ error: outcome.error.message })
    booking = outcome.booking
  } else {
    booking = await prisma.bookingRequest.update({ where: { id }, data })
  }
  response.json({ booking: serializeBooking(booking) })
})

router.delete('/', requireAuth, requireRole('ADMIN'), async (request, response) => {
  const id = idFromRequest(request.query.id)
  if (!uuidPattern.test(id)) return response.status(400).json({ error: 'Choose a valid booking.' })
  await prisma.bookingRequest.delete({ where: { id } }).catch((error) => {
    if (error?.code === 'P2025') return null
    throw error
  })
  response.json({ ok: true })
})

export default router
