// Callable plumbing: authenticate, authorise, translate errors.
//
// Every check here re-derives identity from the verified ID token attached by
// the callable runtime (`request.auth`). Nothing in `request.data` ever
// identifies the caller — a client-supplied uid is only ever a *target*, and
// only after an admin check.

import type { Firestore } from 'firebase-admin/firestore'
import { HttpsError, type CallableRequest } from 'firebase-functions/https'
import * as logger from 'firebase-functions/logger'
import { PROFILES } from './collections.js'
import { isAppError } from './errors.js'
import type { ProfileStatus, Role } from './model.js'

export interface Caller {
  uid: string
  role: Role | null
  email: string | null
  emailVerified: boolean
}

export function callerOf(request: CallableRequest<unknown>): Caller {
  const auth = request.auth
  if (!auth || typeof auth.uid !== 'string' || auth.uid.length === 0) {
    throw new HttpsError('unauthenticated', 'Sign in to continue.')
  }
  const token = auth.token as Record<string, unknown>
  const role = token.role === 'admin' || token.role === 'member' ? (token.role as Role) : null
  return {
    uid: auth.uid,
    role,
    email: typeof token.email === 'string' ? token.email : null,
    emailVerified: token.email_verified === true,
  }
}

/**
 * Registration gate. A verified email is what ties a pending registration to a
 * reachable human before an admin ever sees it, and it stops one person
 * enumerating handles from throwaway unverified accounts.
 */
export function requireVerifiedEmail(request: CallableRequest<unknown>): {
  uid: string
  email: string
} {
  const caller = callerOf(request)
  if (!caller.emailVerified || !caller.email) {
    throw new HttpsError(
      'failed-precondition',
      'Verify your email address before registering.',
    )
  }
  return { uid: caller.uid, email: caller.email }
}

export function requireAdmin(request: CallableRequest<unknown>): Caller {
  const caller = callerOf(request)
  if (caller.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Board members only.')
  }
  return caller
}

/**
 * Voting gate: the role claim AND the profile status must both agree. The claim
 * alone is not enough — a revoked member holding an unexpired ID token still
 * presents role=member for up to an hour (see logic/members.ts), and the
 * status read happens against live data.
 */
export async function requireApprovedMember(
  db: Firestore,
  request: CallableRequest<unknown>,
): Promise<Caller> {
  const caller = callerOf(request)
  if (caller.role !== 'member' && caller.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Approved members only.')
  }
  const snap = await db.collection(PROFILES).doc(caller.uid).get()
  const status = snap.get('status') as ProfileStatus | undefined
  if (!snap.exists || status !== 'approved') {
    throw new HttpsError('permission-denied', 'Your membership is not approved.')
  }
  return caller
}

/**
 * Runs handler logic and converts AppError into the matching HttpsError.
 * Anything else is logged with its stack and returned as a bare 'internal' —
 * unexpected failures must never leak internals to the client, and must never
 * be swallowed into a success response.
 */
export async function run<T>(name: string, handler: () => Promise<T>): Promise<T> {
  try {
    return await handler()
  } catch (error) {
    if (isAppError(error)) {
      throw new HttpsError(error.code, error.message)
    }
    if (error instanceof HttpsError) {
      throw error
    }
    logger.error(`${name} failed`, {
      function: name,
      error: error instanceof Error ? error.stack ?? error.message : String(error),
    })
    throw new HttpsError('internal', 'Something went wrong. Please try again.')
  }
}
