import { useState } from 'react'
import { EventsNotice } from '../components/EventsNotice'
import { RsvpDialog } from '../components/RsvpDialog'
import { Badge } from '../ds/components/core/Badge'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Icon } from '../ds/components/core/Icon'
import { Tag } from '../ds/components/core/Tag'
import { Tabs } from '../ds/components/navigation/Tabs'
import {
  formatEventDate,
  formatEventTime,
  isToday,
  splitEvents,
  useEvents,
  type PublishedEvent,
} from '../lib/events'

type TabValue = 'upcoming' | 'ctf' | 'archive'

const EMPTY_COPY: Record<TabValue, { emptyTitle?: string; emptyBody?: string }> = {
  upcoming: {},
  ctf: {
    emptyTitle: 'No CTF on the board',
    emptyBody:
      'The rolling scoreboard runs between meetups and the big one lands every fall. Dates post here first.',
  },
  archive: {
    emptyTitle: 'Nothing archived yet',
    emptyBody: 'Meetups move here after they happen, with the speaker and the topic.',
  },
}

function EventRow({
  event,
  past,
  onRsvp,
}: {
  event: PublishedEvent
  past?: boolean
  onRsvp: (event: PublishedEvent) => void
}) {
  const tonight = !past && isToday(event.startsAt)
  return (
    <Card
      header={
        <>
          <span>{`meetup_${event.id}.md`}</span>
          {past ? (
            <Badge tone="neutral">Done</Badge>
          ) : tonight ? (
            <Badge tone="danger" dot>
              Tonight
            </Badge>
          ) : (
            <Badge tone="accent">Open</Badge>
          )}
        </>
      }
    >
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-7)',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            width: 120,
            flex: '0 0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            borderRight: '1px solid var(--border-subtle)',
            paddingRight: 'var(--space-5)',
          }}
        >
          <span
            style={{
              font: 'var(--type-label)',
              letterSpacing: 'var(--tracking-caps)',
              textTransform: 'uppercase',
              color: 'var(--accent)',
            }}
          >
            {formatEventDate(event.startsAt)}
          </span>
          <span style={{ font: 'var(--type-small)', color: 'var(--text-faint)' }}>
            {formatEventTime(event.startsAt)}
          </span>
        </div>
        <div
          style={{
            flex: 1,
            minWidth: 240,
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
          }}
        >
          <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>{event.title}</span>
          <span style={{ font: 'var(--type-small)', color: 'var(--text-muted)', maxWidth: '62ch' }}>
            {event.blurb}
          </span>
          <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
            <Tag>{event.kind}</Tag>
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                font: 'var(--type-small)',
                fontSize: 'var(--text-xs)',
                color: 'var(--text-faint)',
              }}
            >
              <Icon name="map-pin" size={12} />
              {event.venue}
            </span>
          </div>
        </div>
        {!past && <Button onClick={() => onRsvp(event)}>RSVP</Button>}
      </div>
    </Card>
  )
}

export default function Schedule() {
  const { events, loading, error } = useEvents()
  const { upcoming, past } = splitEvents(events)
  const [tab, setTab] = useState<TabValue>('upcoming')
  const [rsvp, setRsvp] = useState<PublishedEvent | null>(null)

  const ctf = upcoming.filter((e) => e.kind === 'ctf')
  const list = tab === 'ctf' ? ctf : tab === 'archive' ? past : upcoming

  return (
    <div
      style={{
        maxWidth: 'var(--max-width)',
        margin: '0 auto',
        padding: 'var(--space-8) var(--gutter) 0',
      }}
    >
      <h1 style={{ font: 'var(--type-h1)', marginBottom: 'var(--space-4)' }}>Schedule</h1>
      <p
        style={{
          font: 'var(--type-body)',
          color: 'var(--text-muted)',
          maxWidth: '62ch',
          marginBottom: 'var(--space-6)',
        }}
      >
        Monthly meetups, plus the CTF. Everything is free and open to the public — RSVP if you like,
        or just walk in.
      </p>
      <Tabs
        items={[
          { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
          { value: 'ctf', label: 'CTF', count: ctf.length },
          { value: 'archive', label: 'Archive', count: past.length },
        ]}
        value={tab}
        onChange={(value) => setTab(value as TabValue)}
        style={{ marginBottom: 'var(--space-6)' }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <EventsNotice
          loading={loading}
          error={error}
          empty={list.length === 0}
          {...EMPTY_COPY[tab]}
        />
        {list.map((event) => (
          <EventRow key={event.id} event={event} past={tab === 'archive'} onRsvp={setRsvp} />
        ))}
      </div>
      <RsvpDialog event={rsvp} onClose={() => setRsvp(null)} />
    </div>
  )
}
