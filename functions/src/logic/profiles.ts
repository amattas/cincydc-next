// Registration: creates profiles/{uid} and atomically reserves the handle.
//
// Uniqueness is enforced by the existence of handles/{lowercased} inside a
// transaction — a unique-index substitute Firestore does not otherwise provide.
// Two clients racing for the same handle contend on the same document, so
// exactly one commits.

import type { Firestore } from 'firebase-admin/firestore'
import { HANDLES, PROFILES } from '../collections.js'
import { alreadyExists, invalidArgument } from '../errors.js'
import { normalizeHandle } from '../lib/handle.js'
import { validateRegistration } from '../lib/profile.js'
import type { HandleReservation, Profile } from '../model.js'

export interface RegisteringCaller {
  uid: string
  /** Verified address from the ID token — never from the request body. */
  email: string
}

export interface RegisterResult {
  handle: string
  status: 'pending'
}

export async function registerProfile(
  db: Firestore,
  caller: RegisteringCaller,
  data: unknown,
  now: number = Date.now(),
): Promise<RegisterResult> {
  // Validation runs (and the COPPA age gate refuses) before any read or write:
  // an application from someone under MINIMUM_MEMBER_AGE must leave nothing
  // behind — no profile, no handle reservation, no audit entry.
  const input = validateRegistration(data, now)
  const email = normalizeEmail(caller.email)
  const handleKey = normalizeHandle(input.handle)

  const profileRef = db.collection(PROFILES).doc(caller.uid)
  const handleRef = db.collection(HANDLES).doc(handleKey)

  await db.runTransaction(async (tx) => {
    const [profileSnap, handleSnap] = await tx.getAll(profileRef, handleRef)

    if (profileSnap.exists) {
      throw alreadyExists('This account already has a profile.')
    }
    if (handleSnap.exists) {
      // Deliberate disclosure: handle availability has to be observable for
      // registration to work at all, and handles are shared between members
      // anyway. It reveals nothing about who holds the handle.
      throw alreadyExists('That handle is already taken.')
    }

    const profile: Profile = {
      handle: input.handle,
      legalName: input.legalName,
      birthdate: input.birthdate,
      address: input.address,
      phone: input.phone,
      email,
      // Membership (and with it the ability to vote) is granted only by an
      // admin through approveMember.
      status: 'pending',
      createdAt: now,
    }
    const reservation: HandleReservation = {
      uid: caller.uid,
      handle: input.handle,
      createdAt: now,
    }

    // create() (not set()) so a lost race surfaces as an error instead of
    // overwriting another member's reservation.
    tx.create(profileRef, profile)
    tx.create(handleRef, reservation)
  })

  return { handle: input.handle, status: 'pending' }
}

function normalizeEmail(email: unknown): string {
  if (typeof email !== 'string' || email.length === 0 || email.length > 254) {
    // Only reachable if the ID token has no usable email claim.
    throw invalidArgument('This account has no usable email address.')
  }
  return email
}
