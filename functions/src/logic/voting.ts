// Vote casting.
//
// Everything that decides whether the vote counts — election existence, status,
// window, and one-vote-per-member — is read and written inside a single
// transaction, so two concurrent calls from the same account cannot both pass
// the "has not voted" check, and a vote cannot land while closeElection is
// tallying (the two transactions contend on the same election document).
//
// SECRET BALLOT MODEL
// -------------------
// For ballotType 'secret' the ballot is written to elections/{id}/ballots with
// a random auto-ID and a single field: `choices`. No uid, no timestamp, no
// counter, and the option order is rebuilt from the election definition
// (see lib/choices.ts) so the ballot carries no caller-chosen structure.
//
// RESIDUAL RISK (accepted, not solved): Firestore stamps every document with
// server createTime metadata that no application code can suppress. Anyone with
// Admin SDK / console access can therefore order ballots by creation time and
// order voter markers by creation time, and correlate the two sequences —
// which de-anonymises secret ballots for that observer. Mitigations applied
// here: the voter marker's `votedAt` for secret elections is coarsened to the
// hour so the ballot cannot be matched by an application-level timestamp, and
// ballot IDs are random rather than time-ordered. Fully removing the risk needs
// something this stack cannot express (delayed/batched ballot writes into a
// separate project, or client-side encrypted ballots opened only at close).
// The chapter should treat "secret" as secret from other members and from the
// app, not from a determined holder of production database credentials.

import type { Firestore } from 'firebase-admin/firestore'
import { BALLOTS, ELECTIONS, VOTERS, VOTES } from '../collections.js'
import { alreadyExists, notFound } from '../errors.js'
import { assertOpenForVoting, parseElection } from '../lib/election.js'
import { validateChoices } from '../lib/choices.js'
import { asDocumentId, asRecord, assertKnownFields } from '../lib/validate.js'
import type { RecordedVote, SecretBallot, VoterMarker } from '../model.js'

/** Coarsening applied to the turnout marker of a secret election. */
const SECRET_VOTE_TIME_BUCKET_MS = 60 * 60 * 1000

export interface CastVoteResult {
  electionId: string
  ballotType: 'secret' | 'recorded'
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
  const voterRef = electionRef.collection(VOTERS).doc(voterUid)

  const ballotType = await db.runTransaction(async (tx) => {
    const [electionSnap, voterSnap] = await tx.getAll(electionRef, voterRef)
    if (!electionSnap.exists) {
      throw notFound('No such election.')
    }

    const election = parseElection(electionId, electionSnap.data())
    assertOpenForVoting(election, now)

    if (voterSnap.exists) {
      throw alreadyExists('You have already voted in this election.')
    }

    const choices = validateChoices(election.questions, rawChoices)

    const marker: VoterMarker = {
      votedAt:
        election.ballotType === 'secret'
          ? Math.floor(now / SECRET_VOTE_TIME_BUCKET_MS) * SECRET_VOTE_TIME_BUCKET_MS
          : now,
    }
    tx.create(voterRef, marker)

    if (election.ballotType === 'secret') {
      const ballot: SecretBallot = { choices }
      tx.create(electionRef.collection(BALLOTS).doc(), ballot)
    } else {
      const vote: RecordedVote = { choices, votedAt: now }
      tx.create(electionRef.collection(VOTES).doc(voterUid), vote)
    }

    return election.ballotType
  })

  return { electionId, ballotType }
}
