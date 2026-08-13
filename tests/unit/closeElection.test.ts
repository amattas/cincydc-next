// closeElection / closeDueElections against the in-memory Firestore double
// (tests/helpers/fakeFirestore.ts).
//
// The properties under test: a close happens exactly once, the published
// turnout is the size of the very snapshot the tally was computed from, and a
// failed audit write cannot turn a committed close into an error.

import { describe, expect, test, vi } from 'vitest'
import { closeDueElections, closeElection } from '../../functions/src/logic/elections.js'
import { createFakeFirestore, type DocData, type FakeFirestore } from '../helpers/fakeFirestore.js'
import { outcomeOfAsync, type Outcome } from '../helpers.js'

const asDb = (db: FakeFirestore) => db as unknown as Parameters<typeof closeElection>[0]

const OPENS_AT = 1_700_000_000_000
const CLOSES_AT = 1_800_000_000_000
const AFTER_CLOSE = CLOSES_AT + 1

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

const vote = (choices: DocData, votedAt = OPENS_AT + 1): DocData => ({ choices, votedAt })

const BY_ADMIN = { actorUid: 'admin-uid', action: 'election.close' } as const

const SEED_WITH_VOTES: Record<string, DocData> = {
  'elections/e1': election(),
  'elections/e1/votes/u1': vote({ president: ['alice'], 'at-large': ['carol', 'dave'] }),
  'elections/e1/votes/u2': vote({ president: ['alice'], 'at-large': ['carol'] }),
  'elections/e1/votes/u3': vote({ president: ['bob'] }),
}

describe('closeElection', () => {
  test('publishes a tally, a turnout and a closed status from one vote snapshot', async () => {
    const db = createFakeFirestore({ ...SEED_WITH_VOTES })

    const result = await closeElection(asDb(db), 'e1', BY_ADMIN, AFTER_CLOSE)

    expect(result).toEqual({
      electionId: 'e1',
      turnout: 3,
      anomalies: 0,
      results: {
        president: { alice: 2, bob: 1, nobody: 0 },
        'at-large': { carol: 2, dave: 1 },
      },
    })
    // Turnout cannot disagree with the tally it was published alongside.
    expect(result.turnout).toBe(db.pathsUnder('elections/e1/votes/').length)
    const president = result.results.president
    expect(president.alice + president.bob + president.nobody).toBe(result.turnout)

    expect(db.read('elections/e1')).toMatchObject({
      status: 'closed',
      closedAt: AFTER_CLOSE,
      turnout: 3,
      results: result.results,
    })
    expect(db.read('auditLog/auto-1')).toEqual({
      action: 'election.close',
      actorUid: 'admin-uid',
      electionId: 'e1',
      at: AFTER_CLOSE,
    })
  })

  test.each<[label: string, seed: Record<string, DocData>, expected: Outcome]>([
    [
      'an election that is already closed',
      { 'elections/e1': election({ status: 'closed' }) },
      'failed-precondition',
    ],
    [
      'an election that was never opened',
      { 'elections/e1': election({ status: 'draft' }) },
      'failed-precondition',
    ],
    ['an election that does not exist', {}, 'not-found'],
  ])('refuses to close %s, leaving it untouched', async (_label, seed, expected) => {
    const db = createFakeFirestore({ ...seed })

    expect(await outcomeOfAsync(() => closeElection(asDb(db), 'e1', BY_ADMIN, AFTER_CLOSE))).toBe(
      expected,
    )
    expect(db.dump()).toEqual(seed)
  })

  // The scheduler must never close an election early; an admin deliberately can.
  test('requireWindowElapsed refuses an election still inside its window', async () => {
    const inWindow = CLOSES_AT - 1
    const scheduled = createFakeFirestore({ ...SEED_WITH_VOTES })

    const outcome = await outcomeOfAsync(() =>
      closeElection(
        asDb(scheduled),
        'e1',
        { actorUid: null, action: 'election.autoClose', requireWindowElapsed: true },
        inWindow,
      ),
    )

    expect(outcome).toBe('failed-precondition')
    expect(scheduled.read('elections/e1')).toMatchObject({ status: 'open' })

    const manual = createFakeFirestore({ ...SEED_WITH_VOTES })
    await closeElection(asDb(manual), 'e1', BY_ADMIN, inWindow)
    expect(manual.read('elections/e1')).toMatchObject({ status: 'closed', closedAt: inWindow })
  })

  // The close is already committed by the time the audit entry is written; an
  // audit failure is an operator problem, not a failed close.
  test('a failed audit write does not fail an already-committed close', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = createFakeFirestore(
      { ...SEED_WITH_VOTES },
      { failWrites: (path) => path.startsWith('auditLog/') },
    )

    const result = await closeElection(asDb(db), 'e1', BY_ADMIN, AFTER_CLOSE)

    expect(result.turnout).toBe(3)
    expect(db.read('elections/e1')).toMatchObject({ status: 'closed' })
    expect(db.pathsUnder('auditLog/')).toEqual([])
    expect(logged).toHaveBeenCalledTimes(1)
    logged.mockRestore()
  })
})

describe('closeDueElections', () => {
  test('closes only due open elections and reports failures without aborting the sweep', async () => {
    const db = createFakeFirestore({
      'elections/due': election({ closesAt: AFTER_CLOSE - 2 }),
      'elections/due/votes/u1': vote({ president: ['alice'] }),
      // Malformed ballot: parseElection rejects it, and the sweep must carry on.
      'elections/broken': election({ closesAt: AFTER_CLOSE - 2, questions: [] }),
      'elections/not-yet': election({ closesAt: AFTER_CLOSE + 10_000 }),
      'elections/already-closed': election({ status: 'closed', closesAt: AFTER_CLOSE - 2 }),
      'elections/never-opened': election({ status: 'draft', closesAt: AFTER_CLOSE - 2 }),
    })

    const summary = await closeDueElections(asDb(db), AFTER_CLOSE)

    expect(summary.closed).toEqual(['due'])
    expect(summary.failed).toEqual([
      { electionId: 'broken', message: expect.stringContaining('not configured correctly') },
    ])
    expect(db.read('elections/due')).toMatchObject({ status: 'closed', turnout: 1 })
    expect(db.read('elections/broken')).toMatchObject({ status: 'open' })
    expect(db.read('elections/not-yet')).toMatchObject({ status: 'open' })
    expect(db.read('elections/never-opened')).toMatchObject({ status: 'draft' })
  })
})
