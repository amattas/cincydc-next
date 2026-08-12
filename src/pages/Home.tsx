import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EventsNotice } from '../components/EventsNotice'
import { RsvpDialog } from '../components/RsvpDialog'
import { Section } from '../components/SiteChrome'
import { Badge } from '../ds/components/core/Badge'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Icon } from '../ds/components/core/Icon'
import { Tag } from '../ds/components/core/Tag'
import { Terminal, type TerminalLine } from '../ds/components/core/Terminal'
import {
  formatEventDate,
  formatEventTime,
  isToday,
  splitEvents,
  useEvents,
  type PublishedEvent,
} from '../lib/events'

const THREE_THINGS: [string, string, string][] = [
  [
    'presentation',
    'A talk',
    'Someone from the room presents. First-time speakers get a mentor and a dry run.',
  ],
  ['wrench', 'A lab', 'Hands-on: hardware, lockpicks, packet captures. Gear provided when we can.'],
  ['flag', 'A CTF', 'A rolling scoreboard between meetups, plus a 12-hour event every fall.'],
]

function NextMeetupCard({ event, onRsvp }: { event: PublishedEvent; onRsvp: () => void }) {
  const tonight = isToday(event.startsAt)
  const meta: [string, string][] = [
    ['calendar', `${formatEventDate(event.startsAt)} · ${formatEventTime(event.startsAt)}`],
    ['map-pin', event.venue],
    ['users', 'Open to the public'],
    ['banknote', 'Free'],
  ]
  return (
    <Card
      variant="accent"
      header={
        <>
          <span>{`meetup_${event.id}.md`}</span>
          {tonight ? (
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
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)',
          gap: 'var(--space-7)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <h3 style={{ font: 'var(--type-h3)' }}>{event.title}</h3>
          <p
            style={{
              margin: 0,
              font: 'var(--type-small)',
              color: 'var(--text-muted)',
              maxWidth: '56ch',
            }}
          >
            {event.blurb}
          </p>
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <Tag>{event.kind}</Tag>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
            borderLeft: '1px solid var(--border-subtle)',
            paddingLeft: 'var(--space-7)',
          }}
        >
          {meta.map(([icon, text]) => (
            <div
              key={text}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-3)',
                font: 'var(--type-small)',
                color: 'var(--text-muted)',
              }}
            >
              <span style={{ color: 'var(--accent)', display: 'flex' }}>
                <Icon name={icon} size={14} />
              </span>
              {text}
            </div>
          ))}
          <Button block onClick={onRsvp}>
            RSVP
          </Button>
        </div>
      </div>
    </Card>
  )
}

export default function Home() {
  const navigate = useNavigate()
  const { events, loading, error } = useEvents()
  const { upcoming, past } = splitEvents(events)
  const next = upcoming[0]
  const [rsvp, setRsvp] = useState<PublishedEvent | null>(null)

  const nextLine = next
    ? `${formatEventDate(next.startsAt).toLowerCase()} · ${formatEventTime(next.startsAt)} · ${next.venue.toLowerCase()}`
    : 'schedule drops soon'
  const out = { prompt: false as const, tone: 'muted' as const }
  const terminalLines: TerminalLine[] = [
    { text: 'whoami' },
    { ...out, text: 'def con group 513 — cincinnati, ohio' },
    { text: 'cat next_meetup' },
    { ...out, text: nextLine, tone: 'accent' },
    { text: 'cost --members' },
    { ...out, text: '0.00 usd. always.' },
  ]

  return (
    <>
      <div
        style={{
          position: 'relative',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundImage: 'var(--texture-grid)',
          backgroundSize: 'var(--texture-grid-size)',
        }}
      >
        <div
          style={{
            maxWidth: 'var(--max-width)',
            margin: '0 auto',
            padding: 'var(--space-10) var(--gutter)',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)',
            gap: 'var(--space-9)',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-6)',
              alignItems: 'flex-start',
            }}
          >
            {next ? (
              isToday(next.startsAt) ? (
                <Badge tone="danger" dot>
                  {`Next meetup tonight · ${formatEventTime(next.startsAt)}`}
                </Badge>
              ) : (
                <Badge tone="accent">
                  {`Next meetup ${formatEventDate(next.startsAt)} · ${formatEventTime(next.startsAt)}`}
                </Badge>
              )
            ) : (
              <Badge tone="neutral">Next meetup · date pending</Badge>
            )}
            <h1 style={{ font: 'var(--type-display)', fontSize: 'var(--text-4xl)', margin: 0 }}>
              Cincinnati&apos;s <span style={{ color: 'var(--accent)' }}>DEF CON</span> group.
            </h1>
            <p
              style={{
                margin: 0,
                font: 'var(--type-body)',
                color: 'var(--text-muted)',
                maxWidth: '48ch',
              }}
            >
              Monthly meetups for anyone who takes things apart — professionals, students, and the
              curious. Free, open to the public, and no one cares what you don&apos;t know yet.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
              <Button
                size="lg"
                prefix={<Icon name="terminal" size={15} />}
                onClick={() => navigate('/schedule')}
              >
                See the schedule
              </Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/join')}>
                Join the chapter
              </Button>
            </div>
          </div>
          <Terminal title="cincydc@dc513:~" lines={terminalLines} />
        </div>
      </div>

      <Section label="next up" title={next ? next.title : 'Nothing on the board yet'}>
        <EventsNotice loading={loading} error={error} empty={!next} />
        {next && <NextMeetupCard event={next} onRsvp={() => setRsvp(next)} />}
      </Section>

      <Section label="what happens here" title="Three things, every month">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 'var(--space-5)',
          }}
        >
          {THREE_THINGS.map(([icon, title, body]) => (
            <Card key={title}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <span style={{ color: 'var(--accent)', display: 'flex' }}>
                  <Icon name={icon} size={22} />
                </span>
                <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>{title}</span>
                <span style={{ font: 'var(--type-small)', color: 'var(--text-muted)' }}>
                  {body}
                </span>
              </div>
            </Card>
          ))}
        </div>
      </Section>

      {past.length > 0 && (
        <Section label="archive" title="Recently">
          <Card variant="inset" style={{ padding: 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {past.slice(0, 4).map((event, i) => (
                <div
                  key={event.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-5)',
                    padding: 'var(--space-4) var(--space-5)',
                    borderTop: i ? '1px solid var(--border-subtle)' : 'none',
                    font: 'var(--type-small)',
                  }}
                >
                  <span style={{ color: 'var(--accent-text)', width: 44 }}>{event.kind}</span>
                  <span style={{ flex: 1, color: 'var(--text-body)' }}>{event.title}</span>
                  <span style={{ color: 'var(--text-faint)' }}>
                    {formatEventDate(event.startsAt)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </Section>
      )}

      <RsvpDialog event={rsvp} onClose={() => setRsvp(null)} />
    </>
  )
}
