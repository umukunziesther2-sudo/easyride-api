import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../db.js'
import { clearSessionCookie, createSessionToken, publicUser, requireAuth, setSessionCookie } from '../auth.js'

const router = Router()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function cleanRegistration(body = {}) {
  return {
    fullName: typeof body.fullName === 'string' ? body.fullName.trim() : '',
    email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : '',
    phone: typeof body.phone === 'string' ? body.phone.trim() : '',
    password: typeof body.password === 'string' ? body.password : '',
  }
}

function validateRegistration(details) {
  if (details.fullName.length < 2 || details.fullName.length > 120) return 'Enter your full name.'
  if (!emailPattern.test(details.email) || details.email.length > 254) return 'Enter a valid email address.'
  if (details.phone && (details.phone.replace(/\D/g, '').length < 7 || details.phone.length > 40)) return 'Enter a valid phone number or leave it empty.'
  if (details.password.length < 8 || Buffer.byteLength(details.password, 'utf8') > 72) return 'Use a password between 8 and 72 characters.'
  return null
}

async function createAccount(request, response, role) {
  const details = cleanRegistration(request.body)
  const validationError = validateRegistration(details)
  if (validationError) return response.status(400).json({ error: validationError })

  const passwordHash = await bcrypt.hash(details.password, 12)
  try {
    const user = await prisma.user.create({
      data: {
        fullName: details.fullName,
        email: details.email,
        phone: details.phone,
        passwordHash,
        role,
      },
    })
    const token = createSessionToken(user)
    setSessionCookie(response, user, token)
    return response.status(201).json({ user: publicUser(user), token })
  } catch (error) {
    if (error?.code === 'P2002') return response.status(409).json({ error: 'An account with this email already exists. Log in instead.' })
    throw error
  }
}

router.post('/register', async (request, response) => createAccount(request, response, 'CUSTOMER'))
router.post('/register-renter', async (request, response) => createAccount(request, response, 'RENTER'))

router.post('/login', async (request, response) => {
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = typeof request.body?.password === 'string' ? request.body.password : ''
  if (!emailPattern.test(email) || !password || Buffer.byteLength(password, 'utf8') > 72) return response.status(400).json({ error: 'Enter a valid email address and password.' })

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return response.status(401).json({ error: 'Email or password is incorrect.' })
  }
  if (!user.isActive) return response.status(403).json({ error: 'This account is suspended. Contact EasyRide for help.' })
  const token = createSessionToken(user)
  setSessionCookie(response, user, token)
  response.json({ user: publicUser(user), token })
})

router.post('/logout', (_request, response) => {
  clearSessionCookie(response)
  response.json({ ok: true })
})

router.get('/me', requireAuth, (request, response) => {
  response.json({ user: publicUser(request.user) })
})

router.put('/profile', requireAuth, async (request, response) => {
  const fullName = typeof request.body?.fullName === 'string' ? request.body.fullName.trim() : ''
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const phone = typeof request.body?.phone === 'string' ? request.body.phone.trim() : ''
  const preferredPickupLocation = typeof request.body?.preferredPickupLocation === 'string' ? request.body.preferredPickupLocation.trim() : ''
  const currentPassword = typeof request.body?.currentPassword === 'string' ? request.body.currentPassword : ''
  const newPassword = typeof request.body?.newPassword === 'string' ? request.body.newPassword : ''

  if (fullName.length < 2 || fullName.length > 120) return response.status(400).json({ error: 'Enter your full name.' })
  if (!emailPattern.test(email) || email.length > 254) return response.status(400).json({ error: 'Enter a valid email address.' })
  if (phone && (phone.replace(/\D/g, '').length < 7 || phone.length > 40)) return response.status(400).json({ error: 'Enter a valid phone number or leave it empty.' })
  if (preferredPickupLocation.length > 240) return response.status(400).json({ error: 'Pickup location is too long.' })

  const data = { fullName, email, phone, preferredPickupLocation }
  if (newPassword) {
    if (newPassword.length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72) return response.status(400).json({ error: 'Use a password between 8 and 72 characters.' })
    if (!currentPassword || !(await bcrypt.compare(currentPassword, request.user.passwordHash))) {
      return response.status(400).json({ error: 'Current password is incorrect.' })
    }
    data.passwordHash = await bcrypt.hash(newPassword, 12)
  }

  try {
    const user = await prisma.user.update({ where: { id: request.user.id }, data })
    response.json({ user: publicUser(user) })
  } catch (error) {
    if (error?.code === 'P2002') return response.status(409).json({ error: 'That email is already being used by another account.' })
    throw error
  }
})

router.post('/password-reset', async (request, response) => {
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  if (!emailPattern.test(email) || email.length > 254) return response.status(400).json({ error: 'Enter a valid email address.' })
  response.status(503).json({ error: 'Secure password reset is not available yet because verified email delivery is not configured. Please contact EasyRide support.' })
})

export default router
