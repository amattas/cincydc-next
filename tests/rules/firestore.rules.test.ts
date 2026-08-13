// @vitest-environment node
//
// Access matrix for firestore.rules, exercised against the Firestore emulator.
//
// Skipped unless FIRESTORE_EMULATOR_HOST is set, so `npm test` stays green
// without the emulator; run it for real with:
//   npx firebase emulators:exec --only firestore "npx vitest run tests/rules"
// (see the suggested npm scripts in the delivery notes).
//
// @firebase/rules-unit-testing is imported dynamically inside beforeAll: a
// top-level import would pull in gRPC at collection time even when skipped.

import type { Firestore } from 'firebase/firestore'
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest'

const EMULATOR = process.env.FIRESTORE_EMULATOR_HOST

const ADMIN = 'admin-uid'
const MEMBER = 'member-uid'
const OTHER = 'other-member-uid'
const PENDING = 'pending-uid'

type Actor = 'public' | 'pending' | 'member' | 'admin'

interface AccessCase {
  name: string
  actor: Actor
  /** Signs in as this uid instead of the actor's default one. */
  uid?: string
  allowed: boolean
  run: (db: Firestore) => Promise<unknown>
}

let env: RulesTestEnvironment
let f: typeof import('firebase/firestore')
let rut: typeof import('@firebase/rules-unit-testing')

function dbFor(actor: Actor, uid?: string): Firestore {
  switch (actor) {
    case 'public':
      return env.unauthenticatedContext().firestore() as unknown as Firestore
    case 'pending':
      // Signed in, email verified, no role claim yet — a registered but
      // unapproved person.
      return env
        .authenticatedContext(uid ?? PENDING, { email_verified: true })
        .firestore() as unknown as Firestore
    case 'member':
      return env
        .authenticatedContext(uid ?? MEMBER, { email_verified: true, role: 'member' })
        .firestore() as unknown as Firestore
    case 'admin':
      return env
        .authenticatedContext(uid ?? ADMIN, { email_verified: true, role: 'admin' })
        .firestore() as unknown as Firestore
  }
}

const QUESTIONS = [
  {
    id: 'president',
    text: 'President',
    maxSelections: 1,
    options: [
      { id: 'alice', label: 'Alice' },
      { id: 'bob', label: 'Bob' },
    ],
  },
]

function profile(handle: string, status: string) {
  return {
    handle,
    legalName: 'Ada Lovelace',
    birthdate: '1990-05-04',
    address: { street: '221B Baker St', city: 'Cincinnati', state: 'OH', zip: '45202' },
    phone: '+1 513 555 0134',
    email: `${handle}@example.org`,
    status,
    createdAt: 1_700_000_000_000,
  }
}

// Profiles whose stored birthdate is unusable. registerProfile cannot produce
// either one, so they stand in for an Admin SDK bug or a console edit that
// damaged the record — the only ways a live document could reach this state.
// validContactDetails asserts birthdate on the FULL post-write document, so
// their owners lose the ability to edit contact details until the record is
// repaired, even though the edit never touches the field.
const DAMAGED_BIRTHDATE_PROFILES = [
  { label: 'missing', uid: 'no-birthdate-uid', handle: 'nobday', value: undefined },
  { label: 'malformed', uid: 'bad-birthdate-uid', handle: 'badbday', value: '4 May 1990' },
] as const

function profileWithBirthdate(handle: string, birthdate: string | undefined) {
  const doc: Record<string, unknown> = profile(handle, 'approved')
  if (birthdate === undefined) {
    delete doc.birthdate
  } else {
    doc.birthdate = birthdate
  }
  return doc
}

function election(status: string) {
  return {
    title: `Board (${status})`,
    description: '',
    status,
    opensAt: 1_700_000_000_000,
    closesAt: 1_800_000_000_000,
    createdBy: ADMIN,
    questions: QUESTIONS,
  }
}

