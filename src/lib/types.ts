// Shared data model. Mirrors the Firestore layout enforced by firestore.rules
// and the Cloud Functions in functions/src.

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

// Server-written document shapes below are kept in sync by hand with
// functions/src/model.ts — change them in both places.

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

// minutes/{id}
export interface Minutes {
  title: string
  meetingDate: number
  body?: string // markdown
  storagePath?: string // PDF in Storage
  createdAt: number
}
