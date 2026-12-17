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

export function createSessionToken(user) {
  return jwt.sign({ sub: user.id }, process.env.AUTH_JWT_SECRET, { expiresIn: '7d' })
}

export function setSessionCookie(response, user, token = createSessionToken(user)) {
  response.cookie(cookieName, token, cookieOptions())
  return token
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
    const token = getSessionToken(request)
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

function getSessionToken(request) {
  const authorization = request.get('authorization')
  if (authorization !== undefined) {
    const match = /^Bearer\s+(.+)$/i.exec(authorization.trim())
    return match?.[1] || ''
  }
  return request.cookies?.[cookieName] || ''
}

export async function requireAuth(request, response, next) {
  const token = getSessionToken(request)
  if (!token) {
    response.setHeader('WWW-Authenticate', 'Bearer realm="EasyRide API"')
    return response.status(401).json({ error: 'Please sign in to continue.' })
  }

  let payload
  try {
    payload = jwt.verify(token, process.env.AUTH_JWT_SECRET)
  } catch {
    response.setHeader('WWW-Authenticate', 'Bearer realm="EasyRide API", error="invalid_token"')
    return response.status(401).json({ error: 'Your session has expired. Please sign in again.' })
  }

  if (typeof payload.sub !== 'string') {
    response.setHeader('WWW-Authenticate', 'Bearer realm="EasyRide API", error="invalid_token"')
    return response.status(401).json({ error: 'Your session has expired. Please sign in again.' })
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: payload.sub } })
    if (!user || !user.isActive) return response.status(401).json({ error: 'Your account is unavailable. Please contact EasyRide.' })
    request.user = user
    next()
  } catch (error) {
    next(error)
  }
}

export function requireRole(...roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      const roleName = (role) => role.toLowerCase()
      const requiredRoles = roles.map(roleName)
      const currentRole = request.user ? roleName(request.user.role) : 'unknown'
      const article = /^[aeiou]/i.test(requiredRoles[0] || '') ? 'an' : 'a'
      const roleDescription = requiredRoles.length === 1
        ? `${article} ${requiredRoles[0]} account`
        : `${article} ${requiredRoles.slice(0, -1).join(', ')} or ${requiredRoles.at(-1)} account`
      const message = `This action requires ${roleDescription}. Your account role is ${currentRole}.`
      return response.status(403).json({
        error: message,
        code: 'ROLE_REQUIRED',
        currentRole,
        requiredRoles,
      })
    }
    next()
  }
}
