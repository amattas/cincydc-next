// Append-only trail of privileged actions.
//
// Approving/revoking members and closing elections are the actions that decide
// who may vote and what the result was. Without a record, a compromised or
// mistaken admin account leaves nothing to reconstruct. The collection has no
// `allow` rule at all, so the catch-all deny in firestore.rules makes it
// invisible to every client; only the Admin SDK writes it.

import type { Firestore } from 'firebase-admin/firestore'
import { AUDIT_LOG } from '../collections.js'
import type { AuditEntry } from '../model.js'

export async function recordAudit(db: Firestore, entry: AuditEntry): Promise<void> {
  await db.collection(AUDIT_LOG).doc().create(entry)
}
