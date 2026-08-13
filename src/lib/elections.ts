// Elections. Ballots themselves are never written from the client — castVote and
// closeElection are callables. Everything here that touches Firestore directly is
// shaped to what firestore.rules will actually accept:
//   - members may only list elections with status pinned to a single value, so the
//     member view runs two '==' queries and merges them client-side
//   - creates must be drafts owned by the caller, with no results/turnout/closedAt
//   - updates may never touch results/turnout/closedAt/createdBy
//   - the only client status transition is draft -> open

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from './firebase'
import { attempt, withMessages, type Result } from './service'
import type {
  BallotChoices,
  BallotType,
  Election,
  ElectionQuestion,
  RecordedVote,
  VoterMarker,
} from './types'

export type { Result } from './service'

export interface ElectionRecord extends Election {
  id: string
}

/** The promise each ballot type makes to the voter. Shown before and during voting. */
export const BALLOT_NOTICE: Record<BallotType, string> = {
  secret: 'your ballot is anonymous — we record that you voted, not how.',
  recorded: 'this is a recorded vote — the board can see your choices.',
}

/** The fields a board member fills in. Status and ownership are set here, not there. */
export interface ElectionDraftInput {
  title: string
  description: string
  ballotType: BallotType
  opensAt: number
  closesAt: number
  questions: ElectionQuestion[]
}

const ELECTIONS = 'elections'

function toRecords(docs: { id: string; data: () => unknown }[]): ElectionRecord[] {
  return docs.map((entry) => ({ id: entry.id, ...(entry.data() as Election) }))
}

function byOpensAtDesc(a: ElectionRecord, b: ElectionRecord): number {
  return b.opensAt - a.opensAt
}

/**
 * Everything a member is allowed to see: open and closed elections, newest first.
 * Two separate '==' reads, because the rules constrain `status` per query and the
 * 'in' form is not something we rely on.
 */
export function listElectionsForMember(): Promise<Result<ElectionRecord[]>> {
  return attempt(async () => {
    const [open, closed] = await Promise.all([
      getDocs(query(collection(db, ELECTIONS), where('status', '==', 'open'))),
      getDocs(query(collection(db, ELECTIONS), where('status', '==', 'closed'))),
    ])
    return [...toRecords(open.docs), ...toRecords(closed.docs)].sort(byOpensAtDesc)
  })
}

/** Board view: drafts included. */
export function listElectionsAdmin(): Promise<Result<ElectionRecord[]>> {
  return attempt(async () => {
    const snapshot = await getDocs(query(collection(db, ELECTIONS), orderBy('opensAt', 'desc')))
    return toRecords(snapshot.docs)
  })
}

/** Your own turnout marker, or null when you have not voted. Never holds choices. */
export function getVoterMarker(
  electionId: string,
  uid: string,
): Promise<Result<VoterMarker | null>> {
  return attempt(async () => {
    const snapshot = await getDoc(doc(db, ELECTIONS, electionId, 'voters', uid))
    return snapshot.exists() ? (snapshot.data() as VoterMarker) : null
  })
}

/** Recorded ballots only — secret ballots are unreadable by design, including to you. */
export function getOwnRecordedVote(
  electionId: string,
  uid: string,
): Promise<Result<RecordedVote | null>> {
  return attempt(async () => {
    const snapshot = await getDoc(doc(db, ELECTIONS, electionId, 'votes', uid))
    return snapshot.exists() ? (snapshot.data() as RecordedVote) : null
  })
}

/** Creates a draft. Results keys are server-only and are never sent from here. */
export function createElection(
  input: ElectionDraftInput,
  createdBy: string,
): Promise<Result<string>> {
  return attempt(async () => {
    const created = await addDoc(collection(db, ELECTIONS), {
      ...input,
      status: 'draft',
      createdBy,
    })
    return created.id
  })
}

/** Drafts only — once voting opens, questions/ballotType/opensAt are frozen. */
export function updateDraftElection(
  electionId: string,
  input: ElectionDraftInput,
): Promise<Result<void>> {
  return attempt(async () => {
    await updateDoc(doc(db, ELECTIONS, electionId), { ...input })
  })
}

/** draft -> open. The only status transition a client may make. */
export function openElection(electionId: string): Promise<Result<void>> {
  return attempt(async () => {
    await updateDoc(doc(db, ELECTIONS, electionId), { status: 'open' })
  })
}

/** Voting can be given more time; it cannot be given a different question set. */
export function extendCloseTime(electionId: string, closesAt: number): Promise<Result<void>> {
  return attempt(async () => {
    await updateDoc(doc(db, ELECTIONS, electionId), { closesAt })
  })
}

/** Drafts only. An election that has ever been open is part of the record. */
export function deleteDraft(electionId: string): Promise<Result<void>> {
  return attempt(async () => {
    await deleteDoc(doc(db, ELECTIONS, electionId))
  })
}

/**
 * Casts a ballot. `choices` maps questionId -> selected optionIds; omitting a
 * question abstains from it.
 */
export async function callCastVote(
  electionId: string,
  choices: BallotChoices,
): Promise<Result<void>> {
  const result = await attempt<void>(async () => {
    await httpsCallable(functions, 'castVote')({ electionId, choices })
  })
  return withMessages(result, {
    'already-exists': 'you have already voted in this election.',
    'failed-precondition': 'this election is not open for voting.',
    'invalid-argument': 'that ballot was rejected. check your selections and try again.',
    'permission-denied': 'only approved members can vote.',
  })
}

/** Board only. Tallies the ballots and writes results, turnout and closedAt. */
export async function callCloseElection(electionId: string): Promise<Result<void>> {
  const result = await attempt<void>(async () => {
    await httpsCallable(functions, 'closeElection')({ electionId })
  })
  return withMessages(result, {
    'failed-precondition': 'that election is not open, so there is nothing to close.',
  })
}

/** Counts for one question, highest first, with the leaders flagged. */
export interface OptionTally {
  id: string
  label: string
  count: number
  winner: boolean
}

export function tallyQuestion(
  question: ElectionQuestion,
  results?: Election['results'],
): {
  tallies: OptionTally[]
  max: number
} {
  const counts = results?.[question.id] ?? {}
  const max = question.options.reduce((top, option) => Math.max(top, counts[option.id] ?? 0), 0)
  const tallies = question.options
    .map((option) => {
      const count = counts[option.id] ?? 0
      return { id: option.id, label: option.label, count, winner: max > 0 && count === max }
    })
    .sort((a, b) => b.count - a.count)
  return { tallies, max }
}
