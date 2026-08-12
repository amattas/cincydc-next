import { Button } from '../ds/components/core/Button'
import { Icon } from '../ds/components/core/Icon'
import { Dialog } from '../ds/components/feedback/Dialog'
import { formatEventDate, formatEventTime, type PublishedEvent } from '../lib/events'

export interface RsvpDialogProps {
  /** The event being RSVP'd to; null closes the dialog. */
  event: PublishedEvent | null
  onClose: () => void
}

/**
 * Venue details stand in for a real RSVP until the members area ships — the
 * chapter takes walk-ins anyway, so this tells you where to walk in.
 */
export function RsvpDialog({ event, onClose }: RsvpDialogProps) {
  if (!event) return null
  const rows: [string, string][] = [
    ['calendar', `${formatEventDate(event.startsAt)} · ${formatEventTime(event.startsAt)}`],
    ['map-pin', event.venue],
    ['banknote', 'Free. No ticket, no list.'],
  ]
  return (
    <Dialog
      open
      title="rsvp"
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)', color: 'var(--fg-1)' }}>
          {event.title}
        </span>
        {rows.map(([icon, text]) => (
          <span
            key={text}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              font: 'var(--type-small)',
            }}
          >
            <span style={{ color: 'var(--accent)', display: 'flex' }}>
              <Icon name={icon} size={14} />
            </span>
            {text}
          </span>
        ))}
        <span style={{ font: 'var(--type-small)', maxWidth: '54ch' }}>
          Seat holds aren&apos;t live yet. Doors at 18:30, talk at 19:00 — walk in, nobody checks a
          list.
        </span>
      </div>
    </Dialog>
  )
}
