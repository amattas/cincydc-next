// Membership lifecycle: approve (pending -> approved + role=member) and revoke.
//
// Two invariants worth stating explicitly, because both are easy to break:
//
//  * approveMember must never downgrade an admin. The board approves members
//    from the same screen they use for everything else; a careless approval of
//    a fellow board member must not silently strip their role.
//  * revokeMember must never remove an admin. Demoting the board is a
//    deliberately out-of-band action (scripts/grant-admin.mjs, which needs
//    service-account credentials), so a single compromised admin session cannot
//    lock out the rest of the board.
//
// Write ordering is chosen so that a partial failure always lands on the LESS
// privileged side: approve writes status first and the claim second; revoke
// removes the claim first and writes status second.

import type { Auth, UserRecord } from 'firebase-admin/auth'
import type { Firestore } from 'firebase-admin/firestore'
import { PROFILES } from '../collections.js'
import { failedPrecondition, notFound } from '../errors.js'
import { readUidPayload } from '../lib/validate.js'
import type { ProfileStatus, Role } from '../model.js'
import { recordAudit } from './audit.js'

export interface MembershipResult {
  uid: string
  status: ProfileStatus
  role: Role | null
}

export async function approveMember(
  db: Firestore,
  auth: Auth,
  actorUid: string,
  data: unknown,
  now: number = Date.now(),
): Promise<MembershipResult> {
  const targetUid = readUidPayload(data)

  const profileRef = db.collection(PROFILES).doc(targetUid)
  const profileSnap = await profileRef.get()
  if (!profileSnap.exists) {
    throw notFound('No profile exists for that account.')
  }

  // Intentionally status-agnostic: approving a 'revoked' profile reinstates
  // the member. Revocation is a board decision and so is its reversal.
  const user = await getUser(auth, targetUid)
  const claims = { ...(user.customClaims ?? {}) }
  // Never downgrade an existing admin.
  const role: Role = claims.role === 'admin' ? 'admin' : 'member'

  await profileRef.update({ status: 'approved' satisfies ProfileStatus })
  await auth.setCustomUserClaims(targetUid, { ...claims, role })
  await recordAudit(db, {
    action: 'member.approve',
    actorUid,
    targetUid,
    at: now,
  })

  return { uid: targetUid, status: 'approved', role }
}

export async function revokeMember(
  db: Firestore,
  auth: Auth,
  actorUid: string,
  data: unknown,
  now: number = Date.now(),
): Promise<MembershipResult> {
  const targetUid = readUidPayload(data)

  const user = await getUser(auth, targetUid)
  const claims = { ...(user.customClaims ?? {}) }
  if (claims.role === 'admin') {
    throw failedPrecondition(
      'Board members cannot be revoked here; use the grant-admin script to step them down first.',
    )
  }

  const profileRef = db.collection(PROFILES).doc(targetUid)
  const profileSnap = await profileRef.get()

  // Claim first: this is the credential that unlocks member reads.
  delete claims.role
  await auth.setCustomUserClaims(targetUid, claims)
  // Custom claims only refresh when a new ID token is minted, so an ID token
  // issued moments ago keeps the member role until it expires (<= 1 hour).
  // Revoking refresh tokens stops the session being renewed past that point.
  await auth.revokeRefreshTokens(targetUid)

  if (profileSnap.exists) {
    await profileRef.update({ status: 'revoked' satisfies ProfileStatus })
  }
  await recordAudit(db, {
    action: 'member.revoke',
    actorUid,
    targetUid,
    at: now,
  })

  return {
    uid: targetUid,
    status: 'revoked',
    role: null,
  }
}

async function getUser(auth: Auth, uid: string): Promise<UserRecord> {
  try {
    return await auth.getUser(uid)
  } catch (error) {
    if (isUserNotFound(error)) {
      throw notFound('No such account.')
    }
    throw error
  }
}

function isUserNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'auth/user-not-found'
  )
}
