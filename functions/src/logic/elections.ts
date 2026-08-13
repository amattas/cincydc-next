// Closing an election and publishing results.
//
// The whole close — status check, read of every ballot, turnout count and the
// results write — happens in one transaction. That gives two properties that
// matter for an election:
//   * exactly-once: a second close (manual or scheduled) sees status 'closed'
//     and fails; results can never be recomputed over a changed ballot set.
//   * no lost vote: a castVote transaction that commits during the tally
//     contends on the same election document, so one of the two aborts and
//     retries. A vote is therefore either fully counted or rejected with
//     "voting has closed" — never accepted and dropped.

import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { BALLOTS, ELECTIONS, VOTERS, VOTES } from '../collections.js'
import { failedPrecondition, notFound } from '../errors.js'
import { parseElection } from '../lib/election.js'
import { tally, type Results } from '../lib/tally.js'
import type { AuditAction } from '../model.js'
import { recordAudit } from './audit.js'

/**
 * Refuse to tally more documents than a single transaction can carry. A DEF CON
 * chapter election is orders of magnitude below this; exceeding it means
 * something is wrong (or the chapter has outgrown an in-transaction tally) and
 * must fail loudly rather than commit a partial count.
 */
const MAX_TALLY_DOCUMENTS = 10_000

export interface CloseElectionResult {
  electionId: string
  turnout: number
  results: Results
  /** Ballot entries that did not match the election schema; expected to be 0. */
  anomalies: number
}

export interface CloseOptions {
  /** uid of the admin who triggered the close; null for the scheduler. */
  actorUid: string | null
  action: AuditAction
  /** Scheduler-only: refuse to close an election that is still inside its window. */
  requireWindowElapsed?: boolean
}

export async function closeElection(
  db: Firestore,
  electionId: string,
  options: CloseOptions,
  now: number = Date.now(),
): Promise<CloseElectionResult> {
  const electionRef = db.collection(ELECTIONS).doc(electionId)

  const outcome = await db.runTransaction(async (tx: Transaction) => {
    const electionSnap = await tx.get(electionRef)
    if (!electionSnap.exists) {
      throw notFound('No such election.')
    }

    const election = parseElection(electionId, electionSnap.data())
    if (election.status === 'closed') {
      throw failedPrecondition('This election is already closed.')
    }
    if (election.status !== 'open') {
      throw failedPrecondition('Only an open election can be closed.')
    }
    if (options.requireWindowElapsed && now < election.closesAt) {
      throw failedPrecondition('This election has not reached its closing time.')
    }

    // All reads first: Firestore transactions forbid a read after a write.
    const ballotCollection =
      election.ballotType === 'secret'
        ? electionRef.collection(BALLOTS)
        : electionRef.collection(VOTES)
    // Sequential, not Promise.all: the transaction id is allocated lazily by
    // the first read, so concurrent reads on a fresh transaction can race.
    const ballotSnap = await tx.get(ballotCollection)
    const voterSnap = await tx.get(electionRef.collection(VOTERS))

    if (ballotSnap.size > MAX_TALLY_DOCUMENTS || voterSnap.size > MAX_TALLY_DOCUMENTS) {
      throw failedPrecondition(
        'This election has too many ballots to tally in a single transaction; tally it offline.',
      )
    }

    const { results, anomalies } = tally(
      election.questions,
      ballotSnap.docs.map((doc) => doc.get('choices')),
    )

    tx.update(electionRef, {
      status: 'closed',
      results,
      turnout: voterSnap.size,
      closedAt: now,
    })

    return { turnout: voterSnap.size, results, anomalies }
  })

  // The close is already committed; a failed audit write must not surface as
  // an error for an action that succeeded. Log it for operator follow-up.
  try {
    await recordAudit(db, {
      action: options.action,
      actorUid: options.actorUid,
      electionId,
      at: now,
    })
  } catch (error) {
    console.error('closeElection: audit write failed after successful close', {
      electionId,
      error,
    })
  }

  return { electionId, ...outcome }
}

export interface AutoCloseSummary {
  closed: string[]
  failed: { electionId: string; message: string }[]
}

/**
 * Closes every open election whose closing time has passed. Each election is
 * closed in its own transaction so one bad election cannot block the rest; the
 * caller reports failures rather than swallowing them.
 *
 * Needs the composite index on (status ASC, closesAt ASC) declared in
 * firestore.indexes.json.
 */
export async function closeDueElections(
  db: Firestore,
  now: number = Date.now(),
  limit = 50,
): Promise<AutoCloseSummary> {
  const due = await db
    .collection(ELECTIONS)
    .where('status', '==', 'open')
    .where('closesAt', '<=', now)
    .limit(limit)
    .get()

  const summary: AutoCloseSummary = { closed: [], failed: [] }
  for (const doc of due.docs) {
    try {
      await closeElection(
        db,
        doc.id,
        { actorUid: null, action: 'election.autoClose', requireWindowElapsed: true },
        now,
      )
      summary.closed.push(doc.id)
    } catch (error) {
      summary.failed.push({
        electionId: doc.id,
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return summary
}
