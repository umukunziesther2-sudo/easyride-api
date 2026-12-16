const ACCOUNTS_KEY = 'easyride.auth.accounts.v1'
const SESSION_KEY = 'easyride.auth.session.v1'
const ADMIN_SEED_KEY = 'easyride.auth.demo-admin-seeded.v1'
const PASSWORD_ITERATIONS = 310000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const DEMO_ADMIN = {
  fullName: 'EasyRide Admin',
  email: 'admin@easyride.local',
  password: 'RideAdmin!2026',
}
let demoSeedPromise

function normalizeEmail(email) {
  return email.trim().toLowerCase()
}

function ensureCrypto() {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error('Secure local sign-in requires a modern browser on HTTPS or localhost.')
  }
}

function encodeBase64(bytes) {
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary)
}

function decodeBase64(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
}

function randomBytes(length) {
  ensureCrypto()
  return globalThis.crypto.getRandomValues(new Uint8Array(length))
}

function newId() {
  return globalThis.crypto.randomUUID?.() || encodeBase64(randomBytes(16)).replace(/[+/=]/g, '')
}

function readAccounts() {
  const raw = localStorage.getItem(ACCOUNTS_KEY)
  if (!raw) return []
  try {
    const accounts = JSON.parse(raw)
    if (!Array.isArray(accounts)) throw new Error('invalid account store')
    return accounts.map((account) => ({
      ...account,
      role: account.role === 'admin' ? 'admin' : 'customer',
      isActive: account.isActive !== false,
      preferredPickupLocation: account.preferredPickupLocation || '',
    }))
  } catch {
    throw new Error('Saved EasyRide account data could not be read. Clear this browser’s local account data and try again.')
  }
}

function profileFrom(account) {
  return {
    id: account.id,
    fullName: account.fullName,
    email: account.email,
    phone: account.phone || '',
    preferredPickupLocation: account.preferredPickupLocation || '',
    role: account.role === 'admin' ? 'admin' : 'customer',
    isActive: account.isActive !== false,
  }
}

function saveSession(account) {
  const profile = profileFrom(account)
  localStorage.setItem(SESSION_KEY, JSON.stringify(profile))
  return profile
}

function persistAccounts(accounts) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts))
}

async function hashPassword(password, salt) {
  ensureCrypto()
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PASSWORD_ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  )
  return encodeBase64(new Uint8Array(hash))
}

export function seedDemoAdmin() {
  if (localStorage.getItem(ADMIN_SEED_KEY) === 'complete') return Promise.resolve()
  if (!demoSeedPromise) {
    demoSeedPromise = (async () => {
      const accounts = readAccounts()
      const email = normalizeEmail(DEMO_ADMIN.email)
      const existingIndex = accounts.findIndex((account) => account.email === email)
      const existing = existingIndex === -1 ? null : accounts[existingIndex]
      const salt = randomBytes(16)
      const adminAccount = {
        ...(existing || {}),
        id: existing?.id || newId(),
        fullName: DEMO_ADMIN.fullName,
        email,
        phone: existing?.phone || '',
        preferredPickupLocation: existing?.preferredPickupLocation || '',
        role: 'admin',
        isActive: true,
        salt: encodeBase64(salt),
        passwordHash: await hashPassword(DEMO_ADMIN.password, salt),
        createdAt: existing?.createdAt || new Date().toISOString(),
      }
      if (existingIndex === -1) accounts.push(adminAccount)
      else accounts[existingIndex] = adminAccount

      persistAccounts(accounts)
      localStorage.setItem(ADMIN_SEED_KEY, 'complete')
    })().finally(() => { demoSeedPromise = null })
  }
  return demoSeedPromise
}

export function readLocalSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw)
    return { ...session, role: session.role === 'admin' ? 'admin' : 'customer', isActive: session.isActive !== false, preferredPickupLocation: session.preferredPickupLocation || '' }
  } catch {
    try { localStorage.removeItem(SESSION_KEY) } catch { /* storage may be unavailable */ }
    return null
  }
}

export async function registerLocalAccount({ fullName, email, phone, password }) {
  await seedDemoAdmin()
  const cleanName = fullName.trim()
  const cleanEmail = normalizeEmail(email)
  if (cleanName.length < 2) throw new Error('Enter your full name.')
  if (!EMAIL_PATTERN.test(cleanEmail)) throw new Error('Enter a valid email address.')
  if (password.length < 8) throw new Error('Use a password with at least 8 characters.')

  const accounts = readAccounts()
  if (accounts.some((account) => account.email === cleanEmail)) {
    throw new Error('An account with this email already exists. Log in instead.')
  }

  const salt = randomBytes(16)
  const account = {
    id: newId(),
    fullName: cleanName,
    email: cleanEmail,
    phone: phone.trim(),
    preferredPickupLocation: '',
    role: 'customer',
    isActive: true,
    salt: encodeBase64(salt),
    passwordHash: await hashPassword(password, salt),
    createdAt: new Date().toISOString(),
  }

  persistAccounts([...accounts, account])
  return saveSession(account)
}

