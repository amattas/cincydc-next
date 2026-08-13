import { useEffect, useState, type ReactNode } from 'react'
import { onIdTokenChanged } from 'firebase/auth'
import { auth, firebaseConfigured } from '../lib/firebase'
import { AuthContext, type AuthState } from '../lib/auth'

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
