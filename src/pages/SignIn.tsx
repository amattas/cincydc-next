import {
  GithubAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ErrorLine, Page } from '../components/PageShell'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Icon } from '../ds/components/core/Icon'
import { Terminal } from '../ds/components/core/Terminal'
import { Field } from '../ds/components/forms/Field'
import { Input } from '../ds/components/forms/Input'
import { useAuth } from '../lib/auth'
import { authErrorMessage } from '../lib/authErrors'
import { auth, firebaseConfigured } from '../lib/firebase'

interface FromState {
  from?: { pathname?: string }
}

export default function SignIn() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)

  const target = (location.state as FromState | null)?.from?.pathname ?? '/members'
  if (!loading && user) return <Navigate to={target} replace />

  async function run(action: () => Promise<unknown>, after?: () => void) {
    if (!firebaseConfigured) {
      setError('sign-in is not configured on this build.')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
      after?.()
    } catch (cause) {
      setError(authErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void run(
      () => signInWithEmailAndPassword(auth, email.trim(), password),
      () => navigate(target, { replace: true }),
    )
  }

  function onGithub() {
    void run(
      () => signInWithPopup(auth, new GithubAuthProvider()),
      () => navigate(target, { replace: true }),
    )
  }

  function onReset(event: FormEvent) {
    event.preventDefault()
    void run(
      () => sendPasswordResetEmail(auth, email.trim()),
      () => setNotice('reset link sent. check your inbox.'),
    )
  }

  return (
    <Page
      label="members"
      title="Sign in"
      intro="Only members need an account. Meetups are free and open to anyone, account or not."
      style={{ maxWidth: 880 }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 'var(--space-7)',
          width: '100%',
          alignItems: 'start',
        }}
      >
        <Card header={<span>signin.sh</span>}>
          <form
            onSubmit={onSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}
          >
            <Field label="Email" htmlFor="signin-email" required>
              <Input
                id="signin-email"
                type="email"
                icon="mail"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Password" htmlFor="signin-password" required>
              <Input
                id="signin-password"
                type="password"
                icon="lock"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {error && <ErrorLine>{error}</ErrorLine>}
            {notice && (
              <p style={{ margin: 0, font: 'var(--type-small)', color: 'var(--accent-text)' }}>
                {notice}
              </p>
            )}
            <Button type="submit" block size="lg" disabled={busy}>
              Sign in
            </Button>
            <Button
              type="button"
              variant="secondary"
              block
              onClick={onGithub}
              disabled={busy}
              prefix={<Icon name="github" size={16} />}
            >
              Sign in with GitHub
            </Button>
            <div
              style={{
                display: 'flex',
                gap: 'var(--space-5)',
                flexWrap: 'wrap',
                font: 'var(--type-small)',
                fontSize: 'var(--text-xs)',
              }}
            >
              <Link to="/join">Create an account</Link>
              <button
                type="button"
                onClick={() => setResetOpen((open) => !open)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  color: 'var(--accent-text)',
                  font: 'inherit',
                }}
              >
                Forgot your password?
              </button>
            </div>
          </form>
          {resetOpen && (
            <form
              onSubmit={onReset}
              aria-label="Reset password"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-4)',
                marginTop: 'var(--space-5)',
                paddingTop: 'var(--space-5)',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <span style={{ font: 'var(--type-small)', color: 'var(--text-muted)' }}>
                We&apos;ll mail a reset link to the address above.
              </span>
              <Button type="submit" variant="secondary" disabled={busy}>
                Send reset link
              </Button>
            </form>
          )}
        </Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <Terminal
            title="cincydc@dc513:~"
            caret={false}
            lines={[
              { text: 'stat account' },
              { text: 'needed for  voting · minutes', prompt: false, tone: 'muted' },
              { text: 'needed for  attending    no', prompt: false, tone: 'muted' },
              { text: 'shared      handle only', prompt: false, tone: 'accent' },
            ]}
          />
          <p
            style={{
              margin: 0,
              font: 'var(--type-small)',
              color: 'var(--text-muted)',
              maxWidth: '54ch',
            }}
          >
            No account yet? <Link to="/join">Apply for membership</Link>. It takes a minute and a
            board member approves it at the next meeting.
          </p>
        </div>
      </div>
    </Page>
  )
}
