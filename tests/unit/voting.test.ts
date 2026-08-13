// castVote against the in-memory Firestore double (tests/helpers/fakeFirestore.ts).
//
// The property under test is the one-vote rule: a vote is
// elections/{id}/votes/{uid}, written once, only while the election is open,
// and only with selections that belong to that ballot.

import { describe, expect, test } from 'vitest'
import { castVote } from '../../functions/src/logic/voting.js'
import { createFakeFirestore, type DocData, type FakeFirestore } from '../helpers/fakeFirestore.js'
import { outcomeOfAsync, type Outcome } from '../helpers.js'

const asDb = (db: FakeFirestore) => db as unknown as Parameters<typeof castVote>[0]

const OPENS_AT = 1_700_000_000_000
const CLOSES_AT = 1_800_000_000_000
const NOW = 1_750_000_000_000

const QUESTIONS = [
  {
    id: 'president',
    text: 'President',
    maxSelections: 1,
    options: [
      { id: 'alice', label: 'Alice' },
      { id: 'bob', label: 'Bob' },
      { id: 'nobody', label: 'None of the above' },
    ],
  },
  {
    id: 'at-large',
    text: 'At-large seats',
    maxSelections: 2,
    options: [
      { id: 'carol', label: 'Carol' },
      { id: 'dave', label: 'Dave' },
    ],
  },
]

function election(overrides: DocData = {}): DocData {
  return {
    title: 'Board 2026',
    description: '',
    status: 'open',
    opensAt: OPENS_AT,
    closesAt: CLOSES_AT,
    createdBy: 'admin-uid',
    questions: QUESTIONS,
    ...overrides,
  }
}

const OPEN_ELECTION = { 'elections/e1': election() }
const VOTES = 'elections/e1/votes/'

describe('castVote', () => {
  test('writes exactly one vote document, keyed by the voter uid', async () => {
    const db = createFakeFirestore(OPEN_ELECTION)

    const result = await castVote(
      asDb(db),
      'u1',
      { electionId: 'e1', choices: { president: ['alice'], 'at-large': ['dave', 'carol'] } },
      NOW,
    )

    expect(result).toEqual({ electionId: 'e1' })
    expect(db.pathsUnder(VOTES)).toEqual(['elections/e1/votes/u1'])
    // Exactly the ballot and nothing else: no voter marker, no uid field, and
    // the selections rebuilt in election order rather than submitted order.
    expect(db.read('elections/e1/votes/u1')).toEqual({
      choices: { president: ['alice'], 'at-large': ['carol', 'dave'] },
      votedAt: NOW,
    })
  })

  test('stores only the questions the voter answered', async () => {
    const db = createFakeFirestore(OPEN_ELECTION)

    await castVote(asDb(db), 'u1', { electionId: 'e1', choices: { president: ['bob'] } }, NOW)

    expect(db.read('elections/e1/votes/u1')).toEqual({
      choices: { president: ['bob'] },
      votedAt: NOW,
    })
  })

  test('refuses a second vote from the same member', async () => {
    const db = createFakeFirestore(OPEN_ELECTION)
    await castVote(asDb(db), 'u1', { electionId: 'e1', choices: { president: ['alice'] } }, NOW)

    const outcome = await outcomeOfAsync(() =>
      castVote(asDb(db), 'u1', { electionId: 'e1', choices: { president: ['bob'] } }, NOW + 1),
    )

    expect(outcome).toBe('already-exists')
    expect(db.read('elections/e1/votes/u1')).toEqual({
      choices: { president: ['alice'] },
      votedAt: NOW,
    })
  })

  // The "have you voted" read cannot be the only guard: a vote that lands
  // between that read and the commit must still lose, because tx.create fails
  // its precondition rather than overwriting the ballot already on record.
  test('refuses a vote that appears between the read and the commit', async () => {
    let injected = false
    const db = createFakeFirestore(OPEN_ELECTION, {
      onBeforeCommit: (store) => {
        if (injected) return
        injected = true
        store.put('elections/e1/votes/u1', {
          choices: { president: ['bob'] },
          votedAt: NOW - 1,
        })
      },
    })

    await expect(
      castVote(asDb(db), 'u1', { electionId: 'e1', choices: { president: ['alice'] } }, NOW),
    ).rejects.toThrow(/ALREADY_EXISTS/)

    expect(db.read('elections/e1/votes/u1')).toEqual({
      choices: { president: ['bob'] },
      votedAt: NOW - 1,
    })
  })

  test.each<[label: string, seed: Record<string, DocData>, now: number, expected: Outcome]>([
    [
      'the election is still a draft',
      { 'elections/e1': election({ status: 'draft' }) },
      NOW,
      'failed-precondition',
    ],
    [
      'the election is already closed',
      { 'elections/e1': election({ status: 'closed' }) },
      NOW,
      'failed-precondition',
    ],
    ['voting has not opened yet', OPEN_ELECTION, OPENS_AT - 1, 'failed-precondition'],
    ['voting has closed', OPEN_ELECTION, CLOSES_AT + 1, 'failed-precondition'],
    ['there is no such election', {}, NOW, 'not-found'],
  ])('records nothing when %s', async (_label, seed, now, expected) => {
    const db = createFakeFirestore(seed)

    const outcome = await outcomeOfAsync(() =>
      castVote(asDb(db), 'u1', { electionId: 'e1', choices: { president: ['alice'] } }, now),
    )

    expect(outcome).toBe(expected)
    expect(db.pathsUnder(VOTES)).toEqual([])
  })

  // validateChoices is exercised directly in choices.test.ts; what matters here
  // is that castVote runs it against THIS election's ballot and writes nothing
  // when it fails.
  test.each<[label: string, payload: unknown]>([
    ['an unsupported top-level field', { electionId: 'e1', choices: {}, votedAt: 1 }],
    ['a question that is not on the ballot', { electionId: 'e1', choices: { mayor: ['alice'] } }],
    [
      'an option that is not on the question',
      { electionId: 'e1', choices: { president: ['mallory'] } },
    ],
    [
      'more selections than maxSelections allows',
      { electionId: 'e1', choices: { president: ['alice', 'bob'] } },
    ],
    ['an explicitly empty selection', { electionId: 'e1', choices: { president: [] } }],
  ])('rejects a payload with %s', async (_label, payload) => {
    const db = createFakeFirestore(OPEN_ELECTION)

    expect(await outcomeOfAsync(() => castVote(asDb(db), 'u1', payload, NOW))).toBe(
      'invalid-argument',
    )
    expect(db.pathsUnder(VOTES)).toEqual([])
  })
})
