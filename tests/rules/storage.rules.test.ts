// @vitest-environment node
//
// Access matrix for storage.rules (board minutes PDFs), exercised against the
// Storage emulator. Skipped unless FIREBASE_STORAGE_EMULATOR_HOST is set:
//   npx firebase emulators:exec --only storage "npx vitest run tests/rules"

import type { FirebaseStorage } from 'firebase/storage'
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest'

const EMULATOR = process.env.FIREBASE_STORAGE_EMULATOR_HOST

const ADMIN = 'admin-uid'
const MEMBER = 'member-uid'
const PENDING = 'pending-uid'
const SEEDED = 'minutes/2026-01.pdf'

// "%PDF-" header so the emulator sees a plausible object, not that it matters
// to the rules — content type and path are what the rules check.
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])

type Actor = 'public' | 'pending' | 'member' | 'admin'

interface AccessCase {
  name: string
  actor: Actor
  allowed: boolean
  run: (storage: FirebaseStorage) => Promise<unknown>
}

let env: RulesTestEnvironment
let s: typeof import('firebase/storage')
let rut: typeof import('@firebase/rules-unit-testing')

function storageFor(actor: Actor): FirebaseStorage {
  switch (actor) {
    case 'public':
      return env.unauthenticatedContext().storage() as unknown as FirebaseStorage
    case 'pending':
      return env
        .authenticatedContext(PENDING, { email_verified: true })
        .storage() as unknown as FirebaseStorage
    case 'member':
      return env
        .authenticatedContext(MEMBER, { email_verified: true, role: 'member' })
        .storage() as unknown as FirebaseStorage
    case 'admin':
      return env
        .authenticatedContext(ADMIN, { email_verified: true, role: 'admin' })
        .storage() as unknown as FirebaseStorage
  }
}

const cases: AccessCase[] = [
  {
    name: 'member downloads board minutes',
    actor: 'member',
    allowed: true,
    run: (storage) => s.getMetadata(s.ref(storage, SEEDED)),
  },
  {
    name: 'unauthenticated visitor cannot download board minutes',
    actor: 'public',
    allowed: false,
    run: (storage) => s.getMetadata(s.ref(storage, SEEDED)),
  },
  {
    name: 'pending user cannot download board minutes',
    actor: 'pending',
    allowed: false,
    run: (storage) => s.getMetadata(s.ref(storage, SEEDED)),
  },
  {
    name: 'admin uploads a minutes PDF',
    actor: 'admin',
    allowed: true,
    run: (storage) =>
      s.uploadBytes(s.ref(storage, 'minutes/2026-02.pdf'), PDF_BYTES, {
        contentType: 'application/pdf',
      }),
  },
  {
    name: 'admin cannot upload a non-PDF content type',
    actor: 'admin',
    allowed: false,
    run: (storage) =>
      s.uploadBytes(s.ref(storage, 'minutes/2026-03.pdf'), PDF_BYTES, {
        contentType: 'text/html',
      }),
  },
  {
    name: 'admin cannot upload under a non-PDF file name',
    actor: 'admin',
    allowed: false,
    run: (storage) =>
      s.uploadBytes(s.ref(storage, 'minutes/payload.html'), PDF_BYTES, {
        contentType: 'application/pdf',
      }),
  },
  {
    name: 'member cannot upload board minutes',
    actor: 'member',
    allowed: false,
    run: (storage) =>
      s.uploadBytes(s.ref(storage, 'minutes/forged.pdf'), PDF_BYTES, {
        contentType: 'application/pdf',
      }),
  },
  {
    name: 'member cannot overwrite existing board minutes',
    actor: 'member',
    allowed: false,
    run: (storage) =>
      s.uploadBytes(s.ref(storage, SEEDED), PDF_BYTES, {
        contentType: 'application/pdf',
      }),
  },
  {
    // Regression guard: folding delete into `write` alongside a
    // request.resource.size check makes every delete fail, because
    // request.resource is null on a delete.
    name: 'admin deletes board minutes',
    actor: 'admin',
    allowed: true,
    run: (storage) => s.deleteObject(s.ref(storage, SEEDED)),
  },
  {
    name: 'member cannot delete board minutes',
    actor: 'member',
    allowed: false,
    run: (storage) => s.deleteObject(s.ref(storage, SEEDED)),
  },
  {
    name: 'admin cannot write outside the minutes prefix',
    actor: 'admin',
    allowed: false,
    run: (storage) =>
      s.uploadBytes(s.ref(storage, 'exports/members.pdf'), PDF_BYTES, {
        contentType: 'application/pdf',
      }),
  },
]

describe.skipIf(!EMULATOR)('storage.rules access matrix', () => {
  beforeAll(async () => {
    rut = await import('@firebase/rules-unit-testing')
    s = await import('firebase/storage')
    const [host, port] = (EMULATOR as string).split(':')
    env = await rut.initializeTestEnvironment({
      projectId: 'cincy-dc-rules-test',
      storage: {
        host,
        port: Number(port),
        rules: readFileSync(
          fileURLToPath(new URL('../../storage.rules', import.meta.url)),
          'utf8',
        ),
      },
    })
  })

  afterAll(async () => {
    await env?.cleanup()
  })

  beforeEach(async () => {
    await env.clearStorage()
    await env.withSecurityRulesDisabled(async (context) => {
      const storage = context.storage() as unknown as FirebaseStorage
      await s.uploadBytes(s.ref(storage, SEEDED), PDF_BYTES, {
        contentType: 'application/pdf',
      })
    })
  })

  test.each(cases)('$name', async ({ actor, allowed, run }) => {
    const storage = storageFor(actor)
    await (allowed ? rut.assertSucceeds(run(storage)) : rut.assertFails(run(storage)))
  })
})
