import { Badge } from '../ds/components/core/Badge'
import type { ProfileStatus } from '../lib/types'

const TONES: Record<ProfileStatus, 'warn' | 'accent' | 'danger'> = {
  pending: 'warn',
  approved: 'accent',
  revoked: 'danger',
}

/** Membership status. Colour never carries the meaning alone — the word does. */
export function StatusBadge({ status }: { status: ProfileStatus }) {
  return <Badge tone={TONES[status]}>{status}</Badge>
}
