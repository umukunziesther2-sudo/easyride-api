import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { prisma } from '../src/db.js'

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD || ''
const fullName = (process.env.ADMIN_NAME || 'EasyRide Admin').trim()

if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Set a valid ADMIN_EMAIL before running this command.')
if (password.length < 12 || password.length > 72) throw new Error('ADMIN_PASSWORD must be between 12 and 72 characters.')

try {
  const passwordHash = await bcrypt.hash(password, 12)
  await prisma.user.upsert({
    where: { email },
    create: { email, fullName, passwordHash, role: 'ADMIN', isActive: true },
    update: { fullName, passwordHash, role: 'ADMIN', isActive: true },
  })
  console.log(`Admin account ready for ${email}.`)
} finally {
  await prisma.$disconnect()
}
