// Server-side mirror of src/lib/types.ts.
//
// The functions workspace compiles independently (its own tsconfig rootDir is
// `src`), so it cannot import the frontend module. Keep this file byte-for-byte
// equivalent in meaning to src/lib/types.ts; any change to one must be applied
// to the other in the same commit.
//
// Fields marked "server-only" are written exclusively by the Admin SDK and are
// not (yet) part of the shared frontend model — see the deliverable report.

export type Role = 'admin' | 'member'

export type ProfileStatus = 'pending' | 'approved' | 'revoked'

export interface Address {
  street: string
  city: string
  state: string
  zip: string
}

/** Membership floor. COPPA forbids keeping member records below this age. */
export const MINIMUM_MEMBER_AGE = 13

// profiles/{uid} — PII stays here; only `handle` is ever shown to other members.
export interface Profile {
  handle: string
  legalName: string
  /**
   * 'YYYY-MM-DD'. A calendar date, not an instant: storing it as epoch millis
   * shifts the day across time zones. Server-set at registration and not
   * self-editable, like handle and email.
   */
  birthdate: string
  address: Address
  phone: string
  email: string
  status: ProfileStatus
  createdAt: number // epoch millis
}

export type EventKind = 'talk' | 'lab' | 'ctf'

// events/{id}
export interface ChapterEvent {
  title: string
  kind: EventKind
  startsAt: number // epoch millis
  venue: string
  blurb: string
  status: 'draft' | 'published'
}

export type ElectionStatus = 'draft' | 'open' | 'closed'

export interface ElectionOption {
  id: string
  label: string
}

export interface ElectionQuestion {
  id: string
  text: string
  maxSelections: number
  options: ElectionOption[]
}

// elections/{id}
export interface Election {
  title: string
  description: string
  status: ElectionStatus
  opensAt: number
  closesAt: number
  createdBy: string
  questions: ElectionQuestion[]
  // Written once by closeElection: per question, per option, vote count.
  results?: Record<string, Record<string, number>>
  turnout?: number
  closedAt?: number // server-only: set by closeElection
}

// choices: questionId -> selected optionIds
export type BallotChoices = Record<string, string[]>

// minutes/{id}
export interface Minutes {
  title: string
  meetingDate: number
  body?: string // markdown
  storagePath?: string // PDF in Storage
  createdAt: number
}

// handles/{lowercased handle} — server-written uniqueness reservation.
export interface HandleReservation {
  uid: string
  handle: string // as typed by the member, original case
  createdAt: number
}

// elections/{id}/votes/{uid} — one document per voter. Keying by uid is what
// makes a second vote impossible, so it is deliberately attributable: the app
// never surfaces who voted for what, only the tally published at close.
export interface Vote {
  choices: BallotChoices
  votedAt: number
}

// auditLog/{autoId} — server-only trail of privileged actions. Never
// client-readable (the catch-all deny in firestore.rules covers it).
export type AuditAction =
  | 'member.approve'
  | 'member.revoke'
  | 'election.close'
  | 'election.autoClose'
  // Written by scripts/grant-admin.mjs, not by any callable function.
  | 'admin.grant'
  | 'admin.stepDown'

export interface AuditEntry {
  action: AuditAction
  actorUid: string | null // null for the scheduler
  targetUid?: string
  electionId?: string
  at: number
}
