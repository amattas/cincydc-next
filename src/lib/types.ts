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

// profiles/{uid} — PII stays here; only `handle` is ever shown to other members.
export interface Profile {
  handle: string
  legalName: string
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

export type BallotType = 'secret' | 'recorded'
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
  ballotType: BallotType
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

// elections/{id}/voters/{uid} — turnout marker, holds no ballot content.
export interface VoterMarker {
  votedAt: number
}

// elections/{id}/ballots/{autoId} — SECRET ballots. Must never carry a uid,
// a precise timestamp, or any other value derived from the voter.
export interface SecretBallot {
  choices: BallotChoices
}

// elections/{id}/votes/{uid} — RECORDED votes, deliberately attributable.
export interface RecordedVote {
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
