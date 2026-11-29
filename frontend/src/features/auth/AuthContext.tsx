import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { User } from '@/types'
import { apiFetch } from '@/lib/api'

interface AuthContextType {
  user: User | null
  isLoading: boolean
  authError: string | null
  clearAuthError: () => void
  loginWithCredentials: (email: string, password: string) => Promise<boolean>
  registerPatient: (email: string, password: string, displayName: string, consentAccepted: boolean) => Promise<boolean>
  loginDemo: (role: 'patient' | 'clinician' | 'asha' | 'admin') => Promise<boolean>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

const DEMO_CREDENTIALS = {
  patient: {
    email: 'patient1@demo.responda',
    password: 'demo1234',
  },
  clinician: {
    email: 'doctor@demo.responda',
    password: 'demo1234',
  },
  asha: {
    email: 'asha@demo.responda',
    password: 'demo1234',
  },
  admin: {
    email: 'admin@demo.responda',
    password: 'demo1234',
  },
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  const clearAuthError = () => setAuthError(null)

  const refreshSession = useCallback(async () => {
    try {
      const resp = await apiFetch('/api/v1/auth/users/me', { method: 'GET' })
      if (resp.ok) {
        const data = await resp.json()
        setUser(data)
      } else {
        setUser(null)
      }
    } catch {
      setUser(null)
    }
  }, [])

  useEffect(() => {
    // Clean up any legacy localStorage keys if present
    try {
      localStorage.removeItem('responda_user')
      localStorage.removeItem('responda_token')
    } catch {
      // Ignore storage access errors
    }
    refreshSession().finally(() => setIsLoading(false))
  }, [refreshSession])

  const loginWithCredentials = async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true)
    setAuthError(null)
    try {
      const resp = await apiFetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      if (resp.ok) {
        const data = await resp.json()
        setUser(data.user)
        return true
      }

      let detail = `Login failed (HTTP ${resp.status}).`
      try {
        const errData = await resp.json()
        if (errData?.detail) detail = String(errData.detail)
      } catch {
        // Ignore non-JSON error bodies
      }
      setAuthError(detail)
      return false
    } catch {
      setAuthError(
        'Cannot connect to the RESPONDA server to sign in. Please check your connection or use Emergency Guidance if you need urgent help.'
      )
      return false
    } finally {
      setIsLoading(false)
    }
  }

  const registerPatient = async (
    email: string,
    password: string,
    displayName: string,
    consentAccepted: boolean
  ): Promise<boolean> => {
    setIsLoading(true)
    setAuthError(null)
    try {
      const resp = await apiFetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          display_name: displayName,
          consent_accepted: consentAccepted,
        }),
      })

      if (resp.ok) {
        const data = await resp.json()
        setUser(data.user)
        return true
      }

      let detail = `Registration failed (HTTP ${resp.status}).`
      try {
        const errData = await resp.json()
        if (errData?.detail) {
          detail = Array.isArray(errData.detail)
            ? errData.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join('; ')
            : String(errData.detail)
        }
      } catch {
        // Ignore non-JSON error bodies
      }
      setAuthError(detail)
      return false
    } catch {
      setAuthError('Cannot connect to the RESPONDA server to complete registration.')
      return false
    } finally {
      setIsLoading(false)
    }
  }

  const loginDemo = async (role: 'patient' | 'clinician' | 'asha' | 'admin'): Promise<boolean> => {
    const creds = DEMO_CREDENTIALS[role]
    return loginWithCredentials(creds.email, creds.password)
  }

  const logout = async () => {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' })
    } catch {
      // Ignore network errors on logout
    }
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        authError,
        clearAuthError,
        loginWithCredentials,
        registerPatient,
        loginDemo,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
