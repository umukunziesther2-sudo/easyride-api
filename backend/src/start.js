import 'dotenv/config'
import app from './application.js'
import { prisma } from './db.js'

const port = Number(process.env.PORT) || 4000
const server = app.listen(port, async () => {
  try {
    await prisma.$connect()
    console.log(`EasyRide Express API listening on port ${port}`)
  } catch (error) {
    console.error('Could not connect to PostgreSQL:', error.message)
    server.close(() => process.exit(1))
  }
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await prisma.$disconnect()
      process.exit(0)
    })
  })
}
