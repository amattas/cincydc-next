// Registration payload validation.
//
// This is PII the chapter collects only so the board can confirm a real person
// behind a handle before granting a vote. Validation is therefore about shape
// and abuse resistance (bounded size, no invisible characters, no unknown
// fields sneaking into the document) — never about "correctness" of a person's
// name. Patterns stay deliberately permissive where over-strictness would
// exclude real members, and strict where a bad value would be stored, printed
// on a mailing label, or shown to a reviewing admin.

import { invalidArgument } from '../errors.js'
import type { Address } from '../model.js'
import { validateHandle } from './handle.js'
import { asRecord, assertKnownFields, asString } from './validate.js'

export interface RegistrationInput {
  handle: string
  legalName: string
  address: Address
  phone: string
}

const REGISTRATION_FIELDS = ['handle', 'legalName', 'address', 'phone'] as const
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

export function validateRegistration(data: unknown): RegistrationInput {
  const record = asRecord(data, 'request')
  assertKnownFields(record, REGISTRATION_FIELDS, 'request')

  const handle = validateHandle(record.handle)
  const legalName = asString(record.legalName, 'legalName', {
    min: 2,
    max: 100,
    pattern: NAME_PATTERN,
    requirement: 'legalName must be a person’s name (letters, spaces, . ’ -).',
  })
  const phone = validatePhone(record.phone)
  const address = validateAddress(record.address)

  return { handle, legalName, address, phone }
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
