// Vote counting.
//
// Reads stored ballot documents, which are validated on write but are treated
// here as untrusted anyway: a hand-edited or partially-written document must
// not be able to abort a close or invent a counter for an option that is not on
// the ballot. Anything unrecognised is counted as an anomaly and reported to
// the caller, which logs it — never silently dropped.

import type { BallotChoices, ElectionQuestion } from '../model.js'

export type Results = Record<string, Record<string, number>>

export interface TallyOutcome {
  results: Results
  /** Entries that did not match the election schema; expected to be 0. */
  anomalies: number
}

export function tally(
  questions: readonly ElectionQuestion[],
  ballots: readonly unknown[],
): TallyOutcome {
  const results: Results = {}
  const optionIds = new Map<string, Set<string>>()

  // Every option starts at 0 so a zero-vote option is reported as 0 rather
  // than being missing from the published results.
  for (const question of questions) {
    const counts: Record<string, number> = {}
    for (const option of question.options) {
      counts[option.id] = 0
    }
    results[question.id] = counts
    optionIds.set(question.id, new Set(question.options.map((option) => option.id)))
  }

  let anomalies = 0
  for (const ballot of ballots) {
    if (typeof ballot !== 'object' || ballot === null || Array.isArray(ballot)) {
      anomalies += 1
      continue
    }
    for (const [questionId, selection] of Object.entries(ballot as BallotChoices)) {
      const known = optionIds.get(questionId)
      if (!known || !Array.isArray(selection)) {
        anomalies += 1
        continue
      }
      // castVote enforces maxSelections on write; a stored ballot exceeding it
      // means hand-edited data, so the whole selection is an anomaly rather
      // than counted in full.
      const question = questions.find((candidate) => candidate.id === questionId)
      if (question && selection.length > Math.max(1, question.maxSelections)) {
        anomalies += 1
        continue
      }
      const seen = new Set<string>()
      for (const optionId of selection) {
        if (typeof optionId !== 'string' || !known.has(optionId) || seen.has(optionId)) {
          anomalies += 1
          continue
        }
        seen.add(optionId)
        results[questionId][optionId] += 1
      }
    }
  }

  return { results, anomalies }
}
