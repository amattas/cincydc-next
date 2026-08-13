import { describe, expect, test } from 'vitest'
// @ts-expect-error — plain ESM script, no type declarations by design.
import { parseArgs } from '../../scripts/grant-admin.mjs'

type Parsed = {
  uid: string | null
  email: string | null
  confirmed: boolean
  revoke: boolean
  allowMissingProfile: boolean
}

function parse(argv: string[]): Parsed | string {
  try {
    return parseArgs(argv) as Parsed
  } catch (error) {
    return (error as Error).message
  }
}

// The script is the only path that can mint an admin claim, so its guards are
// a security control: an unrecognised or ambiguous invocation must never be
// interpreted charitably.
describe('grant-admin argument parsing', () => {
  test.each<[label: string, argv: string[], expected: string]>([
    ['requires a target', ['--yes'], 'one of --uid or --email is required'],
    [
      'refuses an ambiguous target',
      ['--uid', 'u1', '--email', 'a@b.co', '--yes'],
      'pass either --uid or --email, not both',
    ],
    [
      'refuses unknown arguments instead of ignoring them',
      ['--uid', 'u1', '--force', '--yes'],
      'unknown argument: --force',
    ],
    ['refuses an option with a missing value', ['--uid', '--yes'], '--uid requires a value'],
    [
      'rejects a uid containing a path separator',
      ['--uid', 'a/b', '--yes'],
      '--uid is not a valid Firebase uid',
    ],
    [
      'rejects a malformed email',
      ['--email', 'not-an-email', '--yes'],
      '--email is not a valid address',
    ],
  ])('%s', (_label, argv, expected) => {
    expect(parse(argv)).toBe(expected)
  })

  test('does not treat a bare invocation as confirmed', () => {
    expect(parse(['--uid', 'u1'])).toMatchObject({ uid: 'u1', confirmed: false })
  })

  test('parses a complete confirmed invocation', () => {
    expect(parse(['--email', 'board@example.org', '--revoke', '--yes'])).toEqual({
      uid: null,
      email: 'board@example.org',
      confirmed: true,
      revoke: true,
      allowMissingProfile: false,
    })
  })
})
