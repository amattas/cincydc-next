// Typed access to everything membership-related. Registration and approval are
// function-mediated (see functions/src); the only direct Firestore access the
// rules allow is reading your own profile, patching your own contact fields,
// and — for admins — listing profiles.

import { collection, doc, getDoc, getDocs, orderBy, query, updateDoc } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './auth'
import { db, firebaseConfigured, functions } from './firebase'
import type { Address, Profile } from './types'

/** Firebase error codes we expect, normalized without their service prefix. */
export type MembersErrorCode =
  | 'already-exists'
  | 'invalid-argument'
  // registerProfile's answer for an applicant under the membership age floor:
  // the form was fine, the applicant is not eligible. Join treats it as a
  // terminal outcome with its own screen, never a field error.
  | 'failed-precondition'
  | 'unauthenticated'
  | 'permission-denied'
  | 'not-found'
  | 'unavailable'
  | 'unknown'

export type Result<T> =
  { ok: true; value: T } | { ok: false; code: MembersErrorCode; message: string }

const MESSAGES: Record<MembersErrorCode, string> = {
  'already-exists': 'that handle is taken, or you already have an application on file.',
  'invalid-argument': 'something in the form did not pass validation. check the fields above.',
  'failed-precondition': 'that is not allowed in the current state.',
  unauthenticated: 'your session expired. sign in again.',
  'permission-denied': 'you do not have access to that.',
  'not-found': 'nothing on file for that account.',
  unavailable: 'the members backend is not reachable right now.',
  unknown: 'something went wrong. try again.',
}

/** Human-readable copy for a code, in ds voice. Pages may override per surface. */
export function messageFor(code: MembersErrorCode): string {
  return MESSAGES[code]
}

function fail<T>(code: MembersErrorCode): Result<T> {
  return { ok: false, code, message: MESSAGES[code] }
}

function normalizeCode(cause: unknown): MembersErrorCode {
  const raw =
    typeof cause === 'object' && cause !== null && 'code' in cause
      ? String((cause as { code: unknown }).code)
      : ''
  // "functions/already-exists" and "permission-denied" both land on the bare code.
  const bare = raw.includes('/') ? raw.slice(raw.indexOf('/') + 1) : raw
  return bare in MESSAGES && bare !== 'unknown' ? (bare as MembersErrorCode) : 'unknown'
}

async function attempt<T>(run: () => Promise<T>): Promise<Result<T>> {
  if (!firebaseConfigured) return fail<T>('unavailable')
  try {
    return { ok: true, value: await run() }
  } catch (cause) {
    return fail<T>(normalizeCode(cause))
  }
}

/** 3-20 chars, letters/digits/underscore/dash. Mirrors the server-side rule. */
export const HANDLE_PATTERN = /^[A-Za-z0-9_-]{3,20}$/

export function isValidHandle(handle: string): boolean {
  return HANDLE_PATTERN.test(handle)
}

export interface ProfileRecord extends Profile {
  uid: string
}

export interface ContactPatch {
  legalName: string
  address: Address
  phone: string
}

export interface RegisterProfilePayload extends ContactPatch {
  handle: string
  /**
   * 'YYYY-MM-DD'. Deliberately outside ContactPatch: like the handle, it is set
   * once at registration and the rules do not let a member edit it afterwards.
   */
  birthdate: string
}

/** Your own profile, or null when you have not applied yet. */
export function getOwnProfile(uid: string): Promise<Result<Profile | null>> {
  return attempt(async () => {
    const snapshot = await getDoc(doc(db, 'profiles', uid))
    return snapshot.exists() ? (snapshot.data() as Profile) : null
  })
}

/** The only fields the rules let a member change on their own profile. */
export function updateOwnContact(uid: string, patch: ContactPatch): Promise<Result<void>> {
  return attempt(async () => {
    await updateDoc(doc(db, 'profiles', uid), {
      legalName: patch.legalName,
      address: patch.address,
      phone: patch.phone,
    })
  })
}

export function callRegisterProfile(payload: RegisterProfilePayload): Promise<Result<void>> {
  return attempt(async () => {
    await httpsCallable(functions, 'registerProfile')(payload)
  })
}

const STATUS_RANK: Record<Profile['status'], number> = { pending: 0, approved: 1, revoked: 2 }

/** Admin only. Pending applications first, then oldest-first within each status. */
export function listProfiles(): Promise<Result<ProfileRecord[]>> {
  return attempt(async () => {
    const snapshot = await getDocs(query(collection(db, 'profiles'), orderBy('createdAt')))
    const records = snapshot.docs.map((entry) => ({
      uid: entry.id,
      ...(entry.data() as Profile),
    }))
    return records.sort(
      (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.createdAt - b.createdAt,
    )
  })
}

export function callApproveMember(uid: string): Promise<Result<void>> {
  return attempt(async () => {
    await httpsCallable(functions, 'approveMember')({ uid })
  })
}

export function callRevokeMember(uid: string): Promise<Result<void>> {
  return attempt(async () => {
    await httpsCallable(functions, 'revokeMember')({ uid })
  })
}

export interface OwnProfileState {
  profile: Profile | null
  loading: boolean
  error: string | null
  /** Re-reads the profile, e.g. after a contact update or an approval. */
  reload: () => void
}

interface Loaded {
  uid: string
  profile: Profile | null
  error: string | null
}

/**
 * The signed-in user's own profile. Resolves to null (not an error) when they
 * have not applied yet — that is a normal state on /join and /members.
 */
export function useOwnProfile(): OwnProfileState {
  const { user, loading: authLoading } = useAuth()
  const uid = user?.uid ?? null
  // Tagged with the uid it belongs to, so switching accounts never shows the
  // previous member's data while the new read is in flight.
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (authLoading || !uid) return
    let live = true
    getOwnProfile(uid).then((result) => {
      if (!live) return
      setLoaded(
        result.ok
          ? { uid, profile: result.value, error: null }
          : { uid, profile: null, error: result.message },
      )
    })
    return () => {
      live = false
    }
  }, [uid, authLoading, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const fresh = loaded && loaded.uid === uid ? loaded : null
  return {
    profile: fresh?.profile ?? null,
    error: fresh?.error ?? null,
    // A signed-out visitor is not loading — there is nothing to load.
    loading: authLoading || (uid !== null && fresh === null),
    reload,
  }
}
