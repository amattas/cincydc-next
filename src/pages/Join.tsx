import {
  createUserWithEmailAndPassword,
  GithubAuthProvider,
  sendEmailVerification,
  signInWithPopup,
} from 'firebase/auth'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AuthPending, ErrorLine } from '../components/PageShell'
import { StatusBadge } from '../components/StatusBadge'
import { Badge } from '../ds/components/core/Badge'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Icon } from '../ds/components/core/Icon'
import { Terminal } from '../ds/components/core/Terminal'
import { Checkbox } from '../ds/components/forms/Checkbox'
import { Field } from '../ds/components/forms/Field'
import { Input } from '../ds/components/forms/Input'
import { useAuth } from '../lib/auth'
import { authErrorMessage } from '../lib/authErrors'
import { ageInYears, parseDateInput } from '../lib/datetime'
import { auth, firebaseConfigured } from '../lib/firebase'
import { callRegisterProfile, isValidHandle, useOwnProfile } from '../lib/members'
import { MINIMUM_MEMBER_AGE, type Profile } from '../lib/types'

const EXPECT: [string, string, string][] = [
  ['calendar', 'Third Thursday', 'Doors 18:30, talk at 19:00.'],
  ['map-pin', 'Union Hall, OTR', '1311 Vine St. Free garage parking after 18:00.'],
  [
    'shield',
    'No pressure',
    'Watching quietly for six months is a totally normal way to participate.',
  ],
]

type Step = 'account' | 'verify' | 'profile' | 'submitted'

const STEP_OUTPUT: Record<Step, string> = {
  account: 'step 1/3  create an account',
  verify: 'step 1/3  verify your email',
  profile: 'step 2/3  tell the board who you are',
  submitted: 'step 3/3  waiting on the board',
}

export default function Join() {
  const { user, loading: authLoading } = useAuth()
  const { profile, loading: profileLoading, reload } = useOwnProfile()
  const [justSubmitted, setJustSubmitted] = useState(false)

  const loading = authLoading || (Boolean(user) && profileLoading)
  let step: Step = 'account'
  if (user && !user.emailVerified) step = 'verify'
  else if (user && (profile || justSubmitted)) step = 'submitted'
  else if (user) step = 'profile'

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
          Attending costs nothing and asks nothing — show up on a meetup night and you&apos;re in
          the room. Membership is the separate, optional part: members elect the board of the
          nonprofit, so we have to know they&apos;re real people.
        </p>
        {loading ? (
          <AuthPending />
        ) : (
          <StepPanel
            step={step}
            profile={profile}
            onAccountCreated={reload}
            onSubmitted={() => {
              setJustSubmitted(true)
              reload()
            }}
          />
        )}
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
            { text: STEP_OUTPUT[step], prompt: false, tone: 'accent' },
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

function StepPanel({
  step,
  profile,
  onAccountCreated,
  onSubmitted,
}: {
  step: Step
  profile: Profile | null
  onAccountCreated: () => void
  onSubmitted: () => void
}) {
  if (step === 'account') return <AccountStep onDone={onAccountCreated} />
  if (step === 'verify') return <VerifyStep />
  if (step === 'profile') return <ProfileStep onDone={onSubmitted} />
  return <SubmittedStep profile={profile} />
}

function Note({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 'var(--space-3)',
        padding: 'var(--space-4)',
        background: 'var(--info-wash)',
        border: '1px solid var(--info)',
        borderRadius: 'var(--radius-1)',
        font: 'var(--type-small)',
        fontSize: 'var(--text-xs)',
        color: 'var(--info)',
      }}
    >
      <Icon name="info" size={14} />
      <span>{children}</span>
    </div>
  )
}

