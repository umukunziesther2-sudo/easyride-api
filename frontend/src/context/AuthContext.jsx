import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  getCurrentUser,
  listUsersRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
  registerRenterRequest,
  resetPasswordRequest,
  updateProfileRequest,
  createManagedUserRequest,
  updateUserRequest,
} from '../lib/authApi.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [users, setUsers] = useState([])
  const [isReady, setIsReady] = useState(false)
  const [authError, setAuthError] = useState('')

  const refreshUsers = useCallback(async () => {
    if (user?.role !== 'admin') return []
    const savedUsers = await listUsersRequest()
    setUsers(savedUsers)
    return savedUsers
  }, [user])

  const register = useCallback(async (details) => {
    const profile = await registerRequest(details)
    setUser(profile)
    setAuthError('')
    setUsers([])
    return profile
  }, [])

  const registerRenter = useCallback(async (details) => {
    const profile = await registerRenterRequest(details)
    setUser(profile)
    setAuthError('')
    setUsers([])
    return profile
  }, [])

  const login = useCallback(async (credentials) => {
    const profile = await loginRequest(credentials)
    setUser(profile)
    setAuthError('')
    if (profile.role === 'admin') {
      try { setUsers(await listUsersRequest()) } catch { setUsers([]) }
    } else {
      setUsers([])
    }
    return profile
  }, [])

  const resetPassword = useCallback((details) => resetPasswordRequest(details), [])

  const updateProfile = useCallback(async (details) => {
    const profile = await updateProfileRequest(details)
    setUser(profile)
    return profile
  }, [])

  const updateUserRole = useCallback(async (userId, role) => {
    if (user?.role !== 'admin') throw new Error('Only admins can manage user roles.')
    const profile = await updateUserRequest(userId, { role })
    setUsers((current) => current.map((saved) => saved.id === userId ? { ...saved, ...profile } : saved))
    if (user.id === userId) setUser(profile)
    return profile
  }, [user])

  const updateManagedUser = useCallback(async (userId, changes) => {
    if (user?.role !== 'admin') throw new Error('Only admins can edit user accounts.')
    const profile = await updateUserRequest(userId, changes)
    setUsers((current) => current.map((saved) => saved.id === userId ? { ...saved, ...profile } : saved))
    if (user.id === userId) setUser(profile)
    return profile
  }, [user])

  const createManagedUser = useCallback(async (details) => {
    if (user?.role !== 'admin') throw new Error('Only admins can create accounts.')
    const profile = await createManagedUserRequest(details)
    setUsers((current) => [profile, ...current.filter((account) => account.id !== profile.id)])
    return profile
  }, [user])

  const updateUserStatus = useCallback(async (userId, isActive) => {
    if (user?.role !== 'admin') throw new Error('Only admins can manage user accounts.')
    const profile = await updateUserRequest(userId, { isActive })
    setUsers((current) => current.map((saved) => saved.id === userId ? { ...saved, ...profile } : saved))
    if (user.id === userId) setUser(profile)
    return profile
  }, [user])

  const logout = useCallback(async () => {
    try { await logoutRequest() } catch { /* Clear the local view even if the API is offline. */ }
    setUser(null)
    setUsers([])
    setAuthError('')
  }, [])

  useEffect(() => {
    let active = true
    async function restoreSession() {
      try {
        const profile = await getCurrentUser()
        if (!active) return
        setUser(profile)
        if (profile.role === 'admin') {
          try { setUsers(await listUsersRequest()) } catch { if (active) setUsers([]) }
        }
      } catch (error) {
        if (active && !/sign in|session has expired|account is unavailable/i.test(error.message)) setAuthError(error.message)
      } finally {
        if (active) setIsReady(true)
      }
    }
    restoreSession()
    return () => { active = false }
  }, [])

  const value = useMemo(() => ({
    user,
    users,
    isReady,
    authError,
    register,
    registerRenter,
    login,
    resetPassword,
    updateProfile,
    updateUserRole,
    updateManagedUser,
    updateUserStatus,
    createManagedUser,
    refreshUsers,
    logout,
  }), [user, users, isReady, authError, register, registerRenter, login, resetPassword, updateProfile, updateUserRole, updateManagedUser, updateUserStatus, createManagedUser, refreshUsers, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider.')
  return context
}
