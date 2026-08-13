// Registration payload validation.
//
// This is PII the chapter collects only so the board can confirm a real person
// behind a handle before granting a vote. Validation is therefore about shape
// and abuse resistance (bounded size, no invisible characters, no unknown
// fields sneaking into the document) — never about "correctness" of a person's
// name. Patterns stay deliberately permissive where over-strictness would
// exclude real members, and strict where a bad value would be stored, printed
// on a mailing label, or shown to a reviewing admin.

import { failedPrecondition, invalidArgument } from '../errors.js'
import { MINIMUM_MEMBER_AGE, type Address } from '../model.js'
import { validateHandle } from './handle.js'
import { asRecord, assertKnownFields, asString } from './validate.js'

export interface RegistrationInput {
  handle: string
  legalName: string
  birthdate: string
  address: Address
  phone: string
}

const REGISTRATION_FIELDS = ['handle', 'legalName', 'birthdate', 'address', 'phone'] as const
const ADDRESS_FIELDS = ['street', 'city', 'state', 'zip'] as const

// Letters (any script), marks, then the punctuation that shows up in real
// names. Must start with a letter so a name cannot be styled as punctuation.
// (’ is the typographic apostrophe iOS/macOS keyboards produce.)
const NAME_PATTERN = /^\p{L}[\p{L}\p{M}\p{Nd} '’.,-]*$/u
const STREET_PATTERN = /^[\p{L}\p{M}\p{Nd}][\p{L}\p{M}\p{Nd} '’.,#/-]*$/u
const CITY_PATTERN = /^\p{L}[\p{L}\p{M} '’.-]*$/u
// USPS two-letter code or a spelled-out state/territory name.
const STATE_PATTERN = /^(?:[A-Za-z]{2}|\p{L}[\p{L} .-]{2,39})$/u
// US ZIP or ZIP+4 — the chapter is a US 501(c) and mails to US addresses only.
const ZIP_PATTERN = /^\d{5}(?:-\d{4})?$/
const PHONE_PATTERN = /^\+?[\d ().-]{6,23}$/
// Calendar date only. Anything else — an instant, a locale format, a two-digit
// year — is rejected rather than coerced.
const BIRTHDATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
// Below this, the value is a typo or a probe, not a person.
const EARLIEST_BIRTH_YEAR = 1900

/**
 * Returned verbatim to the applicant, so it is written in the design system's
 * voice: state the rule, name the reason, say what is still open to them.
 */
export const UNDER_AGE_MESSAGE =
  `Membership starts at ${MINIMUM_MEMBER_AGE}. ` +
  'A federal privacy law stops us from keeping member records for anyone younger. ' +
  `You’re still welcome at every meetup — sign up when you turn ${MINIMUM_MEMBER_AGE}.`

export function validateRegistration(data: unknown, now: number = Date.now()): RegistrationInput {
  const record = asRecord(data, 'request')
  assertKnownFields(record, REGISTRATION_FIELDS, 'request')

  const handle = validateHandle(record.handle)
  const legalName = asString(record.legalName, 'legalName', {
    min: 2,
    max: 100,
    pattern: NAME_PATTERN,
    requirement: 'legalName must be a person’s name (letters, spaces, . ’ -).',
  })
  const birthdate = validateBirthdate(record.birthdate, now)
  const phone = validatePhone(record.phone)
  const address = validateAddress(record.address)

  // Eligibility is the last check, so a well-formed application from someone
  // too young fails with failedPrecondition and never with invalidArgument:
  // the request is fine, the applicant is not eligible. The caller (and the UI)
  // can therefore treat that one code as "show the age message", not "fix your
  // input". Nothing has been written or logged at this point — see
  // logic/profiles.ts, where every write happens after this function returns.
  assertOldEnough(birthdate, now)

  return { handle, legalName, birthdate, address, phone }
}

interface CalendarDate {
  year: number
  month: number
  day: number
}

/**
 * Format + real-calendar-date + range check. The components are parsed and
 * validated by hand because `new Date('2026-02-30')` and `Date.UTC(2026, 12, 1)`
 * silently roll over into the next month, which would turn a typo into a
 * plausible birthdate and, worse, could roll a rejected age into an accepted one.
 */
function validateBirthdate(value: unknown, now: number): string {
  const birthdate = asString(value, 'birthdate', {
    min: 10,
    max: 10,
    pattern: BIRTHDATE_PATTERN,
    requirement: 'birthdate must be a calendar date in YYYY-MM-DD format.',
  })

  const date = parseDate(birthdate)
  if (!isRealDate(date)) {
    throw invalidArgument('birthdate must be a real calendar date.')
  }
  if (date.year < EARLIEST_BIRTH_YEAR) {
    throw invalidArgument(`birthdate must be on or after ${EARLIEST_BIRTH_YEAR}-01-01.`)
  }
  if (compareDates(date, utcToday(now)) > 0) {
    throw invalidArgument('birthdate cannot be in the future.')
  }
  return birthdate
}

function assertOldEnough(birthdate: string, now: number): void {
  if (ageInYears(parseDate(birthdate), utcToday(now)) < MINIMUM_MEMBER_AGE) {
    // The message deliberately carries no echo of the submitted birthdate: it
    // is returned to the client and must not restate the value we refused to
    // keep.
    throw failedPrecondition(UNDER_AGE_MESSAGE)
  }
}

/**
 * Whole years between two calendar dates.
 *
 * Both sides are UTC calendar dates, never local ones, so the answer does not
 * depend on where the function instance happens to run. Two consequences are
 * deliberate, and both round toward "under 13", which is the safe direction
 * under COPPA — refusing a member for a few hours costs a retry, keeping a
 * record for a 12-year-old is the thing the law forbids:
 *   * A birthday is reached only once the UTC day has caught up, so someone
 *     east of UTC is briefly still 12 here after turning 13 at home.
 *   * A Feb-29 birthday has no anniversary in a common year, and the
 *     month/day comparison below places it on Mar 1 rather than Feb 28 — the
 *     later of the two, so the birthday is delayed rather than brought forward.
 */
function ageInYears(birth: CalendarDate, today: CalendarDate): number {
  const hadBirthday =
    today.month > birth.month || (today.month === birth.month && today.day >= birth.day)
  return today.year - birth.year - (hadBirthday ? 0 : 1)
}

function utcToday(now: number): CalendarDate {
  const date = new Date(now)
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  }
}

/** Splits a string already matched against BIRTHDATE_PATTERN. */
function parseDate(birthdate: string): CalendarDate {
  return {
    year: Number(birthdate.slice(0, 4)),
    month: Number(birthdate.slice(5, 7)),
    day: Number(birthdate.slice(8, 10)),
  }
}

function compareDates(left: CalendarDate, right: CalendarDate): number {
  return left.year - right.year || left.month - right.month || left.day - right.day
}

function isRealDate({ year, month, day }: CalendarDate): boolean {
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28
  }
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function validateAddress(value: unknown): Address {
  const record = asRecord(value, 'address')
  assertKnownFields(record, ADDRESS_FIELDS, 'address')
  return {
    street: asString(record.street, 'address.street', {
      min: 3,
      max: 120,
      pattern: STREET_PATTERN,
      requirement: 'address.street is not a valid street address.',
    }),
    city: asString(record.city, 'address.city', {
      min: 2,
      max: 80,
      pattern: CITY_PATTERN,
      requirement: 'address.city is not a valid city name.',
    }),
    state: normalizeState(
      asString(record.state, 'address.state', {
        min: 2,
        max: 40,
        pattern: STATE_PATTERN,
        requirement: 'address.state must be a state code (e.g. OH) or state name.',
      }),
    ),
    zip: asString(record.zip, 'address.zip', {
      min: 5,
      max: 10,
      pattern: ZIP_PATTERN,
      requirement: 'address.zip must be a US ZIP code (12345 or 12345-6789).',
    }),
  }
}

function normalizeState(state: string): string {
  return state.length === 2 ? state.toUpperCase() : state
}

function validatePhone(value: unknown): string {
  const phone = asString(value, 'phone', {
    min: 7,
    max: 24,
    pattern: PHONE_PATTERN,
    requirement: 'phone must be a phone number (digits, spaces, + ( ) . -).',
  })
  // Length alone would accept "((((((((" — require a plausible digit count
  // (NANP is 10, E.164 caps at 15).
  const digits = phone.replace(/\D/g, '').length
  if (digits < 7 || digits > 15) {
    throw invalidArgument('phone must contain between 7 and 15 digits.')
  }
  return phone
}
