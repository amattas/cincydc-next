import { Link } from 'react-router-dom'
import { Page, SectionLabel } from '../components/PageShell'
import { StatusBadge } from '../components/StatusBadge'
import { Badge } from '../ds/components/core/Badge'
import { Card } from '../ds/components/core/Card'
import { Icon } from '../ds/components/core/Icon'
import { useAuth } from '../lib/auth'
import { useOwnProfile } from '../lib/members'

const LINKS: [string, string, string, string][] = [
  ['/members/profile', 'user', 'Your profile', 'Handle, contact details, membership status.'],
  ['/members/elections', 'check-square', 'Elections', 'Board ballots. Open votes show up here.'],
  ['/members/minutes', 'file-text', 'Minutes', 'What the board decided, meeting by meeting.'],
]

const ADMIN_LINKS: [string, string][] = [
  ['/admin/members', 'Review membership applications'],
  ['/admin/elections', 'Run elections'],
  ['/admin/minutes', 'Post meeting minutes'],
  ['/admin/events', 'Manage the schedule'],
]

export default function Members() {
  const { role } = useAuth()
  const { profile } = useOwnProfile()

  return (
    <Page
      label="members"
      title="Members area"
      intro="Nothing here is required to attend. Membership exists so members can elect the board and read the minutes — meetups stay open to everyone either way."
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-4)',
          font: 'var(--type-small)',
          color: 'var(--text-muted)',
          flexWrap: 'wrap',
        }}
      >
        <span>Membership</span>
        {profile ? <StatusBadge status={profile.status} /> : <Badge>no application</Badge>}
        {role === 'admin' && <Badge tone="info">board</Badge>}
        {profile && <span>{`· handle ${profile.handle}`}</span>}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 'var(--space-5)',
          width: '100%',
        }}
      >
        {LINKS.map(([to, icon, title, note]) => (
          <Link key={to} to={to} style={{ border: 'none', textDecoration: 'none' }}>
            <Card interactive style={{ height: '100%' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                    font: 'var(--type-h3)',
                    fontSize: 'var(--text-lg)',
                  }}
                >
                  <span style={{ color: 'var(--accent)', display: 'flex' }}>
                    <Icon name={icon} size={16} />
                  </span>
                  {title}
                </span>
                <span
                  style={{
                    font: 'var(--type-small)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--text-faint)',
                  }}
                >
                  {note}
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
      {role === 'admin' && (
        <>
          <SectionLabel>admin</SectionLabel>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-3)',
              font: 'var(--type-small)',
            }}
          >
            {ADMIN_LINKS.map(([to, label]) => (
              <Link key={to} to={to}>
                {label}
              </Link>
            ))}
          </div>
        </>
      )}
    </Page>
  )
}
