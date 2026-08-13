// Single source of truth for collection paths, so a typo cannot silently
// write member data into an unruled (and therefore un-audited) collection.

export const PROFILES = 'profiles'
export const HANDLES = 'handles'
export const ELECTIONS = 'elections'
export const AUDIT_LOG = 'auditLog'

// Election subcollections.
export const VOTERS = 'voters'
export const BALLOTS = 'ballots'
export const VOTES = 'votes'
