import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { isMemberRole, useAuth } from '../lib/auth'
import { MembershipStatus } from './MembershipStatus'
import { AuthPending } from './PageShell'

interface GuardProps {
  /** Optional; guards default to rendering the nested route. */
  children?: ReactNode
}

/** Signed in at all. Signed-out visitors bounce to /signin and come back after. */
export function RequireAuth({ children }: GuardProps) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <AuthPending />
  if (!user) return <Navigate to="/signin" state={{ from: location }} replace />
  return <>{children ?? <Outlet />}</>
}

/**
 * Approved members and the board. Everyone else who is signed in gets the
 * status page rather than a redirect — the answer to "why can't I see this?"
 * lives there.
 */
export function RequireMember({ children }: GuardProps) {
  const { user, role, loading } = useAuth()
  const location = useLocation()
  if (loading) return <AuthPending />
  if (!user) return <Navigate to="/signin" state={{ from: location }} replace />
  if (!isMemberRole(role)) return <MembershipStatus />
  return <>{children ?? <Outlet />}</>
}

/** Board only. Members get the status page, not a redirect loop. */
export function RequireAdmin({ children }: GuardProps) {
  const { user, role, loading } = useAuth()
  const location = useLocation()
  if (loading) return <AuthPending />
  if (!user) return <Navigate to="/signin" state={{ from: location }} replace />
  if (role !== 'admin') return <MembershipStatus adminOnly />
  return <>{children ?? <Outlet />}</>
}
