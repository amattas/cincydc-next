// Vote casting.
//
// One model, one path: a vote is elections/{id}/votes/{uid}. Keying the
// document by the voter's uid IS the one-vote rule — there is no separate
// marker to keep in step, and a duplicate cannot exist even if this check is
// somehow skipped, because tx.create fails on an existing document.
//
// Everything that decides whether the vote counts — election existence, status,
// window, and whether this member has already voted — is read and written
// inside a single transaction, so two concurrent calls from the same account
// cannot both pass the "has not voted" check, and a vote cannot land while
// closeElection is tallying (the two transactions contend on the same election
// document).
//
// Votes are attributable in the database by design; no client path exposes
// them. firestore.rules lets a member read back only their own vote, denies
// every list, and denies every client write. The published tally on the
// election document is the only vote information the app ever surfaces.

import type { Firestore } from 'firebase-admin/firestore'
import { ELECTIONS, VOTES } from '../collections.js'
import { alreadyExists, notFound } from '../errors.js'
import { assertOpenForVoting, parseElection } from '../lib/election.js'
import { validateChoices } from '../lib/choices.js'
import { asDocumentId, asRecord, assertKnownFields } from '../lib/validate.js'
import type { Vote } from '../model.js'

export interface CastVoteResult {
  electionId: string
}

export async function castVote(
  db: Firestore,
  voterUid: string,
  data: unknown,
  now: number = Date.now(),
): Promise<CastVoteResult> {
  const payload = asRecord(data, 'request')
  assertKnownFields(payload, ['electionId', 'choices'], 'request')
  const electionId = asDocumentId(payload.electionId, 'electionId')
  const rawChoices = payload.choices

  const electionRef = db.collection(ELECTIONS).doc(electionId)
  const voteRef = electionRef.collection(VOTES).doc(voterUid)

  await db.runTransaction(async (tx) => {
    const [electionSnap, voteSnap] = await tx.getAll(electionRef, voteRef)
    if (!electionSnap.exists) {
      throw notFound('No such election.')
    }

    const election = parseElection(electionId, electionSnap.data())
    assertOpenForVoting(election, now)

    if (voteSnap.exists) {
      throw alreadyExists('You have already voted in this election.')
    }

    const vote: Vote = { choices: validateChoices(election.questions, rawChoices), votedAt: now }
    tx.create(voteRef, vote)
  })

  return { electionId }
}
