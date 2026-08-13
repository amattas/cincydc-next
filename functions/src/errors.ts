// Transport-independent error type for the logic layer.
//
// The logic modules deliberately do NOT depend on firebase-functions: they are
// unit-testable without the functions runtime, and the callable layer maps
// AppError -> HttpsError (see callable.ts). Every message here is returned
// verbatim to the client, so messages must never contain PII, stack detail, or
// anything about a user other than the caller.

export type AppErrorCode =
  | 'invalid-argument'
  | 'unauthenticated'
  | 'permission-denied'
  | 'not-found'
  | 'already-exists'
  | 'failed-precondition'
  | 'aborted'
  | 'resource-exhausted'
  | 'internal'

export class AppError extends Error {
  readonly code: AppErrorCode

  constructor(code: AppErrorCode, message: string) {
    super(message)
    this.name = 'AppError'
    this.code = code
    // Restore the prototype chain across the ES2023 downlevel target so
    // `instanceof AppError` holds in the callable error mapper.
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError
}

export const invalidArgument = (message: string): AppError =>
  new AppError('invalid-argument', message)

export const permissionDenied = (message: string): AppError =>
  new AppError('permission-denied', message)

export const failedPrecondition = (message: string): AppError =>
  new AppError('failed-precondition', message)

export const notFound = (message: string): AppError => new AppError('not-found', message)

export const alreadyExists = (message: string): AppError =>
  new AppError('already-exists', message)