function AccountStep({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (password !== confirm) {
      setError('the two passwords do not match.')
      return
    }
    if (!firebaseConfigured) {
      setError('accounts are not configured on this build.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const created = await createUserWithEmailAndPassword(auth, email.trim(), password)
      await sendEmailVerification(created.user)
      onDone()
    } catch (cause) {
      setError(authErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function github() {
    if (!firebaseConfigured) {
      setError('accounts are not configured on this build.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await signInWithPopup(auth, new GithubAuthProvider())
      onDone()
    } catch (cause) {
      setError(authErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card header={<span>account.sh</span>}>
      <form
        onSubmit={submit}
        aria-label="Create account"
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}
      >
        <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
          Create an account
        </span>
        <Field label="Email" htmlFor="join-email" required hint="We mail you a verification link.">
          <Input
            id="join-email"
            type="email"
            icon="mail"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password" htmlFor="join-password" required hint="At least 6 characters.">
          <Input
            id="join-password"
            type="password"
            icon="lock"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Confirm password" htmlFor="join-confirm" required>
          <Input
            id="join-confirm"
            type="password"
            icon="lock"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        {error && <ErrorLine>{error}</ErrorLine>}
        <Button type="submit" block size="lg" disabled={busy}>
          Create account
        </Button>
        <Button
          type="button"
          variant="secondary"
          block
          onClick={github}
          disabled={busy}
          prefix={<Icon name="github" size={16} />}
        >
          Continue with GitHub
        </Button>
        <span style={{ font: 'var(--type-small)', fontSize: 'var(--text-xs)' }}>
          Already have one? <Link to="/signin">Sign in</Link>.
        </span>
      </form>
    </Card>
  )
}

function VerifyStep() {
  const { user } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function resend() {
    if (!user) return
    setBusy(true)
    setError(null)
    try {
      await sendEmailVerification(user)
      setNotice('sent. it can take a minute to land.')
    } catch (cause) {
      setError(authErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function recheck() {
    if (!user) return
    setBusy(true)
    setError(null)
    try {
      await user.reload()
      // Forces a token refresh, which is what re-renders the app with the
      // freshly verified user.
      await user.getIdToken(true)
    } catch (cause) {
      setError(authErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card header={<span>verify.sh</span>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
          Verify your email
        </span>
        <span style={{ font: 'var(--type-small)', color: 'var(--text-muted)', maxWidth: '58ch' }}>
          We sent a link to {user?.email ?? 'your address'}. Click it, then come back here. The
          board mails ballots and meeting notices to that address, so it has to work.
        </span>
        {error && <ErrorLine>{error}</ErrorLine>}
        {notice && (
          <span style={{ font: 'var(--type-small)', color: 'var(--accent-text)' }}>{notice}</span>
        )}
        <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
          <Button onClick={recheck} disabled={busy}>
            I clicked the link
          </Button>
          <Button variant="secondary" onClick={resend} disabled={busy}>
            Resend the email
          </Button>
        </div>
      </div>
    </Card>
  )
}

interface FormErrors {
  handle?: string
  legalName?: string
  birthdate?: string
  street?: string
  city?: string
  state?: string
  zip?: string
  phone?: string
}

/**
 * The under-13 stop, shown instead of the form. Informational, not an error
 * treatment: nobody is being turned away from the chapter, only from the
 * membership roll.
 */
function UnderAgeNotice({ onBack }: { onBack: () => void }) {
  const paragraph = {
    margin: 0,
    font: 'var(--type-small)',
    color: 'var(--text-muted)',
    maxWidth: '58ch',
  } as const

  return (
    <Card header={<span>membership.sh</span>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
          You&apos;re welcome at every meetup
        </span>
        <p style={paragraph}>
          A federal privacy law called COPPA means we can&apos;t keep member records for anyone
          under {MINIMUM_MEMBER_AGE}. So we stopped here, before sending anything you typed.
        </p>
        <p style={paragraph}>
          Nothing about the meetups is members-only. Come to the talk, the lab, the CTF — same door,
          same price, no skill floor.
        </p>
        <p style={paragraph}>
          Membership is the only part you miss: voting in board elections, and reading board meeting
          minutes. Turn {MINIMUM_MEMBER_AGE} and you can sign up. We&apos;ll be here on the third
          Thursday.
        </p>
        <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
          <Link to="/schedule">Next meetup</Link>
          <Link to="/faq">Read the FAQ</Link>
        </div>
        <div>
          <Button type="button" variant="ghost" onClick={onBack}>
            I typed the wrong date
          </Button>
        </div>
      </div>
    </Card>
  )
}

function ProfileStep({ onDone }: { onDone: () => void }) {
  const [handle, setHandle] = useState('')
  const [legalName, setLegalName] = useState('')
  const [birthdate, setBirthdate] = useState('')
  const [underAge, setUnderAge] = useState(false)
  const [street, setStreet] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [zip, setZip] = useState('')
  const [phone, setPhone] = useState('')
  const [coc, setCoc] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /**
   * COPPA gate. Runs on every change and blur of the birthdate, and again on
   * submit, so an under-13 date flips the panel to the notice before the legal
   * name, address and phone are ever put on the wire. The server repeats the
   * check for a tampered client; this is the one that keeps us from collecting
   * the data at all.
   */
  function gateAge(value: string): boolean {
    const age = ageInYears(value)
    if (age !== null && age >= 0 && age < MINIMUM_MEMBER_AGE) {
      setUnderAge(true)
      return false
    }
    return true
  }

  function validateBirthdate(): string | undefined {
    if (!birthdate) return 'required — membership has an age floor.'
    const parts = parseDateInput(birthdate)
    if (!parts) return 'use a real calendar date, as YYYY-MM-DD.'
    if (parts.year < 1900) return 'check the year.'
    const age = ageInYears(birthdate)
    if (age !== null && age < 0) return 'that date is in the future.'
    return undefined
  }

  function validate(): FormErrors {
    const next: FormErrors = {}
    if (!isValidHandle(handle))
      next.handle = '3 to 20 characters: letters, numbers, underscore, dash.'
    if (!legalName.trim()) next.legalName = 'required for the membership roll.'
    const birthdateError = validateBirthdate()
    if (birthdateError) next.birthdate = birthdateError
    if (!street.trim()) next.street = 'required.'
    if (!city.trim()) next.city = 'required.'
    if (!state.trim()) next.state = 'required.'
    if (!/^\d{5}(-\d{4})?$/.test(zip.trim())) next.zip = 'five digits, or ZIP+4.'
    if (!phone.trim()) next.phone = 'required.'
    return next
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    // Age first: an under-13 applicant never reaches the network call below.
    if (!gateAge(birthdate)) return
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setBusy(true)
    setError(null)
    const result = await callRegisterProfile({
      handle: handle.trim(),
      legalName: legalName.trim(),
      birthdate,
      address: { street: street.trim(), city: city.trim(), state: state.trim(), zip: zip.trim() },
      phone: phone.trim(),
    })
    setBusy(false)
    if (result.ok) {
      onDone()
      return
    }
    // The server judges age in UTC and the browser judges it locally, so a
    // birthday can pass here and still be refused there. failed-precondition is
    // the server's under-13 answer; show the same welcome, not an error line.
    if (result.code === 'failed-precondition') {
      setUnderAge(true)
      return
    }
    setError(
      result.code === 'permission-denied' || result.code === 'unauthenticated'
        ? 'verify your email before applying.'
        : result.message,
    )
  }

  if (underAge)
    return (
      <UnderAgeNotice
        onBack={() => {
          setBirthdate('')
          setErrors((current) => ({ ...current, birthdate: undefined }))
          setUnderAge(false)
        }}
      />
    )

  return (
    <Card header={<span>membership.sh</span>}>
      <form
        onSubmit={submit}
        aria-label="Membership application"
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}
      >
        <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
          Apply for membership
        </span>
        <span style={{ font: 'var(--type-small)', color: 'var(--text-muted)', maxWidth: '58ch' }}>
          Your handle is the only thing other members ever see. Your legal name, address, and phone
          go to the board only — a nonprofit has to know its voting members are real, distinct
          people before an election counts.
        </span>
        <Field
          label="Handle"
          htmlFor="join-handle"
          required
          error={errors.handle}
          hint="Public to other members. 3-20 characters."
        >
          <Input
            id="join-handle"
            icon="user"
            placeholder="n0ct1s"
            value={handle}
            invalid={Boolean(errors.handle)}
            onChange={(e) => setHandle(e.target.value)}
          />
        </Field>
        <Field label="Legal name" htmlFor="join-name" required error={errors.legalName}>
          <Input
            id="join-name"
            autoComplete="name"
            value={legalName}
            invalid={Boolean(errors.legalName)}
            onChange={(e) => setLegalName(e.target.value)}
          />
        </Field>
        <Field
          label="Birthdate"
          htmlFor="join-birthdate"
          required
          error={errors.birthdate}
          hint="We check it against the membership age floor. Board-only, like your name and address."
        >
          <Input
            id="join-birthdate"
            type="date"
            autoComplete="bday"
            value={birthdate}
            invalid={Boolean(errors.birthdate)}
            onChange={(e) => {
              setBirthdate(e.target.value)
              gateAge(e.target.value)
            }}
            onBlur={(e) => gateAge(e.target.value)}
          />
        </Field>
        <Note>
          Membership has a floor of {MINIMUM_MEMBER_AGE}. A federal privacy law (COPPA) sets it, not
          us — under {MINIMUM_MEMBER_AGE} we can&apos;t keep a member record for you. You&apos;re
          welcome at every meetup either way.
        </Note>
        <Field label="Street" htmlFor="join-street" required error={errors.street}>
          <Input
            id="join-street"
            autoComplete="street-address"
            value={street}
            invalid={Boolean(errors.street)}
            onChange={(e) => setStreet(e.target.value)}
          />
        </Field>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 'var(--space-5)',
          }}
        >
          <Field label="City" htmlFor="join-city" required error={errors.city}>
            <Input
              id="join-city"
              autoComplete="address-level2"
              value={city}
              invalid={Boolean(errors.city)}
              onChange={(e) => setCity(e.target.value)}
            />
          </Field>
          <Field label="State" htmlFor="join-state" required error={errors.state}>
            <Input
              id="join-state"
              autoComplete="address-level1"
              placeholder="OH"
              value={state}
              invalid={Boolean(errors.state)}
              onChange={(e) => setState(e.target.value)}
            />
          </Field>
          <Field label="ZIP" htmlFor="join-zip" required error={errors.zip}>
            <Input
              id="join-zip"
              autoComplete="postal-code"
              placeholder="45202"
              value={zip}
              invalid={Boolean(errors.zip)}
              onChange={(e) => setZip(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Phone" htmlFor="join-phone" required error={errors.phone}>
          <Input
            id="join-phone"
            type="tel"
            icon="phone"
            autoComplete="tel"
            placeholder="513 555 0134"
            value={phone}
            invalid={Boolean(errors.phone)}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <Note>
          Under 18: bring a parent or guardian to your first meetup. That is the venue&apos;s rule
          about attending, not ours about membership. The <Link to="/faq">FAQ</Link> lists every age
          rule in one place.
        </Note>
        <Checkbox
          checked={coc}
          onChange={(e) => setCoc(e.target.checked)}
          label="I've read the code of conduct"
          description={
            <>
              Short version: don&apos;t be a jerk, don&apos;t touch what isn&apos;t yours.{' '}
              <Link to="/conduct">Read it</Link>.
            </>
          }
        />
        {error && <ErrorLine>{error}</ErrorLine>}
        <Button type="submit" block size="lg" disabled={!coc || busy}>
          Submit application
        </Button>
      </form>
    </Card>
  )
}

function SubmittedStep({ profile }: { profile: Profile | null }) {
  return (
    <Card header={<span>application.log</span>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
          <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
            Application received
          </span>
          {profile && <StatusBadge status={profile.status} />}
        </div>
        <span style={{ font: 'var(--type-small)', color: 'var(--text-muted)', maxWidth: '58ch' }}>
          A board member reviews these at the next meeting. Nothing else is needed from you, and
          nothing about this changes whether you can come to a meetup.
        </span>
        <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
          <Link to="/members">Members area</Link>
          <Link to="/schedule">Next meetup</Link>
        </div>
      </div>
    </Card>
  )
}
