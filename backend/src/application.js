import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import swaggerUi from 'swagger-ui-express'
import openApiDocument from './openapi.js'
import authRoutes from './routes/authRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import bookingRoutes from './routes/bookingRoutes.js'
import carRoutes from './routes/carRoutes.js'
import siteRoutes from './routes/siteRoutes.js'
import contactRoutes from './routes/contactRoutes.js'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.')
if (!process.env.AUTH_JWT_SECRET || process.env.AUTH_JWT_SECRET.length < 32) {
  throw new Error('AUTH_JWT_SECRET must contain at least 32 characters. Copy backend/.env.example and set a private random value.')
}

const app = express()
const configuredOrigins = (process.env.FRONTEND_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',').map((origin) => origin.trim()).filter(Boolean)
const vercelOrigins = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
  .filter(Boolean).map((domain) => `https://${domain.replace(/^https?:\/\//, '')}`)
const allowedOrigins = new Set([
  'https://easyride1.vercel.app',
  'https://easyride2.vercel.app',
  'http://localhost:4000',
  'http://127.0.0.1:4000',
  ...vercelOrigins,
  ...configuredOrigins,
])

app.disable('x-powered-by')
if (process.env.VERCEL === '1') app.set('trust proxy', true)

function successMessageFor(request, statusCode, path) {
  if (request.method === 'POST' && path === '/api/auth/login') return 'Signed in successfully.'
  if (request.method === 'POST' && path === '/api/auth/logout') return 'Session cookie cleared. Remove any saved Bearer token in Authorize to sign out of Swagger.'
  if (request.method === 'POST' && ['/api/auth/register', '/api/auth/register-renter'].includes(path)) return 'Account created successfully.'
  if (request.method === 'POST' && path === '/api/bookings') return 'Booking request submitted successfully.'
  if (request.method === 'POST' && path === '/api/contact') return 'Contact message submitted successfully.'
  if (request.method === 'POST' && path === '/api/cars/upload') return 'Vehicle photo uploaded successfully.'
  if (request.method === 'DELETE') return 'Deleted successfully.'
  if (['PATCH', 'PUT'].includes(request.method)) return 'Changes saved successfully.'
  if (statusCode === 201) return 'Created successfully.'
  return 'Request completed successfully.'
}

app.use((request, response, next) => {
  const sendJson = response.json
  const originalPath = request.originalUrl.split('?')[0]
  response.json = function addResponseMessage(body) {
    if (originalPath !== '/api/openapi.json' && body && typeof body === 'object' && !Array.isArray(body) && !Buffer.isBuffer(body)) {
      const message = typeof body.error === 'string'
        ? body.error
        : typeof body.message === 'string' && body.message.trim()
          ? body.message
          : response.statusCode >= 400
            ? 'The request could not be completed.'
            : successMessageFor(request, response.statusCode, originalPath)
      body = { ...body, message }
    }
    return sendJson.call(this, body)
  }
  next()
})

app.use(helmet())
app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true)
    return callback(new Error('This frontend origin is not allowed by the API.'))
  },
}))
app.use('/api/cars/upload', express.json({ limit: '7mb' }))
app.use(express.json({ limit: '32kb' }))
app.use(cookieParser())

const authLimitOptions = { windowMs: 15 * 60 * 1000, standardHeaders: 'draft-8', legacyHeaders: false }
const loginLimiter = rateLimit({ ...authLimitOptions, limit: 20 })
const registrationLimiter = rateLimit({ ...authLimitOptions, limit: 15 })
const passwordResetLimiter = rateLimit({ ...authLimitOptions, limit: 5 })
app.get(['/', '/api'], (_request, response) => response.json({
  name: 'EasyRide API',
  status: 'ok',
  health: '/api/health',
  documentation: '/api/docs',
  openapi: '/api/openapi.json',
}))
app.get('/api/health', (_request, response) => response.json({ status: 'ok' }))
app.get('/api/openapi.json', (_request, response) => response.json(openApiDocument))
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument, {
  customSiteTitle: 'EasyRide API Documentation',
  swaggerOptions: {
    persistAuthorization: true,
    withCredentials: true,
    displayRequestDuration: true,
  },
}))
app.use('/api/auth/login', loginLimiter)
app.use('/api/auth/register', registrationLimiter)
app.use('/api/auth/register-renter', registrationLimiter)
app.use('/api/auth/password-reset', passwordResetLimiter)
app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/bookings', bookingRoutes)
app.use('/api/cars', carRoutes)
app.use('/api/site-config', siteRoutes)
app.use('/api/contact', contactRoutes)

app.use((request, response) => response.status(404).json({ error: 'API endpoint not found.' }))
app.use((error, _request, response, next) => {
  if (response.headersSent) return next(error)
  if (error?.code === 'P2025') return response.status(404).json({ error: 'The requested record could not be found.' })
  if (error?.type === 'entity.parse.failed') return response.status(400).json({ error: 'The request body contains invalid JSON.' })
  if (error?.message === 'This frontend origin is not allowed by the API.') return response.status(403).json({ error: error.message })
  console.error('EasyRide API request failed:', error)
  response.status(500).json({ error: 'The request could not be completed. Please try again.' })
})

export default app
