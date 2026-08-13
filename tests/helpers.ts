// Shared helper for the pure-logic tests: run a validator and report the
// AppError code it produced (or 'ok'), so tables can assert the exact failure
// classification instead of just "it threw".

import type { AppErrorCode } from '../functions/src/errors.js'
import { isAppError } from '../functions/src/errors.js'

export type Outcome = AppErrorCode | 'ok'

export function outcomeOf(run: () => unknown): Outcome {
  try {
    run()
    return 'ok'
  } catch (error) {
    if (isAppError(error)) {
      return error.code
    }
    throw error
  }
}

/** Same contract for the async logic entry points (castVote, closeElection). */
export async function outcomeOfAsync(run: () => Promise<unknown>): Promise<Outcome> {
  try {
    await run()
    return 'ok'
  } catch (error) {
    if (isAppError(error)) {
      return error.code
    }
    throw error
  }
}
