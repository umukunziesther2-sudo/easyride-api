import jwt from 'jsonwebtoken'
import { prisma } from './db.js'

export const cookieName = process.env.AUTH_COOKIE_NAME || 'easyride_session'

function cookieOptions() {
  const sameSite = (process.env.AUTH_COOKIE_SAME_SITE || 'lax').toLowerCase()
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite: ['strict', 'lax', 'none'].includes(sameSite) ? sameSite : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  }
}

export function setSessionCookie(response, user) {
  const token = jwt.sign({ sub: user.id }, process.env.AUTH_JWT_SECRET, { expiresIn: '7d' })
  response.cookie(cookieName, token, cookieOptions())
}

export function clearSessionCookie(response) {
  response.clearCookie(cookieName, { ...cookieOptions(), maxAge: undefined })
}

export function publicUser(user) {
  if (!user) return null
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || '',
    preferredPickupLocation: user.preferredPickupLocation || '',
    role: user.role.toLowerCase(),
    isActive: user.isActive,
    createdAt: user.createdAt,
  }
}

export async function attachOptionalUser(request, _response, next) {
  try {
    const token = request.cookies?.[cookieName]
    if (token) {
      const payload = jwt.verify(token, process.env.AUTH_JWT_SECRET)
      if (typeof payload.sub === 'string') {
        const user = await prisma.user.findUnique({ where: { id: payload.sub } })
        if (user?.isActive) request.user = user
      }
    }
  } catch {
    // Invalid or expired cookies are treated as signed-out requests.
  }
  next()
}

export async function requireAuth(request, response, next) {
  try {
    const token = request.cookies?.[cookieName]
    if (!token) return response.status(401).json({ error: 'Please sign in to continue.' })
    const payload = jwt.verify(token, process.env.AUTH_JWT_SECRET)
    if (typeof payload.sub !== 'string') return response.status(401).json({ error: 'Your session has expired. Please sign in again.' })
    const user = await prisma.user.findUnique({ where: { id: payload.sub } })
    if (!user || !user.isActive) return response.status(401).json({ error: 'Your account is unavailable. Please contact EasyRide.' })
    request.user = user
    next()
  } catch {
    response.status(401).json({ error: 'Your session has expired. Please sign in again.' })
  }
}

export function requireRole(...roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return response.status(403).json({ error: 'You do not have access to this action.' })
    }
    next()
  }
}
