import { describe, expect, test } from 'vitest'
import { normalizeHandle, validateHandle } from '../../functions/src/lib/handle.js'
import { outcomeOf, type Outcome } from '../helpers.js'

// The handle is the only identity shared between members, so every rejection
// below is an impersonation or storage-integrity control, not cosmetics.
describe('validateHandle', () => {
  test.each<[label: string, input: unknown, expected: Outcome]>([
    ['accepts a plain handle', 'phr34k', 'ok'],
    ['accepts hyphen and underscore', 'a_b-c', 'ok'],
    ['accepts the minimum length', 'abc', 'ok'],
    ['accepts the maximum length', 'a'.repeat(20), 'ok'],
    ['rejects one character below the minimum', 'ab', 'invalid-argument'],
    ['rejects one character above the maximum', 'a'.repeat(21), 'invalid-argument'],
    ['rejects spaces', 'two words', 'invalid-argument'],
    ['rejects punctuation used for display spoofing', 'root@dc513', 'invalid-argument'],
    [
      'rejects path separators that would escape the handles collection',
      'a/b/c',
      'invalid-argument',
    ],
    ['rejects non-ASCII Cyrillic lookalikes', 'phr\u0435\u0435k', 'invalid-argument'],
    ['rejects zero-width characters', 'ph\u200Br34k', 'invalid-argument'],
    ['rejects a handle with no alphanumeric character', '-_-', 'invalid-argument'],
    ['rejects the reserved Firestore __id__ form', '__id__', 'invalid-argument'],
    ['rejects a reserved authority name regardless of case', 'AdMiN', 'invalid-argument'],
    ['rejects non-strings', 42, 'invalid-argument'],
    ['rejects null', null, 'invalid-argument'],
  ])('%s', (_label, input, expected) => {
    expect(outcomeOf(() => validateHandle(input))).toBe(expected)
  })

  test('preserves the caller’s casing but trims surrounding whitespace', () => {
    expect(validateHandle('  PhreaK  ')).toBe('PhreaK')
  })
})

describe('normalizeHandle', () => {
  test('collapses case so uniqueness is case-insensitive', () => {
    const key = normalizeHandle(validateHandle('PhreaK'))
    expect(key).toBe('phreak')
    expect(normalizeHandle(validateHandle('phreak'))).toBe(key)
  })
})
