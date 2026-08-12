import { Card } from '../ds/components/core/Card'

export interface EventsNoticeProps {
  loading: boolean
  error: Error | null
  /** Rendered when the fetch succeeded and there is nothing to show. */
  empty: boolean
  emptyTitle?: string
  emptyBody?: string
}

/**
 * The three non-content states of an event list. Renders nothing when there is
 * something real to show — pages always fall through to their own markup.
 */
export function EventsNotice({
  loading,
  error,
  empty,
  emptyTitle = 'Schedule drops soon',
  emptyBody = "We meet monthly. The next date lands here the moment it's locked. Nothing to sign up for in the meantime — just show up when it does.",
}: EventsNoticeProps) {
  if (loading) {
    return (
      <Card variant="inset">
        <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--text-muted)' }}>
          loading the schedule…
        </p>
      </Card>
    )
  }
  if (error) {
    return (
      <Card variant="inset">
        <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--red-400)' }}>
          ! the schedule didn&apos;t load. Try a refresh — the meetup is still on.
        </p>
      </Card>
    )
  }
  if (!empty) return null
  return (
    <Card variant="inset" header={<span>schedule.md</span>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>{emptyTitle}</span>
        <span style={{ font: 'var(--type-small)', color: 'var(--text-muted)', maxWidth: '62ch' }}>
          {emptyBody}
        </span>
      </div>
    </Card>
  )
}