export async function loginLocalAccount({ email, password }) {
  await seedDemoAdmin()
  const cleanEmail = normalizeEmail(email)
  const account = readAccounts().find((saved) => saved.email === cleanEmail)
  if (!account) throw new Error('Email or password is incorrect.')
  if (account.isActive === false) throw new Error('This account is suspended. Contact EasyRide for help.')

  const attempt = await hashPassword(password, decodeBase64(account.salt))
  if (attempt !== account.passwordHash) throw new Error('Email or password is incorrect.')
  return saveSession(account)
}

export async function resetLocalPassword({ email, password }) {
  await seedDemoAdmin()
  const cleanEmail = normalizeEmail(email)
  const accounts = readAccounts()
  const accountIndex = accounts.findIndex((saved) => saved.email === cleanEmail)
  if (accountIndex === -1) throw new Error('No EasyRide account was found for that email in this browser.')
  if (password.length < 8) throw new Error('Use a password with at least 8 characters.')

  const salt = randomBytes(16)
  const updatedAccount = {
    ...accounts[accountIndex],
    salt: encodeBase64(salt),
    passwordHash: await hashPassword(password, salt),
  }
  accounts[accountIndex] = updatedAccount
  persistAccounts(accounts)
}

export async function updateLocalProfile({ userId, fullName, email, phone, preferredPickupLocation, currentPassword, newPassword }) {
  const accounts = readAccounts()
  const accountIndex = accounts.findIndex((account) => account.id === userId)
  if (accountIndex === -1) throw new Error('Your account could not be found in this browser.')

  const account = accounts[accountIndex]
  const cleanName = fullName.trim()
  const cleanEmail = normalizeEmail(email)
  if (cleanName.length < 2) throw new Error('Enter your full name.')
  if (!EMAIL_PATTERN.test(cleanEmail)) throw new Error('Enter a valid email address.')
  if (accounts.some((other) => other.id !== userId && other.email === cleanEmail)) throw new Error('That email is already being used by another account.')

  let salt = account.salt
  let passwordHash = account.passwordHash
  if (newPassword) {
    if (newPassword.length < 8) throw new Error('New password must be at least 8 characters.')
    if (!currentPassword) throw new Error('Enter your current password to change it.')
    const currentHash = await hashPassword(currentPassword, decodeBase64(account.salt))
    if (currentHash !== account.passwordHash) throw new Error('Current password is incorrect.')
    const newSalt = randomBytes(16)
    salt = encodeBase64(newSalt)
    passwordHash = await hashPassword(newPassword, newSalt)
  }

  const updated = {
    ...account,
    fullName: cleanName,
    email: cleanEmail,
    phone: phone.trim(),
    preferredPickupLocation: preferredPickupLocation.trim(),
    salt,
    passwordHash,
  }
  accounts[accountIndex] = updated
  persistAccounts(accounts)
  return saveSession(updated)
}

export function listLocalUsers() {
  return readAccounts().map((account) => ({ ...profileFrom(account), createdAt: account.createdAt }))
}

export function updateLocalUserRole(userId, role) {
  if (role !== 'customer' && role !== 'admin') throw new Error('Choose a valid user role.')
  const accounts = readAccounts()
  const accountIndex = accounts.findIndex((account) => account.id === userId)
  if (accountIndex === -1) throw new Error('That user could not be found.')
  const account = accounts[accountIndex]
  if (account.role === 'admin' && role === 'customer' && accounts.filter((saved) => saved.role === 'admin' && saved.isActive !== false).length < 2) {
    throw new Error('At least one active admin account must remain.')
  }
  accounts[accountIndex] = { ...account, role }
  persistAccounts(accounts)
  return profileFrom(accounts[accountIndex])
}

export function updateLocalUserStatus(userId, isActive, currentUserId) {
  if (typeof isActive !== 'boolean') throw new Error('Choose whether the account is active or suspended.')
  if (userId === currentUserId) throw new Error('You cannot suspend your own account.')
  const accounts = readAccounts()
  const accountIndex = accounts.findIndex((account) => account.id === userId)
  if (accountIndex === -1) throw new Error('That user could not be found.')
  const account = accounts[accountIndex]
  if (!isActive && account.role === 'admin' && accounts.filter((saved) => saved.role === 'admin' && saved.isActive !== false).length < 2) {
    throw new Error('At least one active admin account must remain.')
  }
  accounts[accountIndex] = { ...account, isActive }
  persistAccounts(accounts)
  return profileFrom(accounts[accountIndex])
}

export function clearLocalSession() {
  localStorage.removeItem(SESSION_KEY)
}

export function sessionStorageKey() {
  return SESSION_KEY
}

export function accountsStorageKey() {
  return ACCOUNTS_KEY
}

export const authValidation = { email: EMAIL_PATTERN }
