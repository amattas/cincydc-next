// Firebase Auth error codes, translated into the chapter's voice. Anything we
// have not seen falls through to a plain sentence rather than a raw code.

const MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'that email address is not valid.',
  'auth/invalid-credential': 'wrong email or password.',
  'auth/user-not-found': 'wrong email or password.',
  'auth/wrong-password': 'wrong email or password.',
  'auth/user-disabled': 'that account is disabled. talk to a board member.',
  'auth/email-already-in-use': 'that email already has an account. sign in instead.',
  'auth/weak-password': 'pick a password of at least 6 characters.',
  'auth/too-many-requests': 'too many attempts. wait a few minutes and try again.',
  'auth/network-request-failed': 'network problem. check your connection and retry.',
  'auth/popup-closed-by-user': 'the github window closed before sign-in finished.',
  'auth/popup-blocked': 'your browser blocked the github popup. allow it and retry.',
  'auth/cancelled-popup-request': 'the github window closed before sign-in finished.',
  'auth/account-exists-with-different-credential':
    'that email is already registered with a password. sign in that way instead.',
  'auth/operation-not-allowed': 'that sign-in method is switched off for this site.',
}

export function authErrorMessage(cause: unknown): string {
  const code =
    typeof cause === 'object' && cause !== null && 'code' in cause
      ? String((cause as { code: unknown }).code)
      : ''
  return MESSAGES[code] ?? 'sign-in failed. try again.'
}
