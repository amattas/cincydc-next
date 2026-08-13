// Primitive input validators shared by every callable payload.
//
// Rules of engagement for anything that arrives from a client:
//   * bound the raw size BEFORE running any regex (ReDoS / memory guard),
//   * reject unknown fields rather than ignoring them (a silently dropped field
//     is a field the caller believed was saved),
//   * reject invisible/bidi/control characters — the handle and legal name are
//     rendered to other humans and to admin review screens,
//   * never trust key names: `__proto__` et al. are rejected outright.

import { invalidArgument } from '../errors.js'

/** Hard ceiling applied to every raw string before any other work. */
const RAW_STRING_LIMIT = 4096

/**
 * C0/C1 controls, zero-width characters, bidi overrides and the BOM.
 * These are never legitimate in a name, address, phone number or handle, and
 * they are the standard building blocks of display-spoofing attacks.
 * Built from escapes so the source stays greppable and diff-safe.
 */
const INVISIBLE_OR_CONTROL = new RegExp(
  '[' +
    '\\u0000-\\u001F\\u007F-\\u009F' + // C0 + C1 controls (incl. NUL, CR/LF)
    '\\u00AD' + // soft hyphen
    '\\u200B-\\u200F' + // zero-width space/joiners, LRM/RLM
    '\\u2028\\u2029' + // line / paragraph separators
    '\\u202A-\\u202E' + // bidi embedding + override
    '\\u2060-\\u2064\\u2066-\\u2069' + // word joiner, invisible ops, bidi isolates
    '\\uFEFF' + // BOM / zero-width no-break space
    ']',
)

/** Keys that must never be accepted from a client payload. */
const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

/** Firestore rejects these document IDs outright. */
const RESERVED_DOC_ID = /^__.*__$/

export interface StringRules {
  min: number
  max: number
  pattern?: RegExp
  /** Human-facing description used in the (client-visible) error message. */
  requirement?: string
}

/** Narrows an unknown value to a plain, non-array object with safe keys. */
export function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw invalidArgument(`${field} must be an object.`)
  }
  const record = value as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw invalidArgument(`${field} contains a forbidden key.`)
    }
  }
  return record
}

/** Rejects any field the handler does not explicitly understand. */
export function assertKnownFields(
  record: Record<string, unknown>,
  allowed: readonly string[],
  field: string,
): void {
  const unknownKeys = Object.keys(record).filter((key) => !allowed.includes(key))
  if (unknownKeys.length > 0) {
    // The key names came from the caller, so echoing them back leaks nothing.
    throw invalidArgument(
      `${field} has unsupported field(s): ${unknownKeys.sort().join(', ')}.`,
    )
  }
}

/**
 * Validates and canonicalises a client string: NFC-normalised, internal
 * whitespace collapsed, trimmed, then length- and pattern-checked.
 */
export function asString(value: unknown, field: string, rules: StringRules): string {
  if (typeof value !== 'string') {
    throw invalidArgument(`${field} must be a string.`)
  }
  if (value.length > RAW_STRING_LIMIT) {
    throw invalidArgument(`${field} is too long.`)
  }
  if (INVISIBLE_OR_CONTROL.test(value)) {
    throw invalidArgument(`${field} contains disallowed characters.`)
  }
  const normalized = value.normalize('NFC').replace(/\s+/g, ' ').trim()
  if (normalized.length < rules.min || normalized.length > rules.max) {
    throw invalidArgument(
      `${field} must be between ${rules.min} and ${rules.max} characters.`,
    )
  }
  if (rules.pattern && !rules.pattern.test(normalized)) {
    throw invalidArgument(rules.requirement ?? `${field} is not in a valid format.`)
  }
  return normalized
}

/**
 * Validates a client-supplied Firestore document ID (election IDs, target
 * UIDs). Blocks path traversal into sibling collections via `a/b` segments and
 * the reserved `__name__` style IDs.
 */
export function asDocumentId(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw invalidArgument(`${field} must be a string.`)
  }
  const id = value.trim()
  if (id.length === 0 || id.length > 128) {
    throw invalidArgument(`${field} must be between 1 and 128 characters.`)
  }
  if (
    id.includes('/') ||
    id === '.' ||
    id === '..' ||
    RESERVED_DOC_ID.test(id) ||
    INVISIBLE_OR_CONTROL.test(id)
  ) {
    throw invalidArgument(`${field} is not a valid identifier.`)
  }
  return id
}

/** Reads a single required `uid` field out of a callable payload. */
export function readUidPayload(data: unknown, field = 'uid'): string {
  const record = asRecord(data, 'request')
  assertKnownFields(record, [field], 'request')
  return asDocumentId(record[field], field)
}

export const INTERNAL_LIMITS = { RAW_STRING_LIMIT } as const
