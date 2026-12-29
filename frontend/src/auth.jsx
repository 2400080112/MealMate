import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api.js'

const AuthContext = createContext(null)

/* Holds the logged-in user for the whole app.
   On first load it calls /api/me - if the session cookie is valid the user is
   restored, otherwise user stays null. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await api('/api/session')
      setUser(data.user)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  // api.js fires this when any request comes back 401 (session expired)
  useEffect(() => {
    const onUnauthorized = () => setUser(null)
    window.addEventListener('mm:unauthorized', onUnauthorized)
    return () => window.removeEventListener('mm:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await api('/api/login', { method: 'POST', body: { email, password } })
    setUser(data.user)
    return data
  }, [])

  const register = useCallback(async (payload) => {
    const data = await api('/api/register', { method: 'POST', body: payload })
    setUser(data.user)
    return data
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/api/logout', { method: 'POST' })
    } finally {
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
