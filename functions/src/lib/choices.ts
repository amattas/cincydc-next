// Ballot choice validation and canonicalisation.
//
// Two jobs:
//  1. Reject anything that is not a well-formed selection for THIS election —
//     unknown questions, unknown options, duplicates, over-voting. An unchecked
//     option id would land in the ballot and skew (or crash) the tally.
//  2. Canonicalise. A stored secret ballot must not carry caller-controlled
//     structure: JSON key order and option order are attacker-chosen and would
//     act as a watermark linking a ballot back to the voter who submitted it.
//     Output is therefore rebuilt in election-defined order every time.

import { invalidArgument } from '../errors.js'
import type { BallotChoices, ElectionQuestion } from '../model.js'
import { asRecord } from './validate.js'

/** Bound on the raw payload so a huge object cannot be walked at all. */
const MAX_SELECTIONS_PER_QUESTION = 100

export function validateChoices(
  questions: readonly ElectionQuestion[],
  data: unknown,
): BallotChoices {
  const record = asRecord(data, 'choices')
  const byId = new Map(questions.map((question) => [question.id, question]))

  for (const questionId of Object.keys(record)) {
    if (!byId.has(questionId)) {
      throw invalidArgument(`choices refers to an unknown question: ${questionId}.`)
    }
  }

  // Rebuild in election order; a question that is absent from the payload is an
  // abstention and is simply not present in the stored ballot.
  const canonical: BallotChoices = {}
  for (const question of questions) {
    if (!Object.prototype.hasOwnProperty.call(record, question.id)) {
      continue
    }
    canonical[question.id] = validateSelection(question, record[question.id])
  }
  return canonical
}

function validateSelection(question: ElectionQuestion, value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw invalidArgument(`choices.${question.id} must be an array of option ids.`)
  }
  if (value.length > MAX_SELECTIONS_PER_QUESTION) {
    throw invalidArgument(`choices.${question.id} has too many selections.`)
  }

  const optionIds = question.options.map((option) => option.id)
  const selected = new Set<string>()
  for (const entry of value) {
    if (typeof entry !== 'string') {
      throw invalidArgument(`choices.${question.id} must contain option ids as strings.`)
    }
    if (!optionIds.includes(entry)) {
      throw invalidArgument(`choices.${question.id} refers to an unknown option.`)
    }
    if (selected.has(entry)) {
      throw invalidArgument(`choices.${question.id} repeats an option.`)
    }
    selected.add(entry)
  }

  // An explicitly empty array is ambiguous ("abstain" vs. a client bug); the
  // ballot format expresses abstention by omitting the question entirely.
  if (selected.size < 1) {
    throw invalidArgument(
      `choices.${question.id} must contain at least one option (omit the question to abstain).`,
    )
  }
  const limit = Math.min(question.maxSelections, optionIds.length)
  if (selected.size > limit) {
    throw invalidArgument(
      `choices.${question.id} allows at most ${limit} selection(s).`,
    )
  }

  // Election-defined order, not caller-supplied order.
  return optionIds.filter((id) => selected.has(id))
}
