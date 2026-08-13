// Shared Result plumbing for the Firestore/callable service modules added after
// members.ts. Same shape and voice as members.ts — it keeps its own copy of this
// because its error strings are registration-specific; everything newer shares
// this neutral set and overrides copy per surface where it matters.

import { firebaseConfigured } from './firebase'

/** Firebase error codes we expect, normalized without their service prefix. */
export type ServiceErrorCode =
  | 'already-exists'
  | 'invalid-argument'
  | 'failed-precondition'
  | 'unauthenticated'
  | 'permission-denied'
  | 'not-found'
  | 'unavailable'
  | 'unknown'

export type Result<T> =
  { ok: true; value: T } | { ok: false; code: ServiceErrorCode; message: string }

const MESSAGES: Record<ServiceErrorCode, string> = {
  'already-exists': 'that already exists.',
  'invalid-argument': 'something did not pass validation. check the fields above.',
  'failed-precondition': 'that is not allowed in the current state.',
  unauthenticated: 'your session expired. sign in again.',
  'permission-denied': 'you do not have access to that.',
  'not-found': 'nothing on file for that.',
  unavailable: 'the backend is not reachable right now.',
  unknown: 'something went wrong. try again.',
}

/** Human-readable copy for a code, in ds voice. Callers may override per surface. */
export function messageFor(code: ServiceErrorCode): string {
  return MESSAGES[code]
}

export function fail<T>(code: ServiceErrorCode): Result<T> {
  return { ok: false, code, message: MESSAGES[code] }
}

function normalizeCode(cause: unknown): ServiceErrorCode {
  const raw =
    typeof cause === 'object' && cause !== null && 'code' in cause
      ? String((cause as { code: unknown }).code)
      : ''
  // "functions/already-exists" and "permission-denied" both land on the bare code.
  const bare = raw.includes('/') ? raw.slice(raw.indexOf('/') + 1) : raw
  return bare in MESSAGES && bare !== 'unknown' ? (bare as ServiceErrorCode) : 'unknown'
}

export async function attempt<T>(run: () => Promise<T>): Promise<Result<T>> {
  if (!firebaseConfigured) return fail<T>('unavailable')
  try {
    return { ok: true, value: await run() }
  } catch (cause) {
    return fail<T>(normalizeCode(cause))
  }
}

/** Swaps in surface-specific copy for the codes a given call can actually return. */
export function withMessages<T>(
  result: Result<T>,
  overrides: Partial<Record<ServiceErrorCode, string>>,
): Result<T> {
  if (result.ok) return result
  const message = overrides[result.code]
  return message ? { ...result, message } : result
}
