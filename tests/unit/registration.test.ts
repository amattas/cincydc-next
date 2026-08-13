import { describe, expect, test } from 'vitest'
import { UNDER_AGE_MESSAGE, validateRegistration } from '../../functions/src/lib/profile.js'
import { registerProfile } from '../../functions/src/logic/profiles.js'
import { createFakeFirestore, type FakeFirestore } from '../helpers/fakeFirestore.js'
import { outcomeOf, type Outcome } from '../helpers.js'

// Fixed clock: every age assertion below is relative to this instant, so the
// boundary cases cannot go flaky as the calendar moves.
const NOW = Date.UTC(2026, 7, 13) // 2026-08-13T00:00:00Z

const VALID = {
  handle: 'phr34k',
  legalName: 'Ada Lovelace',
  birthdate: '1990-05-04',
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
    const result = validateRegistration(
      {
        ...VALID,
        legalName: '  Ada   Lovelace ',
      },
      NOW,
    )
    expect(result).toEqual({
      handle: 'phr34k',
      legalName: 'Ada Lovelace', // whitespace collapsed and trimmed
      birthdate: '1990-05-04',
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

    // birthdate: a calendar date, never an instant. A malformed or impossible
    // date is invalid-argument; only a real, in-range, too-young date reaches
    // the age gate (see the table below).
    ['accepts a leap-day birthdate', withField('birthdate', '2012-02-29'), 'ok'],
    ['rejects a missing birthdate', withField('birthdate', undefined), 'invalid-argument'],
    ['rejects a non-string birthdate', withField('birthdate', 19_900_504), 'invalid-argument'],
    [
      'rejects epoch millis as a birthdate',
      withField('birthdate', '641779200000'),
      'invalid-argument',
    ],
    ['rejects a day-first date', withField('birthdate', '13-01-2026'), 'invalid-argument'],
    ['rejects unpadded components', withField('birthdate', '2026-1-1'), 'invalid-argument'],
    ['rejects a date without separators', withField('birthdate', '20260101'), 'invalid-argument'],
    [
      'rejects a timestamp suffix',
      withField('birthdate', '1990-05-04T00:00:00Z'),
      'invalid-argument',
    ],
    // JS Date would roll these over into 2026-03-02 and 2027-01-01.
    ['rejects a day that does not exist', withField('birthdate', '2026-02-30'), 'invalid-argument'],
    [
      'rejects a month that does not exist',
      withField('birthdate', '2026-13-01'),
      'invalid-argument',
    ],
    ['rejects Feb 29 in a common year', withField('birthdate', '2011-02-29'), 'invalid-argument'],
    ['rejects tomorrow', withField('birthdate', '2026-08-14'), 'invalid-argument'],
    ['rejects a far-future birthdate', withField('birthdate', '2099-01-01'), 'invalid-argument'],
    ['rejects a pre-1900 birthdate', withField('birthdate', '1899-12-31'), 'invalid-argument'],
  ])('%s', (_label, payload, expected) => {
    expect(outcomeOf(() => validateRegistration(payload, NOW))).toBe(expected)
  })

  // Age is computed from UTC calendar components on both sides, and every
  // ambiguous case resolves toward "under 13" — the safe direction under COPPA.
  test.each<[label: string, birthdate: string, now: number, expected: Outcome]>([
    ['accepts someone whose 13th birthday is today', '2013-08-13', NOW, 'ok'],
    ['rejects the day before the 13th birthday', '2013-08-14', NOW, 'failed-precondition'],
    ['accepts someone thirteen and a bit', '2013-01-01', NOW, 'ok'],
    ['rejects a twelve-year-old', '2014-01-01', NOW, 'failed-precondition'],
    ['rejects a newborn', '2026-08-13', NOW, 'failed-precondition'],
    ['accepts an adult', '1980-06-15', NOW, 'ok'],
    // A Feb-29 birthday has no anniversary in a common year. It lands on Mar 1,
    // not Feb 28: the later date, so the birthday is delayed, not brought
    // forward.
    [
      'leap-day birthday has not arrived on Feb 28',
      '2012-02-29',
      Date.UTC(2025, 1, 28),
      'failed-precondition',
    ],
    ['leap-day birthday arrives on Mar 1', '2012-02-29', Date.UTC(2025, 2, 1), 'ok'],
  ])('%s', (_label, birthdate, now, expected) => {
    expect(outcomeOf(() => validateRegistration({ ...VALID, birthdate }, now))).toBe(expected)
  })
})

// COPPA: a refused application must leave nothing behind. The paired accepted
// case is what makes the "store is empty" assertion meaningful — it proves the
// same call does write when the applicant is eligible.
describe('registerProfile persistence', () => {
  const CALLER = { uid: 'applicant-uid', email: 'ada@example.org' }
  const asDb = (db: FakeFirestore) => db as unknown as Parameters<typeof registerProfile>[0]

  test('stores the profile and handle reservation for an eligible applicant', async () => {
    const db = createFakeFirestore()

    await expect(registerProfile(asDb(db), CALLER, VALID, NOW)).resolves.toEqual({
      handle: 'phr34k',
      status: 'pending',
    })

    expect(db.read(`profiles/${CALLER.uid}`)).toEqual({
      handle: 'phr34k',
      legalName: 'Ada Lovelace',
      birthdate: '1990-05-04',
      address: { ...VALID.address, state: 'OH' },
      phone: VALID.phone,
      email: CALLER.email,
      status: 'pending',
      createdAt: NOW,
    })
    expect(db.read('handles/phr34k')).toBeDefined()
  })

  test('writes nothing at all when the applicant is under 13', async () => {
    const db = createFakeFirestore()

    await expect(
      registerProfile(asDb(db), CALLER, { ...VALID, birthdate: '2016-01-01' }, NOW),
    ).rejects.toMatchObject({
      code: 'failed-precondition',
      // Shown to the applicant verbatim, and it never echoes what they typed.
      message: UNDER_AGE_MESSAGE,
    })

    // Covers profiles AND handles: no reservation, no partial record.
    expect(db.dump()).toEqual({})
  })
})
