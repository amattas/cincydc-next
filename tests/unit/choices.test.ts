import { describe, expect, test } from 'vitest'
import { validateChoices } from '../../functions/src/lib/choices.js'
import type { ElectionQuestion } from '../../functions/src/model.js'
import { outcomeOf, type Outcome } from '../helpers.js'

const QUESTIONS: ElectionQuestion[] = [
  {
    id: 'president',
    text: 'President',
    maxSelections: 1,
    options: [
      { id: 'alice', label: 'Alice' },
      { id: 'bob', label: 'Bob' },
    ],
  },
  {
    id: 'at-large',
    text: 'At-large seats (choose up to 2)',
    maxSelections: 2,
    options: [
      { id: 'carol', label: 'Carol' },
      { id: 'dave', label: 'Dave' },
      { id: 'erin', label: 'Erin' },
    ],
  },
]

describe('validateChoices', () => {
  test.each<[label: string, choices: unknown, expected: Outcome]>([
    ['accepts one selection per question', { president: ['alice'], 'at-large': ['carol'] }, 'ok'],
    ['accepts a full multi-select', { president: ['bob'], 'at-large': ['carol', 'erin'] }, 'ok'],
    ['accepts an omitted question as an abstention', { president: ['alice'] }, 'ok'],
    ['accepts an entirely blank ballot', {}, 'ok'],
    ['rejects an unknown question id', { mayor: ['alice'] }, 'invalid-argument'],
    ['rejects an option from another question', { president: ['carol'] }, 'invalid-argument'],
    ['rejects an unknown option id', { president: ['mallory'] }, 'invalid-argument'],
    [
      'rejects over-voting a single-select question',
      { president: ['alice', 'bob'] },
      'invalid-argument',
    ],
    [
      'rejects exceeding maxSelections',
      { 'at-large': ['carol', 'dave', 'erin'] },
      'invalid-argument',
    ],
    [
      'rejects a repeated option used to double-count',
      { 'at-large': ['carol', 'carol'] },
      'invalid-argument',
    ],
    ['rejects an empty selection array', { president: [] }, 'invalid-argument'],
    ['rejects a bare string instead of an array', { president: 'alice' }, 'invalid-argument'],
    ['rejects non-string option ids', { president: [1] }, 'invalid-argument'],
    ['rejects a non-object payload', ['alice'], 'invalid-argument'],
    ['rejects a prototype-polluting key', { ['__proto__']: ['alice'] }, 'invalid-argument'],
  ])('%s', (_label, choices, expected) => {
    expect(outcomeOf(() => validateChoices(QUESTIONS, choices))).toBe(expected)
  })

  // A stored vote must not depend on caller-chosen structure: two members who
  // picked the same options must produce byte-identical documents, whatever
  // order their client happened to serialise.
  test('rebuilds the ballot in election order regardless of submitted order', () => {
    const canonical = validateChoices(QUESTIONS, {
      'at-large': ['erin', 'carol'],
      president: ['bob'],
    })
    expect(Object.keys(canonical)).toEqual(['president', 'at-large'])
    expect(canonical['at-large']).toEqual(['carol', 'erin'])
  })
})
