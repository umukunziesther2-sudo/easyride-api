import { Router } from 'express'
import { prisma } from '../db.js'
import { attachOptionalUser, requireAuth, requireRole } from '../auth.js'

const router = Router()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const statuses = { Pending: 'PENDING', Confirmed: 'CONFIRMED', Completed: 'COMPLETED', Cancelled: 'CANCELLED' }
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function serializeContact(message) {
  return {
    id: `contact_${message.id}`, type: 'contact', userId: message.userId,
    customerName: message.customerName, customerEmail: message.customerEmail,
    customerPhone: message.customerPhone, carName: 'Contact message', carImage: '', carId: '',
    location: '', estimatedCost: 0, currency: 'ZAR', pickupDate: '', pickupTime: '', durationDays: 0,
    notes: message.message, internalNote: message.internalNote,
    status: message.status[0] + message.status.slice(1).toLowerCase(),
    submittedAt: message.createdAt.toISOString(), updatedAt: message.updatedAt.toISOString(),
  }
}

router.post('/', attachOptionalUser, async (request, response) => {
  const body = request.body || {}
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : ''
  const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase() : ''
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : ''
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (customerName.length < 2 || customerName.length > 120) return response.status(400).json({ error: 'Enter your name.' })
  if (!emailPattern.test(customerEmail) || customerEmail.length > 254) return response.status(400).json({ error: 'Enter a valid email address.' })
  if (customerPhone.length > 40) return response.status(400).json({ error: 'Phone number is too long.' })
  if (message.length < 2 || message.length > 12000) return response.status(400).json({ error: 'Enter a message.' })
  const saved = await prisma.contactMessage.create({ data: {
    userId: request.user?.id || null, customerName, customerEmail, customerPhone, message,
  } })
  response.status(201).json({ submission: serializeContact(saved) })
})

router.get('/mine', requireAuth, async (request, response) => {
  const messages = await prisma.contactMessage.findMany({ where: { userId: request.user.id }, orderBy: { createdAt: 'desc' } })
  response.json({ submissions: messages.map(serializeContact) })
})

router.get('/', requireAuth, requireRole('ADMIN'), async (_request, response) => {
  const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' } })
  response.json({ submissions: messages.map(serializeContact) })
})

router.patch('/:id', requireAuth, requireRole('ADMIN'), async (request, response) => {
  const id = request.params.id.replace(/^contact_/, '')
  if (!uuidPattern.test(id)) return response.status(400).json({ error: 'Choose a valid contact message.' })
  const current = await prisma.contactMessage.findUnique({ where: { id } })
  if (!current) return response.status(404).json({ error: 'That contact message could not be found.' })
  const data = {}
  if (request.body?.status !== undefined) {
    if (!statuses[request.body.status]) return response.status(400).json({ error: 'Choose a valid submission status.' })
    data.status = statuses[request.body.status]
  }
  if (request.body?.internalNote !== undefined) {
    if (typeof request.body.internalNote !== 'string') return response.status(400).json({ error: 'Enter a valid internal note.' })
    data.internalNote = request.body.internalNote.slice(0, 5000)
  }
  if (!Object.keys(data).length) return response.status(400).json({ error: 'No submission changes were provided.' })
  const saved = await prisma.contactMessage.update({ where: { id }, data })
  response.json({ submission: serializeContact(saved) })
})

router.delete('/:id', requireAuth, requireRole('ADMIN'), async (request, response) => {
  const id = request.params.id.replace(/^contact_/, '')
  if (!uuidPattern.test(id)) return response.status(400).json({ error: 'Choose a valid contact message.' })
  await prisma.contactMessage.delete({ where: { id } })
  response.json({ ok: true })
})

export default router
