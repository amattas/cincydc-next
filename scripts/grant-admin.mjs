#!/usr/bin/env node
/**
 * grant-admin.mjs — promote a CincyDC account to the board, or step one down.
 *
 * Board membership is the one privilege the app itself can never grant: the
 * callable functions refuse to create or remove an `admin` claim (see
 * functions/src/logic/members.ts). It happens here, out of band, so that a
 * single compromised admin session cannot mint co-conspirators or lock the rest
 * of the board out. Running this requires Google service-account credentials,
 * which live outside the app.
 *
 * USAGE
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
 *   GOOGLE_CLOUD_PROJECT=cincy-dc \
 *     node scripts/grant-admin.mjs --email person@example.org --yes
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=... node scripts/grant-admin.mjs --uid <uid> --yes
 *
 * OPTIONS
 *   --uid <uid>               Target account by Firebase Auth uid.
 *   --email <address>         Target account by verified email address.
 *   --revoke                  Step the account down from admin to member
 *                             (role=member, profile status left approved).
 *   --allow-missing-profile   Grant admin to an account that has not registered
 *                             a profile yet. Needed only to bootstrap the very
 *                             first board account; otherwise the script insists
 *                             the person has registered.
 *   --yes                     Required. Without it the script only prints the
 *                             action it would take and exits non-zero.
 *
 * NOTES
 *   * Custom claims are only picked up when a new ID token is minted, so the
 *     script revokes the account's refresh tokens; the person must sign in
 *     again for the change to take effect (within an hour at the latest).
 *   * Never point this at a production project from a laptop that also holds
 *     the service-account key in shell history. Use a keyfile path, not an
 *     inline credential.
 *
 * Uses firebase-admin from the functions workspace; installs nothing.
 */

import { createRequire } from 'node:module'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const USAGE = `Usage: node scripts/grant-admin.mjs (--uid <uid> | --email <address>) [--revoke] [--allow-missing-profile] --yes`

const FLAGS = new Set(['--yes', '--revoke', '--allow-missing-profile'])
const OPTIONS = new Set(['--uid', '--email'])

function fail(message, code = 2) {
  console.error(`error: ${message}`)
  console.error(USAGE)
  process.exit(code)
}

export function parseArgs(argv) {
  const parsed = {
    uid: null,
    email: null,
    confirmed: false,
    revoke: false,
    allowMissingProfile: false,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (FLAGS.has(arg)) {
      if (arg === '--yes') parsed.confirmed = true
      if (arg === '--revoke') parsed.revoke = true
      if (arg === '--allow-missing-profile') parsed.allowMissingProfile = true
      continue
    }
    if (OPTIONS.has(arg)) {
      const value = argv[i + 1]
      if (!value || value.startsWith('--')) {
        throw new Error(`${arg} requires a value`)
      }
      if (arg === '--uid') parsed.uid = value
      if (arg === '--email') parsed.email = value
      i += 1
      continue
    }
    throw new Error(`unknown argument: ${arg}`)
  }

  if (parsed.uid && parsed.email) {
    throw new Error('pass either --uid or --email, not both')
  }
  if (!parsed.uid && !parsed.email) {
    throw new Error('one of --uid or --email is required')
  }
  if (parsed.uid && (parsed.uid.length > 128 || parsed.uid.includes('/'))) {
    throw new Error('--uid is not a valid Firebase uid')
  }
  if (parsed.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.email)) {
    throw new Error('--email is not a valid address')
  }
  return parsed
}

async function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    fail(error.message)
    return
  }

  const action = args.revoke ? 'STEP DOWN from admin to member' : 'GRANT admin'
  const target = args.uid ? `uid ${args.uid}` : `email ${args.email}`

  if (!args.confirmed) {
    console.error(`refusing to act without --yes.`)
    console.error(`would ${action} for ${target}.`)
    process.exit(3)
  }

  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    fail(
      'GOOGLE_APPLICATION_CREDENTIALS is not set; point it at a service-account key for the target project',
      4,
    )
  }

  // firebase-admin lives in the functions workspace, not the web app's.
  const requireFromFunctions = createRequire(new URL('../functions/package.json', import.meta.url))
  const admin = requireFromFunctions('firebase-admin')

  admin.initializeApp({ credential: admin.credential.applicationDefault() })
  const auth = admin.auth()
  const db = admin.firestore()

  const user = args.uid ? await auth.getUser(args.uid) : await auth.getUserByEmail(args.email)
  const uid = user.uid

  const claims = { ...(user.customClaims ?? {}) }
  const currentRole = claims.role ?? '(none)'

  const profileRef = db.collection('profiles').doc(uid)
  const profileSnap = await profileRef.get()
  if (!profileSnap.exists && !args.allowMissingProfile) {
    fail(
      `${uid} has no profiles/${uid} document. They should register first, or pass --allow-missing-profile to bootstrap the first board account.`,
      5,
    )
  }

  if (args.revoke) {
    if (claims.role !== 'admin') {
      fail(`${uid} is not an admin (current role: ${currentRole}); nothing to step down.`, 6)
    }
    await auth.setCustomUserClaims(uid, { ...claims, role: 'member' })
  } else {
    if (claims.role === 'admin') {
      console.log(`${uid} is already an admin; re-applying to be safe.`)
    }
    await auth.setCustomUserClaims(uid, { ...claims, role: 'admin' })
    if (profileSnap.exists) {
      await profileRef.update({ status: 'approved' })
    }
  }

  // Force a fresh ID token so the claim change takes effect on next sign-in.
  await auth.revokeRefreshTokens(uid)

  await db
    .collection('auditLog')
    .doc()
    .create({
      action: args.revoke ? 'admin.stepDown' : 'admin.grant',
      actorUid: null, // CLI, authenticated by service-account credentials
      targetUid: uid,
      at: Date.now(),
    })

  console.log(
    `${args.revoke ? 'stepped down' : 'granted admin'}: ${uid} (${user.email ?? 'no email'}), previous role ${currentRole}.`,
  )
  console.log('They must sign out and back in for the new claim to apply.')
}

// Only run when executed directly, so the arg parser can be unit tested.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`error: ${error?.message ?? error}`)
    process.exit(1)
  })
}
