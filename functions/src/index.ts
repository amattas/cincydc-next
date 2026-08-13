// CincyDC members-area Cloud Functions (2nd gen).
//
// Every privileged mutation lives here rather than in firestore.rules: writes
// that touch membership, ballots or results run with the Admin SDK, which
// bypasses rules entirely, so the rules can stay deny-by-default for clients.
//
// Each handler does exactly three things — authenticate, authorise, delegate —
// and the delegate (src/logic/*) receives a Firestore instance so it stays
// testable against the emulator without the functions runtime.
//
// NOTE: each exported const becomes a deployed function named after the export,
// which is also the name the client calls via httpsCallable(). Export each
// handler exactly once.

import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { onCall, type CallableOptions } from 'firebase-functions/https'
import * as logger from 'firebase-functions/logger'
import { setGlobalOptions } from 'firebase-functions/options'
import { onSchedule } from 'firebase-functions/scheduler'

import { requireAdmin, requireApprovedMember, requireVerifiedEmail, run } from './callable.js'
import { asDocumentId, asRecord, assertKnownFields } from './lib/validate.js'
import {
  closeDueElections,
  closeElection as closeElectionLogic,
} from './logic/elections.js'
import {
  approveMember as approveMemberLogic,
  revokeMember as revokeMemberLogic,
} from './logic/members.js'
import { registerProfile as registerProfileLogic } from './logic/profiles.js'
import { castVote as castVoteLogic } from './logic/voting.js'

initializeApp()

setGlobalOptions({
  region: 'us-central1',
  // Cost/abuse ceiling: this is a chapter of tens-to-hundreds of members, so a
  // burst beyond this is abuse, not traffic.
  maxInstances: 10,
})

const callableOptions: CallableOptions = {
  // App Check is not wired up in the client yet. Turn this on (and enable App
  // Check in the console) to stop unattended scripted calls from reaching the
  // handlers at all — the auth checks below stay authoritative either way.
  enforceAppCheck: false,
  memory: '256MiB',
  timeoutSeconds: 60,
}

const db = () => getFirestore()
const auth = () => getAuth()

/** Self-service registration. Creates profiles/{uid} in status 'pending'. */
export const registerProfile = onCall(callableOptions, async (request) =>
  run('registerProfile', async () => {
    const caller = requireVerifiedEmail(request)
    return registerProfileLogic(db(), caller, request.data)
  }),
)

/** Board action: approve a pending member. Never downgrades an admin. */
export const approveMember = onCall(callableOptions, async (request) =>
  run('approveMember', async () => {
    const caller = requireAdmin(request)
    return approveMemberLogic(db(), auth(), caller.uid, request.data)
  }),
)

/** Board action: revoke a member. Refuses to touch admins. */
export const revokeMember = onCall(callableOptions, async (request) =>
  run('revokeMember', async () => {
    const caller = requireAdmin(request)
    return revokeMemberLogic(db(), auth(), caller.uid, request.data)
  }),
)

/** Cast a ballot. Approved members and board members only, one vote each. */
export const castVote = onCall(callableOptions, async (request) =>
  run('castVote', async () => {
    const caller = await requireApprovedMember(db(), request)
    return castVoteLogic(db(), caller.uid, request.data)
  }),
)

/** Board action: close an open election and publish the tally. */
export const closeElection = onCall(callableOptions, async (request) =>
  run('closeElection', async () => {
    const caller = requireAdmin(request)
    const payload = asRecord(request.data, 'request')
    assertKnownFields(payload, ['electionId'], 'request')
    const electionId = asDocumentId(payload.electionId, 'electionId')

    const result = await closeElectionLogic(db(), electionId, {
      actorUid: caller.uid,
      action: 'election.close',
    })
    if (result.anomalies > 0) {
      logger.warn('closeElection found ballot entries outside the election schema', {
        electionId,
        anomalies: result.anomalies,
      })
    }
    return result
  }),
)

/**
 * Hourly sweep that closes elections whose closesAt has passed. Uses the same
 * transactional close as the manual path, so a race between the two ends with
 * one 'already closed' failure rather than two tallies.
 */
export const autoCloseElections = onSchedule(
  {
    schedule: 'every 1 hours',
    timeZone: 'America/New_York',
    retryCount: 3,
    memory: '256MiB',
    timeoutSeconds: 300,
  },
  async () => {
    const summary = await closeDueElections(db())
    if (summary.closed.length > 0) {
      logger.info('autoCloseElections closed elections', { elections: summary.closed })
    }
    if (summary.failed.length > 0) {
      logger.error('autoCloseElections could not close some elections', {
        failures: summary.failed,
      })
      // Surface to Cloud Scheduler so the run is retried and alerting fires.
      throw new Error(
        `autoCloseElections failed for ${summary.failed.length} election(s): ${summary.failed
          .map((failure) => failure.electionId)
          .join(', ')}`,
      )
    }
  },
)
