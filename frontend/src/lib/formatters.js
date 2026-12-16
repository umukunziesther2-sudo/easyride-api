function storedSettings() {
  try { return JSON.parse(localStorage.getItem('easyride.site-settings.v1') || '{}') } catch { return {} }
}

export function getPricingUnit() {
  return storedSettings().pricingUnit === 'trip' ? 'trip' : 'day'
}

export function formatPrice(amount, currency) {
  const selectedCurrency = currency || storedSettings().currency || 'ZAR'
  try {
    return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: selectedCurrency, maximumFractionDigits: 0 }).format(Number(amount) || 0)
  } catch {
    return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(Number(amount) || 0)
  }
}