async function seed(): Promise<void> {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore
    const set = (path: string, data: Record<string, unknown>) => f.setDoc(f.doc(db, path), data)

    await set(`profiles/${MEMBER}`, profile('phr34k', 'approved'))
    await set(`profiles/${OTHER}`, profile('gibson', 'approved'))
    await set(`profiles/${PENDING}`, profile('newbie', 'pending'))
    for (const { uid, handle, value } of DAMAGED_BIRTHDATE_PROFILES) {
      await set(`profiles/${uid}`, profileWithBirthdate(handle, value))
    }
    await set('handles/phr34k', { uid: MEMBER, handle: 'phr34k', createdAt: 1 })

    await set('events/published-event', {
      title: 'Monthly meetup',
      kind: 'talk',
      startsAt: 1_800_000_000_000,
      venue: 'Union Hall',
      blurb: '',
      status: 'published',
    })
    await set('events/draft-event', {
      title: 'Unannounced',
      kind: 'talk',
      startsAt: 1_800_000_000_000,
      venue: 'TBD',
      blurb: '',
      status: 'draft',
    })

    await set('elections/open-election', election('open'))
    await set('elections/closed-election', {
      ...election('closed'),
      results: { president: { alice: 1, bob: 0 } },
      turnout: 1,
      closedAt: 1_800_000_000_001,
    })
    await set('elections/draft-election', election('draft'))

    await set(`elections/open-election/votes/${MEMBER}`, {
      choices: { president: ['alice'] },
      votedAt: 1_700_000_000_000,
    })
    await set(`elections/open-election/votes/${OTHER}`, {
      choices: { president: ['bob'] },
      votedAt: 1_700_000_000_000,
    })

    await set('minutes/2026-01', {
      title: 'January board meeting',
      meetingDate: 1_700_000_000_000,
      createdAt: 1_700_000_000_000,
    })
    await set('auditLog/entry-1', {
      action: 'member.approve',
      actorUid: ADMIN,
      targetUid: MEMBER,
      at: 1_700_000_000_000,
    })
  })
}

// Paths that earlier drafts of the data model used and the current rules
// deliberately do not name: a separate voter roll and a detached ballot store.
// Nothing but the catch-all deny covers them, so if a future edit reintroduces
// a broad `match /elections/{id}/{document=**}` these cases are what catches it.
const REMOVED_PATHS = [
  `elections/open-election/voters/${MEMBER}`,
  'elections/open-election/ballots/ballot-1',
]

const removedPathCases: AccessCase[] = REMOVED_PATHS.flatMap((path) =>
  (['public', 'member', 'admin'] as Actor[]).flatMap((actor) => [
    {
      name: `${actor} cannot read ${path}`,
      actor,
      allowed: false,
      run: (db: Firestore) => f.getDoc(f.doc(db, path)),
    },
    {
      name: `${actor} cannot write ${path}`,
      actor,
      allowed: false,
      run: (db: Firestore) => f.setDoc(f.doc(db, path), { choices: { president: ['alice'] } }),
    },
  ]),
)

const damagedBirthdateCases: AccessCase[] = DAMAGED_BIRTHDATE_PROFILES.map(({ label, uid }) => ({
  name: `owner of a profile with a ${label} birthdate cannot edit contact details`,
  actor: 'member',
  uid,
  allowed: false,
  run: (db: Firestore) => f.updateDoc(f.doc(db, `profiles/${uid}`), { phone: '+1 513 555 0199' }),
}))

