import 'dotenv/config'
import express from 'express'
import app from './dist/src/application.js'

if (typeof express !== 'function' || typeof app !== 'function' || typeof app.use !== 'function') {
  throw new Error('The compiled EasyRide Express application is unavailable. Run npm run build before deployment.')
}

export default app
