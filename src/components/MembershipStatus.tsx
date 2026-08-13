import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../ds/components/core/Button'
import { Terminal } from '../ds/components/core/Terminal'
import { useAuth } from '../lib/auth'
import { useOwnProfile } from '../lib/members'
import { AuthPending, ErrorLine, Page } from './PageShell'

interface StatusCopy {
  title: string
  output: string
  note: string
  action?: [string, string]
}

/**
 * Why a signed-in visitor cannot see the members area yet. Rendered by the
 * guards in place of the protected route, so the answer is always one screen
 * away from the thing they clicked.
 */
export function MembershipStatus({ adminOnly = false }: { adminOnly?: boolean }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { profile, loading, error, reload } = useOwnProfile()
  const [refreshing, setRefreshing] = useState(false)

  if (loading) return <AuthPending />

  async function refreshAccess() {
    if (!user) return
    setRefreshing(true)
    try {
      // Approval sets a custom claim; the browser keeps the old token until
      // it is forced to refresh.
      await user.getIdToken(true)
      reload()
    } finally {
      setRefreshing(false)
    }
  }

  function describe(): StatusCopy {
    if (adminOnly) {
      return {
        title: 'Board only',
        output: 'err 403: board only',
        note: 'This screen is for elected board members. Nothing is wrong with your account.',
      }
    }
    if (user && !user.emailVerified) {
      return {
        title: 'Verify your email first',
        output: 'status  email unverified',
        note: 'We sent you a link. Click it, then come back — membership needs a reachable address.',
        action: ['Finish signing up', '/join'],
      }
    }
    if (!profile) {
      return {
        title: 'You have not applied yet',
        output: 'status  no application on file',
        note: 'Membership is optional and separate from showing up. Meetups stay open either way.',
        action: ['Apply for membership', '/join'],
      }
    }
    if (profile.status === 'revoked') {
      return {
        title: 'Membership revoked',
        output: 'status  revoked',
        note: 'The board ended this membership. Talk to a board member at the next meetup if that looks wrong.',
      }
    }
    if (profile.status === 'approved') {
      return {
        title: 'Approved — refresh your session',
        output: 'status  approved',
        note: 'Your approval landed after this browser got its token. Refresh access to pick it up.',
      }
    }
    return {
      title: 'Application received',
      output: 'status  pending',
      note: 'A board member reviews these at the next meeting. Nothing else is needed from you.',
    }
  }

  const copy = describe()
  const action = copy.action

  return (
    <Page label="membership" title={copy.title} intro={copy.note}>
      <Terminal
        title="cincydc@dc513:~/members"
        style={{ width: '100%', maxWidth: 560 }}
        lines={[
          { text: 'whoami' },
          { text: user?.email ?? 'anonymous', prompt: false, tone: 'muted' },
          { text: copy.output, prompt: false, tone: 'accent' },
        ]}
      />
      {error && <ErrorLine>{error}</ErrorLine>}
      <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
        {action && <Button onClick={() => navigate(action[1])}>{action[0]}</Button>}
        {profile?.status === 'approved' && (
          <Button onClick={refreshAccess} disabled={refreshing}>
            Refresh access
          </Button>
        )}
        <Button variant="secondary" onClick={() => navigate('/schedule')}>
          See the schedule
        </Button>
      </div>
    </Page>
  )
}