const cases: AccessCase[] = [
  ...removedPathCases,

  // ---- profiles: PII is owner-or-board, never member-to-member -------------
  {
    name: 'owner reads their own profile',
    actor: 'member',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, `profiles/${MEMBER}`)),
  },
  {
    name: 'member cannot read another member’s profile',
    actor: 'member',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, `profiles/${OTHER}`)),
  },
  {
    name: 'pending user reads their own profile',
    actor: 'pending',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, `profiles/${PENDING}`)),
  },
  {
    name: 'unauthenticated visitor cannot read a profile',
    actor: 'public',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, `profiles/${MEMBER}`)),
  },
  {
    name: 'admin reads any profile',
    actor: 'admin',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, `profiles/${OTHER}`)),
  },
  {
    name: 'member cannot list the membership roster',
    actor: 'member',
    allowed: false,
    run: (db) => f.getDocs(f.collection(db, 'profiles')),
  },
  {
    name: 'admin lists the membership roster',
    actor: 'admin',
    allowed: true,
    run: (db) => f.getDocs(f.collection(db, 'profiles')),
  },
  {
    // Also the positive half of the birthdate shape guard: validContactDetails
    // runs over the whole post-write document, and this fixture's birthdate is
    // well formed, so the assertion has to let an ordinary edit through.
    name: 'owner updates their own contact details',
    actor: 'member',
    allowed: true,
    run: (db) => f.updateDoc(f.doc(db, `profiles/${MEMBER}`), { phone: '+1 513 555 0199' }),
  },
  ...damagedBirthdateCases,
  {
    name: 'owner cannot self-approve by writing status',
    actor: 'pending',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, `profiles/${PENDING}`), { status: 'approved' }),
  },
  {
    name: 'owner cannot change their handle outside the reservation transaction',
    actor: 'member',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, `profiles/${MEMBER}`), { handle: 'gibson' }),
  },
  {
    // birthdate is what the COPPA age gate was checked against, so it is
    // server-set and immutable — including when it rides along with an
    // otherwise-allowed contact edit.
    name: 'owner cannot slip birthdate into a contact-details update',
    actor: 'member',
    allowed: false,
    run: (db) =>
      f.updateDoc(f.doc(db, `profiles/${MEMBER}`), {
        phone: '+1 513 555 0199',
        birthdate: '2015-05-04',
      }),
  },
  {
    name: 'owner cannot delete a required PII field',
    actor: 'member',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, `profiles/${MEMBER}`), { legalName: f.deleteField() }),
  },
  {
    name: 'owner cannot write an oversized legal name',
    actor: 'member',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, `profiles/${MEMBER}`), { legalName: 'a'.repeat(101) }),
  },
  {
    name: 'admin cannot edit another member’s PII from the client',
    actor: 'admin',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, `profiles/${OTHER}`), { phone: '+1 513 555 0000' }),
  },
  {
    name: 'nobody creates a profile outside registerProfile',
    actor: 'pending',
    allowed: false,
    run: (db) => f.setDoc(f.doc(db, 'profiles/brand-new'), profile('brandnew', 'approved')),
  },
  {
    name: 'owner cannot delete their profile record',
    actor: 'member',
    allowed: false,
    run: (db) => f.deleteDoc(f.doc(db, `profiles/${MEMBER}`)),
  },

  // ---- handles: shared identity, server-written ----------------------------
  {
    name: 'member resolves a handle reservation',
    actor: 'member',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, 'handles/phr34k')),
  },
  {
    name: 'pending user cannot enumerate handles',
    actor: 'pending',
    allowed: false,
    run: (db) => f.getDocs(f.collection(db, 'handles')),
  },
  {
    name: 'unauthenticated visitor cannot read handles',
    actor: 'public',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, 'handles/phr34k')),
  },
  {
    name: 'member cannot squat a handle reservation',
    actor: 'member',
    allowed: false,
    run: (db) => f.setDoc(f.doc(db, 'handles/newhandle'), { uid: MEMBER }),
  },
  {
    name: 'member cannot hijack an existing reservation',
    actor: 'member',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, 'handles/phr34k'), { uid: MEMBER }),
  },

  // ---- events: public schedule --------------------------------------------
  {
    name: 'visitor reads a published event',
    actor: 'public',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, 'events/published-event')),
  },
  {
    name: 'visitor cannot read a draft event',
    actor: 'public',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, 'events/draft-event')),
  },
  {
    name: 'visitor lists events when the query is constrained to published',
    actor: 'public',
    allowed: true,
    run: (db) =>
      f.getDocs(f.query(f.collection(db, 'events'), f.where('status', '==', 'published'))),
  },
  {
    name: 'visitor cannot list events without the published constraint',
    actor: 'public',
    allowed: false,
    run: (db) => f.getDocs(f.collection(db, 'events')),
  },
  {
    name: 'admin lists every event including drafts',
    actor: 'admin',
    allowed: true,
    run: (db) => f.getDocs(f.collection(db, 'events')),
  },
  {
    name: 'member cannot publish an event',
    actor: 'member',
    allowed: false,
    run: (db) =>
      f.setDoc(f.doc(db, 'events/member-event'), {
        title: 'Rogue',
        kind: 'talk',
        startsAt: 1,
        venue: '',
        blurb: '',
        status: 'published',
      }),
  },
  {
    name: 'admin publishes an event',
    actor: 'admin',
    allowed: true,
    run: (db) =>
      f.setDoc(f.doc(db, 'events/admin-event'), {
        title: 'CTF night',
        kind: 'ctf',
        startsAt: 1_800_000_000_000,
        venue: 'Union Hall',
        blurb: '',
        status: 'published',
      }),
  },

  // ---- elections: authored by the board, decided server-side ---------------
  {
    name: 'member reads an open election',
    actor: 'member',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, 'elections/open-election')),
  },
  {
    name: 'member reads a closed election and its published results',
    actor: 'member',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, 'elections/closed-election')),
  },
  {
    name: 'member cannot read a draft election',
    actor: 'member',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, 'elections/draft-election')),
  },
  {
    name: 'pending user cannot read an open election',
    actor: 'pending',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, 'elections/open-election')),
  },
  {
    name: 'unauthenticated visitor cannot read an election',
    actor: 'public',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, 'elections/open-election')),
  },
  {
    name: 'member lists elections when the query is constrained to open',
    actor: 'member',
    allowed: true,
    run: (db) => f.getDocs(f.query(f.collection(db, 'elections'), f.where('status', '==', 'open'))),
  },
  {
    name: 'member cannot list elections without a status constraint',
    actor: 'member',
    allowed: false,
    run: (db) => f.getDocs(f.collection(db, 'elections')),
  },
  {
    name: 'admin creates a draft election',
    actor: 'admin',
    allowed: true,
    run: (db) => f.setDoc(f.doc(db, 'elections/new-election'), election('draft')),
  },
  {
    name: 'admin cannot create an election that is already open',
    actor: 'admin',
    allowed: false,
    run: (db) => f.setDoc(f.doc(db, 'elections/pre-opened'), election('open')),
  },
  {
    name: 'admin cannot create an election with results attached',
    actor: 'admin',
    allowed: false,
    run: (db) =>
      f.setDoc(f.doc(db, 'elections/pre-tallied'), {
        ...election('draft'),
        results: { president: { alice: 99, bob: 0 } },
      }),
  },
  {
    name: 'admin cannot attribute a new election to someone else',
    actor: 'admin',
    allowed: false,
    run: (db) =>
      f.setDoc(f.doc(db, 'elections/misattributed'), {
        ...election('draft'),
        createdBy: MEMBER,
      }),
  },
  {
    name: 'admin opens a draft election',
    actor: 'admin',
    allowed: true,
    run: (db) => f.updateDoc(f.doc(db, 'elections/draft-election'), { status: 'open' }),
  },
  {
    name: 'admin cannot close an election from the client (closeElection only)',
    actor: 'admin',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, 'elections/open-election'), { status: 'closed' }),
  },
  {
    name: 'admin cannot reopen a closed election',
    actor: 'admin',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, 'elections/closed-election'), { status: 'open' }),
  },
  {
    name: 'admin cannot hand-write results',
    actor: 'admin',
    allowed: false,
    run: (db) =>
      f.updateDoc(f.doc(db, 'elections/open-election'), {
        results: { president: { alice: 99, bob: 0 } },
      }),
  },
  {
    name: 'admin cannot inflate turnout',
    actor: 'admin',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, 'elections/closed-election'), { turnout: 500 }),
  },
  {
    name: 'admin cannot change the ballot once voting is open',
    actor: 'admin',
    allowed: false,
    run: (db) =>
      f.updateDoc(f.doc(db, 'elections/open-election'), {
        questions: [{ ...QUESTIONS[0], options: [{ id: 'mallory', label: 'Mallory' }] }],
      }),
  },
  {
    name: 'admin edits the ballot while the election is still a draft',
    actor: 'admin',
    allowed: true,
    run: (db) =>
      f.updateDoc(f.doc(db, 'elections/draft-election'), {
        questions: [{ ...QUESTIONS[0], text: 'President (2026)' }],
      }),
  },
  {
    name: 'admin deletes a draft election',
    actor: 'admin',
    allowed: true,
    run: (db) => f.deleteDoc(f.doc(db, 'elections/draft-election')),
  },
  {
    name: 'admin cannot delete an election that holds votes',
    actor: 'admin',
    allowed: false,
    run: (db) => f.deleteDoc(f.doc(db, 'elections/open-election')),
  },
  {
    name: 'member cannot create an election',
    actor: 'member',
    allowed: false,
    run: (db) => f.setDoc(f.doc(db, 'elections/member-made'), election('draft')),
  },

  // ---- votes: attributable in the database, never through the app ----------
  {
    name: 'member reads back their own vote',
    actor: 'member',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, `elections/open-election/votes/${MEMBER}`)),
  },
  {
    name: 'member cannot read another member’s vote',
    actor: 'member',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, `elections/open-election/votes/${OTHER}`)),
  },
  {
    name: 'admin cannot read another member’s vote',
    actor: 'admin',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, `elections/open-election/votes/${OTHER}`)),
  },
  {
    name: 'member cannot list the votes cast',
    actor: 'member',
    allowed: false,
    run: (db) => f.getDocs(f.collection(db, 'elections/open-election/votes')),
  },
  {
    name: 'admin cannot list the votes cast either',
    actor: 'admin',
    allowed: false,
    run: (db) => f.getDocs(f.collection(db, 'elections/open-election/votes')),
  },
  {
    name: 'member cannot rewrite their own vote',
    actor: 'member',
    allowed: false,
    run: (db) =>
      f.updateDoc(f.doc(db, `elections/open-election/votes/${MEMBER}`), {
        choices: { president: ['bob'] },
      }),
  },
  {
    name: 'member cannot cast a vote outside castVote',
    actor: 'member',
    allowed: false,
    run: (db) =>
      f.setDoc(f.doc(db, `elections/open-election/votes/${PENDING}`), {
        choices: { president: ['alice'] },
        votedAt: 1,
      }),
  },

  // ---- minutes and audit trail --------------------------------------------
  {
    name: 'member reads board minutes',
    actor: 'member',
    allowed: true,
    run: (db) => f.getDoc(f.doc(db, 'minutes/2026-01')),
  },
  {
    name: 'pending user cannot read board minutes',
    actor: 'pending',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, 'minutes/2026-01')),
  },
  {
    name: 'member cannot write board minutes',
    actor: 'member',
    allowed: false,
    run: (db) => f.updateDoc(f.doc(db, 'minutes/2026-01'), { title: 'Edited' }),
  },
  {
    name: 'admin writes board minutes',
    actor: 'admin',
    allowed: true,
    run: (db) =>
      f.setDoc(f.doc(db, 'minutes/2026-02'), {
        title: 'February board meeting',
        meetingDate: 1_800_000_000_000,
        createdAt: 1_800_000_000_000,
      }),
  },
  {
    name: 'admin cannot read the audit trail from the client',
    actor: 'admin',
    allowed: false,
    run: (db) => f.getDoc(f.doc(db, 'auditLog/entry-1')),
  },
  {
    name: 'admin cannot tamper with the audit trail',
    actor: 'admin',
    allowed: false,
    run: (db) => f.deleteDoc(f.doc(db, 'auditLog/entry-1')),
  },
]

