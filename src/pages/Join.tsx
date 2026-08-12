import { useNavigate } from 'react-router-dom'
import { Badge } from '../ds/components/core/Badge'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Icon } from '../ds/components/core/Icon'
import { Terminal } from '../ds/components/core/Terminal'

const EXPECT: [string, string, string][] = [
  ['calendar', 'Third Thursday', 'Doors 18:30, talk at 19:00.'],
  ['map-pin', 'Union Hall, OTR', '1311 Vine St. Free garage parking after 18:00.'],
  [
    'shield',
    'No pressure',
    'Watching quietly for six months is a totally normal way to participate.',
  ],
]

export default function Join() {
  const navigate = useNavigate()
  return (
    <div
      style={{
        maxWidth: 'var(--max-width)',
        margin: '0 auto',
        padding: 'var(--space-8) var(--gutter) 0',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: 'var(--space-8)',
        alignItems: 'start',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
        <h1 style={{ font: 'var(--type-h1)', margin: 0 }}>Join the chapter</h1>
        <p
          style={{
            margin: 0,
            font: 'var(--type-body)',
            color: 'var(--text-muted)',
            maxWidth: '54ch',
          }}
        >
          There&apos;s no membership fee and no vetting. Attending is the whole application: show up
          on a meetup night and you&apos;re in the room.
        </p>
        <Card header={<span>join.md</span>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
                Come to a meetup
              </span>
              <span
                style={{ font: 'var(--type-small)', color: 'var(--text-muted)', maxWidth: '58ch' }}
              >
                Free, public, no ticket. Bring a laptop or don&apos;t. New to this? Good — half the
                room was too.
              </span>
              <div>
                <Button onClick={() => navigate('/schedule')}>See the schedule</Button>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: 'var(--space-5)',
              }}
            >
              <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
                Become a voting member
              </span>
              <span
                style={{ font: 'var(--type-small)', color: 'var(--text-muted)', maxWidth: '58ch' }}
              >
                Optional, and separate. CincyDC is forming a nonprofit, and members elect its board.
                Sign-up opens with the members area — your handle is the only thing other members
                ever see.
              </span>
              <div>
                <Button variant="secondary" onClick={() => navigate('/faq')}>
                  What membership means
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <Terminal
          title="cincydc@dc513:~"
          caret={false}
          lines={[
            { text: 'stat chapter' },
            { text: 'meets       third thursday · 19:00', prompt: false, tone: 'muted' },
            { text: 'skill floor none', prompt: false, tone: 'muted' },
            { text: 'cost        free', prompt: false, tone: 'accent' },
          ]}
        />
        <Card header={<span>what to expect</span>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {EXPECT.map(([icon, title, note]) => (
              <div key={title} style={{ display: 'flex', gap: 'var(--space-4)' }}>
                <span style={{ color: 'var(--accent)', display: 'flex', marginTop: 2 }}>
                  <Icon name={icon} size={16} />
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ font: 'var(--type-small)' }}>{title}</span>
                  <span
                    style={{
                      font: 'var(--type-small)',
                      fontSize: 'var(--text-xs)',
                      color: 'var(--text-faint)',
                    }}
                  >
                    {note}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </Card>
        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <Badge tone="accent">501(c)(3) pending</Badge>
          <Badge tone="info">All ages</Badge>
          <Badge>No fee</Badge>
        </div>
      </div>
    </div>
  )
}
