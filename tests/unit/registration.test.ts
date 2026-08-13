import { describe, expect, test } from 'vitest'
import { validateRegistration } from '../../functions/src/lib/profile.js'
import { outcomeOf, type Outcome } from '../helpers.js'

const VALID = {
  handle: 'phr34k',
  legalName: 'Ada Lovelace',
  address: { street: '221B Baker St', city: 'Cincinnati', state: 'oh', zip: '45202' },
  phone: '+1 (513) 555-0134',
}

function withField(path: string, value: unknown): Record<string, unknown> {
  const [head, tail] = path.split('.')
  if (tail === undefined) {
    return { ...VALID, [head]: value }
  }
  return { ...VALID, address: { ...VALID.address, [tail]: value } }
}

describe('validateRegistration', () => {
  test('canonicalises a valid payload', () => {
    const result = validateRegistration({
      ...VALID,
      legalName: '  Ada   Lovelace ',
    })
    expect(result).toEqual({
      handle: 'phr34k',
      legalName: 'Ada Lovelace', // whitespace collapsed and trimmed
      address: { ...VALID.address, state: 'OH' }, // two-letter code upper-cased
      phone: '+1 (513) 555-0134',
    })
  })

  test.each<[label: string, payload: unknown, expected: Outcome]>([
    ['accepts the baseline payload', VALID, 'ok'],
    ['accepts a spelled-out state', withField('address.state', 'Ohio'), 'ok'],
    ['accepts ZIP+4', withField('address.zip', '45202-1234'), 'ok'],
    ['accepts a non-Latin legal name', withField('legalName', 'Ada Ловлейс'), 'ok'],
    // Unknown fields are rejected rather than dropped: a client that sends
    // `status` or `email` must not believe the server stored it.
    ['rejects unknown top-level fields', { ...VALID, status: 'approved' }, 'invalid-argument'],
    ['rejects a client-supplied email', { ...VALID, email: 'me@example.org' }, 'invalid-argument'],
    ['rejects unknown address fields', withField('address.country', 'US'), 'invalid-argument'],
    ['rejects a prototype-polluting key', { ...VALID, ['__proto__']: {} }, 'invalid-argument'],
    ['rejects a missing address', { ...VALID, address: undefined }, 'invalid-argument'],
    ['rejects an array in place of the address', { ...VALID, address: [] }, 'invalid-argument'],
    ['rejects a non-object payload', 'phr34k', 'invalid-argument'],
    [
      'rejects an oversized legal name',
      withField('legalName', 'a'.repeat(101)),
      'invalid-argument',
    ],
    ['rejects a legal name of punctuation', withField('legalName', '-- --'), 'invalid-argument'],
    [
      'rejects a newline injected into a name',
      withField('legalName', 'Ada\nLovelace'),
      'invalid-argument',
    ],
    ['rejects a non-US postal code', withField('address.zip', 'EC1A 1BB'), 'invalid-argument'],
    ['rejects a phone with too few digits', withField('phone', '555-01'), 'invalid-argument'],
    ['rejects a phone of punctuation only', withField('phone', '(((((((('), 'invalid-argument'],
    ['rejects a phone with letters', withField('phone', '555-CALL-NOW'), 'invalid-argument'],
    ['rejects an empty street', withField('address.street', ''), 'invalid-argument'],
  ])('%s', (_label, payload, expected) => {
    expect(outcomeOf(() => validateRegistration(payload))).toBe(expected)
  })
})