describe.skipIf(!EMULATOR)('firestore.rules access matrix', () => {
  beforeAll(async () => {
    rut = await import('@firebase/rules-unit-testing')
    f = await import('firebase/firestore')
    const [host, port] = (EMULATOR as string).split(':')
    env = await rut.initializeTestEnvironment({
      projectId: 'cincy-dc-rules-test',
      firestore: {
        host,
        port: Number(port),
        rules: readFileSync(
          fileURLToPath(new URL('../../firestore.rules', import.meta.url)),
          'utf8',
        ),
      },
    })
  })

  afterAll(async () => {
    await env?.cleanup()
  })

  beforeEach(async () => {
    await env.clearFirestore()
    await seed()
  })

  afterEach(async () => {
    await env.clearFirestore()
  })

  test.each(cases)('$name', async ({ actor, uid, allowed, run }) => {
    const db = dbFor(actor, uid)
    await (allowed ? rut.assertSucceeds(run(db)) : rut.assertFails(run(db)))
  })

  // Sanity check on the fixture itself: if seeding silently failed, every
  // "denied" case would pass for the wrong reason.
  test('fixture is seeded', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore() as unknown as Firestore
      const snap = await f.getDoc(f.doc(db, `profiles/${MEMBER}`))
      expect(snap.exists()).toBe(true)
    })
  })
})
