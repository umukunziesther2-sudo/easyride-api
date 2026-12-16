import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { cars as startingCars } from '../data/cars.js'
import { useAuth } from './AuthContext.jsx'

const AppDataContext = createContext(null)
const CARS_KEY = 'easyride.inventory.v1'
const INQUIRIES_KEY = 'easyride.inquiries.v1'
const CONTENT_KEY = 'easyride.site-content.v1'
const SETTINGS_KEY = 'easyride.site-settings.v1'
const INQUIRY_STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled']

export const defaultSiteContent = {
  heroHeadline: 'Get behind the wheel of extraordinary.',
  heroSubtext: 'Discover exceptional vehicles and enjoy a premium driving experience. Find the perfect car for your next journey with EasyRide.',
  aboutHeadline: 'Choose your car, select your dates, and get behind the wheel.',
  aboutText: 'Whether you’re arriving in style, chasing the perfect weekend escape, or simply fulfilling a childhood dream, our collection is ready for the moment.',
  aboutHighlights: 'Premium vehicles\nFlexible pickup\nPersonal service',
  phone: '+27 21 555 0142',
  whatsapp: '+27 72 555 0142',
  email: 'hello@easyride.example',
  address: 'Cape Town, South Africa',
  businessHours: 'Monday–Saturday, 08:00–18:00',
}

export const defaultSiteSettings = {
  currency: 'ZAR',
  pricingUnit: 'day',
  inquiryNotifications: true,
}

function readCollection(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

function persistCollection(key, collection) {
  localStorage.setItem(key, JSON.stringify(collection))
}

function readObject(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? { ...fallback, ...parsed } : fallback
  } catch { return fallback }
}

function persistObject(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

function createId(prefix) {
  return `${prefix}_${globalThis.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`
}

export function AppDataProvider({ children }) {
  const { user } = useAuth()
  const [inventory, setInventory] = useState(() => readCollection(CARS_KEY, startingCars))
  const [inquiries, setInquiries] = useState(() => readCollection(INQUIRIES_KEY, []))
  const [content, setContent] = useState(() => readObject(CONTENT_KEY, defaultSiteContent))
  const [settings, setSettings] = useState(() => readObject(SETTINGS_KEY, defaultSiteSettings))

  const createInquiry = useCallback((details) => {
    const inquiry = {
      ...details,
      userId: details.userId ?? user?.id ?? null,
      currency: details.currency || settings.currency || 'ZAR',
      pricingUnit: details.pricingUnit || settings.pricingUnit || 'day',
      id: createId('inquiry'),
      status: 'Pending',
      submittedAt: new Date().toISOString(),
    }
    const next = [inquiry, ...readCollection(INQUIRIES_KEY, inquiries)]
    persistCollection(INQUIRIES_KEY, next)
    setInquiries(next)
    return inquiry
  }, [inquiries, settings, user])

  const updateInquiryStatus = useCallback((inquiryId, status) => {
    if (user?.role !== 'admin') throw new Error('Only admins can update inquiry status.')
    if (!INQUIRY_STATUSES.includes(status)) throw new Error('Choose a valid inquiry status.')
    const next = readCollection(INQUIRIES_KEY, inquiries).map((inquiry) => (
      inquiry.id === inquiryId ? { ...inquiry, status, updatedAt: new Date().toISOString() } : inquiry
    ))
    persistCollection(INQUIRIES_KEY, next)
    setInquiries(next)
  }, [inquiries, user])

  const updateInquiryNote = useCallback((inquiryId, internalNote) => {
    if (user?.role !== 'admin') throw new Error('Only admins can manage inquiry notes.')
    const next = readCollection(INQUIRIES_KEY, inquiries).map((inquiry) => (
      inquiry.id === inquiryId ? { ...inquiry, internalNote, updatedAt: new Date().toISOString() } : inquiry
    ))
    persistCollection(INQUIRIES_KEY, next)
    setInquiries(next)
  }, [inquiries, user])

  const deleteInquiry = useCallback((inquiryId) => {
    if (user?.role !== 'admin') throw new Error('Only admins can delete inquiries.')
    const next = readCollection(INQUIRIES_KEY, inquiries).filter((inquiry) => inquiry.id !== inquiryId)
    persistCollection(INQUIRIES_KEY, next)
    setInquiries(next)
  }, [inquiries, user])

  const saveCar = useCallback((car) => {
    if (user?.role !== 'admin') throw new Error('Only admins can manage inventory.')
    const current = readCollection(CARS_KEY, inventory)
    const exists = current.some((saved) => saved.id === car.id)
    const next = exists
      ? current.map((saved) => saved.id === car.id ? { ...saved, ...car } : saved)
      : [{ ...car, listedAt: car.listedAt || new Date().toISOString().slice(0, 10) }, ...current]
    persistCollection(CARS_KEY, next)
    setInventory(next)
    return car
  }, [inventory, user])

  const deleteCar = useCallback((carId) => {
    if (user?.role !== 'admin') throw new Error('Only admins can manage inventory.')
    const next = readCollection(CARS_KEY, inventory).filter((car) => car.id !== carId)
    persistCollection(CARS_KEY, next)
    setInventory(next)
  }, [inventory, user])

  const saveSiteContent = useCallback((nextContent) => {
    if (user?.role !== 'admin') throw new Error('Only admins can edit website content.')
    const next = { ...defaultSiteContent, ...nextContent }
    persistObject(CONTENT_KEY, next)
    setContent(next)
    return next
  }, [user])

  const saveSiteSettings = useCallback((nextSettings) => {
    if (user?.role !== 'admin') throw new Error('Only admins can edit website settings.')
    const next = { ...defaultSiteSettings, ...nextSettings }
    persistObject(SETTINGS_KEY, next)
    setSettings(next)
    return next
  }, [user])

  const refreshStoredData = useCallback(() => {
    setInventory(readCollection(CARS_KEY, startingCars))
    setInquiries(readCollection(INQUIRIES_KEY, []))
    setContent(readObject(CONTENT_KEY, defaultSiteContent))
    setSettings(readObject(SETTINGS_KEY, defaultSiteSettings))
  }, [])

  useEffect(() => {
    function syncData(event) {
      if (event.key === CARS_KEY) setInventory(readCollection(CARS_KEY, startingCars))
      if (event.key === INQUIRIES_KEY) setInquiries(readCollection(INQUIRIES_KEY, []))
      if (event.key === CONTENT_KEY) setContent(readObject(CONTENT_KEY, defaultSiteContent))
      if (event.key === SETTINGS_KEY) setSettings(readObject(SETTINGS_KEY, defaultSiteSettings))
    }
    window.addEventListener('storage', syncData)
    return () => window.removeEventListener('storage', syncData)
  }, [])

  const value = useMemo(() => ({
    inventory,
    inquiries,
    content,
    settings,
    inquiryStatuses: INQUIRY_STATUSES,
    createInquiry,
    updateInquiryStatus,
    updateInquiryNote,
    deleteInquiry,
    saveCar,
    deleteCar,
    saveSiteContent,
    saveSiteSettings,
    refreshStoredData,
  }), [inventory, inquiries, content, settings, createInquiry, updateInquiryStatus, updateInquiryNote, deleteInquiry, saveCar, deleteCar, saveSiteContent, saveSiteSettings, refreshStoredData])

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData() {
  const context = useContext(AppDataContext)
  if (!context) throw new Error('useAppData must be used within an AppDataProvider.')
  return context
}
