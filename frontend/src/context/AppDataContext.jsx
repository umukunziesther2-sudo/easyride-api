import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { createCar, deleteCarRequest, getCars, updateCar } from '../lib/carsApi.js'
import { getSiteConfiguration, updateSiteConfiguration } from '../lib/siteConfigApi.js'
import { useAuth } from './AuthContext.jsx'

const AppDataContext = createContext(null)
const INQUIRY_STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled']

export const defaultSiteContent = {
  heroHeadline: 'Get behind the wheel of extraordinary.',
  heroSubtext: 'Discover exceptional vehicles and enjoy a premium driving experience. Find the perfect car for your next journey with EasyRide.',
  aboutHeadline: 'Choose your car, select your dates, and get behind the wheel.',
  aboutText: 'Whether you’re arriving in style, chasing the perfect weekend escape, or simply fulfilling a childhood dream, our collection is ready for the moment.',
  aboutHighlights: 'Premium vehicles\nFlexible pickup\nPersonal service',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
  businessHours: '',
}

export const defaultSiteSettings = { currency: 'ZAR', pricingUnit: 'day', inquiryNotifications: true }

export function AppDataProvider({ children }) {
  const { user } = useAuth()
  const [inventory, setInventory] = useState([])
  const [content, setContent] = useState(defaultSiteContent)
  const [settings, setSettings] = useState(defaultSiteSettings)
  const [isLoading, setIsLoading] = useState(true)
  const [carsError, setCarsError] = useState('')
  const [configError, setConfigError] = useState('')

  const refreshCars = useCallback(async () => {
    try {
      setInventory(await getCars())
      setCarsError('')
    } catch (error) {
      setCarsError(error.message)
    }
  }, [])

  const refreshData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true)
    const [carsResult, configResult] = await Promise.allSettled([getCars(), getSiteConfiguration()])
    if (carsResult.status === 'fulfilled') setInventory(carsResult.value)
    else setCarsError(carsResult.reason.message)
    if (carsResult.status === 'fulfilled') setCarsError('')
    if (configResult.status === 'fulfilled') {
      setContent({ ...defaultSiteContent, ...configResult.value.content })
      setSettings({ ...defaultSiteSettings, ...configResult.value.settings })
      setConfigError('')
    } else setConfigError(configResult.reason.message)
    if (!silent) setIsLoading(false)
  }, [])

  useEffect(() => {
    refreshData()
    const updateCars = () => refreshCars()
    const timer = window.setInterval(updateCars, 30000)
    window.addEventListener('focus', updateCars)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', updateCars) }
  }, [refreshData, refreshCars])

  useEffect(() => {
    // Remove the former browser-seeded demo records; the database is now the source of truth.
    for (const key of ['easyride.inventory.v1', 'easyride.inquiries.v1', 'easyride.site-content.v1', 'easyride.site-settings.v1']) {
      try { localStorage.removeItem(key) } catch { /* Browser storage may be unavailable. */ }
    }
  }, [])

  const saveCar = useCallback(async (car) => {
    if (!['admin', 'renter'].includes(user?.role)) throw new Error('Only admins and renters can manage car listings.')
    const exists = inventory.some((saved) => saved.id === car.id)
    const saved = exists ? await updateCar(car.id, car) : await createCar(car)
    setInventory((current) => exists
      ? current.map((item) => item.id === saved.id ? saved : item)
      : [saved, ...current])
    return saved
  }, [inventory, user])

  const deleteCar = useCallback(async (carId) => {
    if (!['admin', 'renter'].includes(user?.role)) throw new Error('Only admins and renters can manage car listings.')
    await deleteCarRequest(carId)
    setInventory((current) => current.filter((car) => car.id !== carId))
  }, [user])

  const saveSiteContent = useCallback(async (nextContent) => {
    if (user?.role !== 'admin') throw new Error('Only admins can edit website content.')
    const result = await updateSiteConfiguration({ content: nextContent })
    setContent({ ...defaultSiteContent, ...result.content })
    setSettings({ ...defaultSiteSettings, ...result.settings })
    return result.content
  }, [user])

  const saveSiteSettings = useCallback(async (nextSettings) => {
    if (user?.role !== 'admin') throw new Error('Only admins can edit website settings.')
    const result = await updateSiteConfiguration({ settings: nextSettings })
    setContent({ ...defaultSiteContent, ...result.content })
    setSettings({ ...defaultSiteSettings, ...result.settings })
    return result.settings
  }, [user])

  const dataError = [carsError && `Cars: ${carsError}`, configError && `Website settings: ${configError}`].filter(Boolean).join(' ')

  const value = useMemo(() => ({
    inventory,
    content,
    settings,
    isLoading,
    dataError,
    carsError,
    inquiryStatuses: INQUIRY_STATUSES,
    saveCar,
    deleteCar,
    saveSiteContent,
    saveSiteSettings,
    refreshCars,
    refreshData,
  }), [inventory, content, settings, isLoading, dataError, carsError, saveCar, deleteCar, saveSiteContent, saveSiteSettings, refreshCars, refreshData])

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData() {
  const context = useContext(AppDataContext)
  if (!context) throw new Error('useAppData must be used within an AppDataProvider.')
  return context
}
