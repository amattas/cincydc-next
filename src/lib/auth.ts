import { createContext, useContext } from 'react'
import type { User } from 'firebase/auth'
import type { Role } from './types'

export interface AuthState {
  user: User | null
  role: Role | null
  loading: boolean
}

export const AuthContext = createContext<AuthState>({ user: null, role: null, loading: true })

export function useAuth(): AuthState {
  return useContext(AuthContext)
}

export function isMemberRole(role: Role | null): boolean {
  return role === 'member' || role === 'admin'
}
