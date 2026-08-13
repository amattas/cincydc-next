// Handle rules.
//
// The handle is the ONLY identity a member ever shares with other members, so
// it doubles as an impersonation surface: uniqueness is enforced
// case-insensitively (`handles/{lowercased}`) and a small set of authority-
// suggesting names is reserved.

import { invalidArgument } from '../errors.js'
import { asString } from './validate.js'

export const HANDLE_MIN_LENGTH = 3
export const HANDLE_MAX_LENGTH = 20

/** ASCII only: no confusable Unicode, and the lowercased form is a safe doc ID. */
export const HANDLE_PATTERN = /^[A-Za-z0-9_-]+$/

const HANDLE_REQUIREMENT =
  'handle must be 3-20 characters using only letters, numbers, hyphen and underscore.'

/**
 * Names that imply chapter authority, plus routing-sensitive words. Reserving
 * them stops a pending member from registering as e.g. "board" and asking other
 * members for their details. Compared against the normalized (lowercase) form.
 */
const RESERVED_HANDLES = new Set([
  'admin',
  'administrator',
  'anonymous',
  'board',
  'cincydc',
  'dc513',
  'defcon',
  'deleted',
  'everyone',
  'help',
  'here',
  'me',
  'moderator',
  'null',
  'officer',
  'official',
  'owner',
  'root',
  'security',
  'staff',
  'support',
  'sysadmin',
  'system',
  'treasurer',
  'undefined',
])

/**
 * Validates a client-supplied handle and returns it with the caller's original
 * casing preserved (that casing is what gets displayed).
 */
export function validateHandle(value: unknown): string {
  const handle = asString(value, 'handle', {
    min: HANDLE_MIN_LENGTH,
    max: HANDLE_MAX_LENGTH,
    pattern: HANDLE_PATTERN,
    requirement: HANDLE_REQUIREMENT,
  })
  // Require a letter or digit so handles cannot be near-invisible ("---") or
  // collide visually with separators in member lists.
  if (!/[A-Za-z0-9]/.test(handle)) {
    throw invalidArgument(HANDLE_REQUIREMENT)
  }
  const key = normalizeHandle(handle)
  // `__x__` is a reserved Firestore document ID and would fail at write time.
  if (/^__.*__$/.test(key)) {
    throw invalidArgument(HANDLE_REQUIREMENT)
  }
  if (RESERVED_HANDLES.has(key)) {
    throw invalidArgument('That handle is reserved. Please choose another.')
  }
  return handle
}

/**
 * Case-insensitive uniqueness key, also used as the `handles/{id}` document ID.
 * Input is ASCII-only by construction, so `toLowerCase()` has no locale hazard.
 */
export function normalizeHandle(handle: string): string {
  return handle.toLowerCase()
}
