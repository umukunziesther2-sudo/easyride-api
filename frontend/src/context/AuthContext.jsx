import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  accountsStorageKey,
  clearLocalSession,
  listLocalUsers,
  loginLocalAccount,
  readLocalSession,
  registerLocalAccount,
  resetLocalPassword,
  seedDemoAdmin,
  sessionStorageKey,
  updateLocalProfile,
  updateLocalUserRole,
  updateLocalUserStatus,
} from '../lib/localAuth.js'

const AuthContext = createContext(null)

function readUsersSafely() {
  try { return listLocalUsers() } catch { return [] }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readLocalSession())
  const [users, setUsers] = useState(() => readUsersSafely())
  const [isReady, setIsReady] = useState(false)
  const [authError, setAuthError] = useState('')

  const refreshUsers = useCallback(() => {
    const savedUsers = listLocalUsers()
    setUsers(savedUsers)
    return savedUsers
  }, [])

  const register = useCallback(async (details) => {
    const profile = await registerLocalAccount(details)
    setUser(profile)
    refreshUsers()
    return profile
  }, [refreshUsers])

  const login = useCallback(async (credentials) => {
    const profile = await loginLocalAccount(credentials)
    setUser(profile)
    refreshUsers()
    return profile
  }, [refreshUsers])

  const resetPassword = useCallback((details) => resetLocalPassword(details), [])

  const updateProfile = useCallback(async (details) => {
    if (!user) throw new Error('Log in before updating your profile.')
    const profile = await updateLocalProfile({ ...details, userId: user.id })
    setUser(profile)
    refreshUsers()
    return profile
  }, [refreshUsers, user])

  const updateUserRole = useCallback((userId, role) => {
    if (user?.role !== 'admin') throw new Error('Only admins can manage user roles.')
    const profile = updateLocalUserRole(userId, role)
    const savedUsers = refreshUsers()
    if (user.id === userId) {
      const refreshedProfile = savedUsers.find((saved) => saved.id === userId) || profile
      localStorage.setItem(sessionStorageKey(), JSON.stringify(refreshedProfile))
      setUser(refreshedProfile)
    }
    return profile
  }, [refreshUsers, user])

  const updateUserStatus = useCallback((userId, isActive) => {
    if (user?.role !== 'admin') throw new Error('Only admins can manage user accounts.')
    const profile = updateLocalUserStatus(userId, isActive, user.id)
    refreshUsers()
    return profile
  }, [refreshUsers, user])

  const logout = useCallback(() => {
    clearLocalSession()
    setUser(null)
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(() => seedDemoAdmin())
      .then(() => {
        if (!active) return
        setUser(readLocalSession())
        setUsers(readUsersSafely())
        setIsReady(true)
      })
      .catch((error) => {
        if (!active) return
        setAuthError(error.message || 'Authentication storage could not be initialized.')
        setIsReady(true)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    function syncLocalAuth(event) {
      if (event.key === sessionStorageKey()) setUser(readLocalSession())
      if (event.key === accountsStorageKey()) {
        const savedUsers = readUsersSafely()
        setUsers(savedUsers)
        const session = readLocalSession()
        const current = session && savedUsers.find((saved) => saved.id === session.id)
        if (current && current.isActive !== false) {
          localStorage.setItem(sessionStorageKey(), JSON.stringify(current))
          setUser(current)
        } else if (session) {
          clearLocalSession()
          setUser(null)
        }
      }
    }
    window.addEventListener('storage', syncLocalAuth)
    return () => window.removeEventListener('storage', syncLocalAuth)
  }, [])

  const value = useMemo(() => ({
    user,
    users,
    isReady,
    authError,
    register,
    login,
    resetPassword,
    updateProfile,
    updateUserRole,
    updateUserStatus,
    refreshUsers,
    logout,
  }), [user, users, isReady, authError, register, login, resetPassword, updateProfile, updateUserRole, updateUserStatus, refreshUsers, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider.')
  return context
}
