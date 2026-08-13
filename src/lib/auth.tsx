import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onIdTokenChanged, type User } from 'firebase/auth'
import { auth, firebaseConfigured } from './firebase'
import type { Role } from './types'

interface AuthState {
  user: User | null
  role: Role | null
  loading: boolean
}

const AuthContext = createContext<AuthState>({ user: null, role: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  // With no Firebase config there is nothing to subscribe to: settle
  // immediately as signed-out so the public site renders.
  const [state, setState] = useState<AuthState>(() =>
    firebaseConfigured
      ? { user: null, role: null, loading: true }
      : { user: null, role: null, loading: false },
  )

  useEffect(() => {
    if (!firebaseConfigured) return
    return onIdTokenChanged(auth, async (user) => {
      if (!user) {
        setState({ user: null, role: null, loading: false })
        return
      }
      const token = await user.getIdTokenResult()
      const claim = token.claims.role
      const role = claim === 'admin' || claim === 'member' ? claim : null
      setState({ user, role, loading: false })
    })
  }, [])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  return useContext(AuthContext)
}

export function isMemberRole(role: Role | null): boolean {
  return role === 'member' || role === 'admin'
}
