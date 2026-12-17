import { Router } from 'express'
import { prisma } from '../db.js'
import { requireAuth, requireRole } from '../auth.js'

const router = Router()
export const defaultSiteContent = {
  heroHeadline: 'Get behind the wheel of extraordinary.',
  heroSubtext: 'Discover exceptional vehicles and enjoy a premium driving experience. Find the perfect car for your next journey with EasyRide.',
  aboutHeadline: 'Choose your car, select your dates, and get behind the wheel.',
  aboutText: 'Whether you’re arriving in style, chasing the perfect weekend escape, or simply fulfilling a childhood dream, our collection is ready for the moment.',
  aboutHighlights: 'Premium vehicles\nFlexible pickup\nPersonal service',
  phone: '', whatsapp: '', email: '', address: '', businessHours: '',
}
export const defaultSiteSettings = { currency: 'ZAR', pricingUnit: 'day', inquiryNotifications: true }

function mergeValues(defaults, input) {
  return Object.fromEntries(Object.entries(defaults).map(([key, value]) => {
    const next = input && typeof input[key] === typeof value ? input[key] : value
    return [key, typeof value === 'string' ? next.slice(0, 12000) : next]
  }))
}

async function getConfiguration() {
  return prisma.siteConfiguration.upsert({
    where: { id: 'main' },
    update: {},
    create: { id: 'main', content: defaultSiteContent, settings: defaultSiteSettings },
  })
}

router.get('/', async (_request, response) => {
  const configuration = await getConfiguration()
  response.json({ content: mergeValues(defaultSiteContent, configuration.content), settings: mergeValues(defaultSiteSettings, configuration.settings) })
})

router.put('/', requireAuth, requireRole('ADMIN'), async (request, response) => {
  const current = await getConfiguration()
  const content = mergeValues(defaultSiteContent, { ...current.content, ...(request.body?.content || {}) })
  const settings = mergeValues(defaultSiteSettings, { ...current.settings, ...(request.body?.settings || {}) })
  if (!['ZAR', 'USD', 'RWF', 'EUR', 'GBP'].includes(settings.currency)) return response.status(400).json({ error: 'Choose a supported display currency.' })
  if (!['day', 'trip'].includes(settings.pricingUnit)) return response.status(400).json({ error: 'Choose a valid pricing unit.' })
  const saved = await prisma.siteConfiguration.update({ where: { id: 'main' }, data: { content, settings } })
  response.json({ content: mergeValues(defaultSiteContent, saved.content), settings: mergeValues(defaultSiteSettings, saved.settings) })
})

export default router
