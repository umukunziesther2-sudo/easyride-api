export function formatPrice(amount, currency) {
  const selectedCurrency = currency || 'ZAR'
  try {
    return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: selectedCurrency, maximumFractionDigits: 0 }).format(Number(amount) || 0)
  } catch {
    return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(Number(amount) || 0)
  }
}
