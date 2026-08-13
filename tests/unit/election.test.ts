import { describe, expect, test } from 'vitest'
import { assertOpenForVoting, parseElection } from '../../functions/src/lib/election.js'
import { outcomeOf, type Outcome } from '../helpers.js'

const OPENS_AT = 1_700_000_000_000
const CLOSES_AT = OPENS_AT + 86_400_000

const ELECTION = {
  title: 'Board 2026',
  description: '',
  status: 'open',
  opensAt: OPENS_AT,
  closesAt: CLOSES_AT,
  createdBy: 'admin-uid',
  questions: [
    {
      id: 'president',
      text: 'President',
      maxSelections: 1,
      options: [
        { id: 'alice', label: 'Alice' },
        { id: 'bob', label: 'Bob' },
      ],
    },
  ],
}

function withOverride(override: Record<string, unknown>): Record<string, unknown> {
  return { ...ELECTION, ...override }
}

// Elections are authored by admins through the client SDK, so the stored
// document is only as trustworthy as the console session that wrote it. A
// malformed ballot must stop voting and tallying, not half-count an election.
describe('parseElection', () => {
  test.each<[label: string, data: unknown, expected: Outcome]>([
    ['accepts a well-formed election', ELECTION, 'ok'],
    ['rejects an unknown status', withOverride({ status: 'cancelled' }), 'failed-precondition'],
    [
      'rejects a window that closes before it opens',
      withOverride({ closesAt: OPENS_AT - 1 }),
      'failed-precondition',
    ],
    [
      'rejects a non-numeric window bound',
      withOverride({ closesAt: '2026-01-01' }),
      'failed-precondition',
    ],
    [
      'rejects an election with no questions',
      withOverride({ questions: [] }),
      'failed-precondition',
    ],
    [
      'rejects duplicate question ids that would merge two races',
      withOverride({ questions: [ELECTION.questions[0], ELECTION.questions[0]] }),
      'failed-precondition',
    ],
    [
      'rejects duplicate option ids that would double-count a candidate',
      withOverride({
        questions: [
          {
            ...ELECTION.questions[0],
            options: [
              { id: 'alice', label: 'Alice' },
              { id: 'alice', label: 'Alice (again)' },
            ],
          },
        ],
      }),
      'failed-precondition',
    ],
    [
      'rejects maxSelections below one, which would make every ballot invalid',
      withOverride({ questions: [{ ...ELECTION.questions[0], maxSelections: 0 }] }),
      'failed-precondition',
    ],
    [
      'rejects a question with no options',
      withOverride({ questions: [{ ...ELECTION.questions[0], options: [] }] }),
      'failed-precondition',
    ],
    ['rejects a missing document', undefined, 'failed-precondition'],
  ])('%s', (_label, data, expected) => {
    expect(outcomeOf(() => parseElection('e1', data))).toBe(expected)
  })
})

describe('assertOpenForVoting', () => {
  test.each<[label: string, status: string, now: number, expected: Outcome]>([
    ['accepts a vote inside the window', 'open', OPENS_AT + 1, 'ok'],
    ['accepts a vote exactly at the opening instant', 'open', OPENS_AT, 'ok'],
    ['accepts a vote one millisecond before closing', 'open', CLOSES_AT - 1, 'ok'],
    ['rejects a vote one millisecond before opening', 'open', OPENS_AT - 1, 'failed-precondition'],
    // The window is half-open: closesAt is when voting ends, and it is also the
    // instant the auto-closer treats as elapsed. Both must agree on who wins.
    ['rejects a vote exactly at the closing instant', 'open', CLOSES_AT, 'failed-precondition'],
    ['rejects a vote in a draft election', 'draft', OPENS_AT + 1, 'failed-precondition'],
    ['rejects a vote in a closed election', 'closed', OPENS_AT + 1, 'failed-precondition'],
  ])('%s', (_label, status, now, expected) => {
    const election = parseElection('e1', withOverride({ status }))
    expect(outcomeOf(() => assertOpenForVoting(election, now))).toBe(expected)
  })
})
