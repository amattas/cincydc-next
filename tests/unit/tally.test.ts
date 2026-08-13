import { describe, expect, test } from 'vitest'
import { tally } from '../../functions/src/lib/tally.js'
import type { ElectionQuestion } from '../../functions/src/model.js'

const QUESTIONS: ElectionQuestion[] = [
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

describe('tally', () => {
  test('counts every option, including options nobody chose', () => {
    const { results, anomalies } = tally(QUESTIONS, [
      { president: ['alice'], 'at-large': ['carol', 'dave'] },
      { president: ['bob'], 'at-large': ['carol'] },
      { president: ['alice'] }, // abstained on the second question
    ])

    expect(results).toEqual({
      president: { alice: 2, bob: 1, nobody: 0 },
      'at-large': { carol: 2, dave: 1 },
    })
    expect(anomalies).toBe(0)
  })

  test('produces an all-zero result for an election with no ballots', () => {
    expect(tally(QUESTIONS, []).results).toEqual({
      president: { alice: 0, bob: 0, nobody: 0 },
      'at-large': { carol: 0, dave: 0 },
    })
  })

  // Stored ballots are validated on write, so anything malformed here means
  // the data was tampered with or half-written: it must be reported, and it
  // must not invent counters or abort the close.
  test.each<[label: string, ballot: unknown]>([
    ['a question that is not on the ballot', { mayor: ['alice'] }],
    ['an option that is not on the question', { president: ['mallory'] }],
    ['a duplicated option', { president: ['alice', 'alice'] }],
    ['more selections than maxSelections', { president: ['alice', 'bob'] }],
    ['a duplicated option within maxSelections', { 'at-large': ['carol', 'carol'] }],
    ['a non-array selection', { president: 'alice' }],
    ['a non-object ballot', 'alice'],
    ['a missing ballot document', undefined],
  ])('reports %s as an anomaly without corrupting the count', (_label, ballot) => {
    const { results, anomalies } = tally(QUESTIONS, [{ president: ['bob'] }, ballot])
    expect(anomalies).toBe(1)
    expect(results.president.bob).toBe(1)
    expect(Object.keys(results.president).sort()).toEqual(['alice', 'bob', 'nobody'])
  })
})
