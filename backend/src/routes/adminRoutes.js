import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../db.js'
import { publicUser, requireAuth, requireRole } from '../auth.js'

const router = Router()
const roles = { customer: 'CUSTOMER', renter: 'RENTER', admin: 'ADMIN' }
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

router.use(requireAuth, requireRole('ADMIN'))

router.get('/users', async (_request, response) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { bookings: true, contactMessages: true } } },
  })
  response.json({ users: users.map((user) => ({ ...publicUser(user), totalInquiries: user._count.bookings + user._count.contactMessages })) })
})

router.post('/users', async (request, response) => {
  const fullName = typeof request.body?.fullName === 'string' ? request.body.fullName.trim() : ''
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const phone = typeof request.body?.phone === 'string' ? request.body.phone.trim() : ''
  const password = typeof request.body?.password === 'string' ? request.body.password : ''
  const role = typeof request.body?.role === 'string' ? roles[request.body.role.toLowerCase()] : null
  if (fullName.length < 2 || fullName.length > 120) return response.status(400).json({ error: 'Enter a name between 2 and 120 characters.' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return response.status(400).json({ error: 'Enter a valid email address.' })
  if (phone && (phone.replace(/\D/g, '').length < 7 || phone.length > 40)) return response.status(400).json({ error: 'Enter a valid phone number or leave it empty.' })
  if (!role) return response.status(400).json({ error: 'Choose a valid account role.' })
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) return response.status(400).json({ error: 'Use a password between 8 and 72 characters.' })
  try {
    const passwordHash = await bcrypt.hash(password, 12)
    const user = await prisma.user.create({ data: { fullName, email, phone, passwordHash, role } })
    response.status(201).json({ user: { ...publicUser(user), totalInquiries: 0 } })
  } catch (error) {
    if (error?.code === 'P2002') return response.status(409).json({ error: 'An account with this email already exists.' })
    throw error
  }
})

router.patch('/users/:id', async (request, response) => {
  const userId = request.params.id
  if (!uuidPattern.test(userId)) return response.status(400).json({ error: 'Choose a valid account.' })
  const current = await prisma.user.findUnique({ where: { id: userId } })
  if (!current) return response.status(404).json({
    error: 'No account exists with this ID. Get the current account IDs from GET /api/admin/users and retry with the matching id.',
    code: 'ACCOUNT_NOT_FOUND',
    hint: 'Copy the id field from the account you want to edit. Names, email addresses, and sample UUIDs are not valid account IDs.',
  })

  const data = {}
  if (request.body?.fullName !== undefined) {
    if (typeof request.body.fullName !== 'string' || request.body.fullName.trim().length < 2 || request.body.fullName.trim().length > 120) return response.status(400).json({ error: 'Enter a name between 2 and 120 characters.' })
    data.fullName = request.body.fullName.trim()
  }
  if (request.body?.email !== undefined) {
    if (typeof request.body.email !== 'string' || !emailPattern.test(request.body.email.trim()) || request.body.email.trim().length > 254) return response.status(400).json({ error: 'Enter a valid email address.' })
    data.email = request.body.email.trim().toLowerCase()
  }
  if (request.body?.phone !== undefined) {
    if (typeof request.body.phone !== 'string' || (request.body.phone.trim() && (request.body.phone.trim().replace(/\D/g, '').length < 7 || request.body.phone.trim().length > 40))) return response.status(400).json({ error: 'Enter a valid phone number or leave it empty.' })
    data.phone = request.body.phone.trim()
  }
  if (request.body?.preferredPickupLocation !== undefined) {
    if (typeof request.body.preferredPickupLocation !== 'string' || request.body.preferredPickupLocation.trim().length > 240) return response.status(400).json({ error: 'Enter a pickup location shorter than 240 characters.' })
    data.preferredPickupLocation = request.body.preferredPickupLocation.trim()
  }
  if (request.body?.password !== undefined && request.body.password !== '') {
    if (typeof request.body.password !== 'string' || request.body.password.length < 8 || Buffer.byteLength(request.body.password, 'utf8') > 72) return response.status(400).json({ error: 'Use a password between 8 and 72 characters.' })
    data.passwordHash = await bcrypt.hash(request.body.password, 12)
  }
  if (request.body?.role !== undefined) {
    const role = typeof request.body.role === 'string' ? roles[request.body.role.toLowerCase()] : null
    if (!role) return response.status(400).json({ error: 'Choose a valid account role.' })
    data.role = role
  }
  if (request.body?.isActive !== undefined) {
    if (typeof request.body.isActive !== 'boolean') return response.status(400).json({ error: 'Choose whether the account is active or suspended.' })
    data.isActive = request.body.isActive
  }
  if (!Object.keys(data).length) return response.status(400).json({ error: 'No account changes were provided.' })
  if (userId === request.user.id && data.isActive === false) return response.status(400).json({ error: 'You cannot suspend your own account.' })

  const removesActiveAdmin = current.role === 'ADMIN' && current.isActive && (
    (data.role && data.role !== 'ADMIN') || data.isActive === false
  )
  if (removesActiveAdmin) {
    const activeAdmins = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } })
    if (activeAdmins < 2) return response.status(400).json({ error: 'At least one active admin account must remain.' })
  }

  try {
    const user = await prisma.user.update({ where: { id: userId }, data })
    response.json({ user: publicUser(user) })
  } catch (error) {
    if (error?.code === 'P2002') return response.status(409).json({ error: 'That email is already being used by another account.' })
    throw error
  }
})

export default router
