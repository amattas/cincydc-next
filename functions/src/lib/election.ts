// Stored-election parsing and the voting-window predicate.
//
// Elections are authored by admins through the client SDK (firestore.rules
// constrains who and when, but cannot practically validate nested question
// arrays). Every server path that acts on an election therefore re-parses it
// defensively before voting or tallying: a malformed question array must fail
// the request loudly, never produce a half-counted election.

import { failedPrecondition } from '../errors.js'
import type { BallotType, ElectionQuestion, ElectionStatus } from '../model.js'

const BALLOT_TYPES: readonly BallotType[] = ['secret', 'recorded']
const ELECTION_STATUSES: readonly ElectionStatus[] = ['draft', 'open', 'closed']

const MAX_QUESTIONS = 50
const MAX_OPTIONS_PER_QUESTION = 100

export interface StoredElection {
  id: string
  ballotType: BallotType
  status: ElectionStatus
  opensAt: number
  closesAt: number
  questions: ElectionQuestion[]
}

function malformed(detail: string): Error {
  // Client-visible, but election configuration is not sensitive: members can
  // already read open/closed elections. Naming the broken part is what lets a
  // board member fix it.
  return failedPrecondition(`This election is not configured correctly (${detail}).`)
}

function asFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw malformed(`${field} must be a number`)
  }
  return value
}

export function parseElection(id: string, data: unknown): StoredElection {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw malformed('document is empty')
  }
  const record = data as Record<string, unknown>

  const status = record.status
  if (typeof status !== 'string' || !ELECTION_STATUSES.includes(status as ElectionStatus)) {
    throw malformed('status is invalid')
  }
  const ballotType = record.ballotType
  if (
    typeof ballotType !== 'string' ||
    !BALLOT_TYPES.includes(ballotType as BallotType)
  ) {
    throw malformed('ballotType is invalid')
  }

  const opensAt = asFiniteNumber(record.opensAt, 'opensAt')
  const closesAt = asFiniteNumber(record.closesAt, 'closesAt')
  if (closesAt < opensAt) {
    throw malformed('closesAt is before opensAt')
  }

  return {
    id,
    status: status as ElectionStatus,
    ballotType: ballotType as BallotType,
    opensAt,
    closesAt,
    questions: parseQuestions(record.questions),
  }
}

function parseQuestions(value: unknown): ElectionQuestion[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw malformed('questions is empty')
  }
  if (value.length > MAX_QUESTIONS) {
    throw malformed('questions has too many entries')
  }

  const questionIds = new Set<string>()
  return value.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw malformed(`questions[${index}] is not an object`)
    }
    const question = entry as Record<string, unknown>
    const id = question.id
    if (typeof id !== 'string' || id.length === 0 || id.length > 128) {
      throw malformed(`questions[${index}].id is invalid`)
    }
    if (questionIds.has(id)) {
      throw malformed(`questions[${index}].id is duplicated`)
    }
    questionIds.add(id)

    const text = question.text
    if (typeof text !== 'string') {
      throw malformed(`questions[${index}].text is invalid`)
    }

    const maxSelections = question.maxSelections
    if (
      typeof maxSelections !== 'number' ||
      !Number.isInteger(maxSelections) ||
      maxSelections < 1
    ) {
      throw malformed(`questions[${index}].maxSelections must be a positive integer`)
    }

    return {
      id,
      text,
      maxSelections,
      options: parseOptions(question.options, index),
    }
  })
}

function parseOptions(value: unknown, questionIndex: number): ElectionQuestion['options'] {
  if (!Array.isArray(value) || value.length === 0) {
    throw malformed(`questions[${questionIndex}].options is empty`)
  }
  if (value.length > MAX_OPTIONS_PER_QUESTION) {
    throw malformed(`questions[${questionIndex}].options has too many entries`)
  }

  const optionIds = new Set<string>()
  return value.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw malformed(`questions[${questionIndex}].options[${index}] is not an object`)
    }
    const option = entry as Record<string, unknown>
    const id = option.id
    if (typeof id !== 'string' || id.length === 0 || id.length > 128) {
      throw malformed(`questions[${questionIndex}].options[${index}].id is invalid`)
    }
    if (optionIds.has(id)) {
      throw malformed(`questions[${questionIndex}].options[${index}].id is duplicated`)
    }
    optionIds.add(id)

    const label = option.label
    if (typeof label !== 'string') {
      throw malformed(`questions[${questionIndex}].options[${index}].label is invalid`)
    }
    return { id, label }
  })
}

/**
 * The election must be open AND inside its window. Both bounds are inclusive;
 * `now` is the server clock, never a client-supplied time.
 */
export function assertOpenForVoting(election: StoredElection, now: number): void {
  if (election.status !== 'open') {
    throw failedPrecondition('This election is not open for voting.')
  }
  if (now < election.opensAt) {
    throw failedPrecondition('Voting has not opened yet.')
  }
  if (now > election.closesAt) {
    throw failedPrecondition('Voting has closed.')
  }
}
