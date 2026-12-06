import { apiFetch } from '@/lib/api'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getSession, loginUser, logoutUser, promoteLocalAdmin, registerUser, elevateWithCode, saveAuthSession, type User } from '@/lib/auth'

type RegisterInput = Omit<User, 'id' | 'createdAt' | 'progress'> & { password: string; captchaId?: string; captcha?: string }

type AuthContextValue = {
  user: User | null
  authReady: boolean
  login: (email: string, password: string, challenge?: any) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => void
  promoteToAdmin: () => void
  elevate: (code: string) => Promise<void>
  refreshUser: () => Promise<void>
  applySession: (user: User, token?: string) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getSession)
  const [authReady, setAuthReady] = useState<boolean>(() => Boolean(getSession()))

  // Verify or hydrate server cookie/bearer session on mount
  useEffect(() => {
    let cancelled = false
    apiFetch('/api/auth/session')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return
        if (data?.authenticated && data?.user) {
          setUser(data.user)
          try {
            localStorage.setItem('bionova_session_v1', JSON.stringify(data.user))
          } catch {}
        } else if (data && data.authenticated === false) {
          logoutUser()
          setUser(null)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setAuthReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email: string, password: string, challenge?: any) => {
    const u = await loginUser(email, password, challenge)
    setUser(u)
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const u = await registerUser(input)
    setUser(u)
  }, [])

  const logout = useCallback(() => {
    logoutUser()
    setUser(null)
  }, [])

  const promoteToAdmin = useCallback(() => {
    setUser((current) => (current ? promoteLocalAdmin(current.id) : current))
  }, [])

  const elevate = useCallback(async (code: string) => {
    const current = getSession()
    if (!current) throw new Error('لطفاً ابتدا وارد حساب خود شوید.')
    const upgraded = await elevateWithCode(current.email, code)
    setUser(upgraded)
  }, [])

  const refreshUser = useCallback(async () => {
    const res = await apiFetch('/api/auth/session')
    if (res.ok) {
      const data = await res.json()
      if (data.authenticated && data.user) {
        setUser(data.user)
        try {
          localStorage.setItem('bionova_session_v1', JSON.stringify(data.user))
        } catch {}
      } else {
        logoutUser()
        setUser(null)
      }
    }
  }, [])

  const applySession = useCallback((nextUser: User, token?: string) => {
    saveAuthSession(nextUser, token)
    setUser(nextUser)
    setAuthReady(true)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, authReady, login, register, logout, promoteToAdmin, elevate, refreshUser, applySession }),
    [user, authReady, login, register, logout, promoteToAdmin, elevate, refreshUser, applySession]
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth باید داخل AuthProvider استفاده شود.')
  return context
}
