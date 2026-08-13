import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { callRegisterProfile, useOwnProfile } from '../lib/members'
import type { Profile } from '../lib/types'
import Join from './Join'

vi.mock('../lib/auth', () => ({ useAuth: vi.fn(), isMemberRole: () => false }))
vi.mock('../lib/firebase', () => ({ firebaseConfigured: true, auth: {} }))
vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  sendEmailVerification: vi.fn(),
  signInWithPopup: vi.fn(),
  GithubAuthProvider: class {},
}))
vi.mock('firebase/firestore', () => ({}))
vi.mock('firebase/functions', () => ({}))
// Keeps the real handle rule in play; only the network calls are stubbed.
vi.mock('../lib/members', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/members')>()),
  useOwnProfile: vi.fn(),
  callRegisterProfile: vi.fn(),
}))

const VERIFIED = { uid: 'u1', email: 'you@example.com', emailVerified: true }

// Every age case is measured against this fixed clock, never the wall clock.
const TODAY = new Date(2026, 7, 13, 12, 0, 0)

const PROFILE: Profile = {
  handle: 'n0ct1s',
  legalName: 'Ada Lovelace',
  birthdate: '1990-12-10',
  address: { street: '1311 Vine St', city: 'Cincinnati', state: 'OH', zip: '45202' },
  phone: '513 555 0134',
  email: 'you@example.com',
  status: 'pending',
  createdAt: 1_700_000_000_000,
}

function setup(user: unknown, profile: Profile | null, { profileLoading = false } = {}) {
  vi.mocked(useAuth).mockReturnValue({
    user,
    role: null,
    loading: false,
  } as unknown as ReturnType<typeof useAuth>)
  vi.mocked(useOwnProfile).mockReturnValue({
    profile,
    loading: profileLoading,
    error: null,
    reload: vi.fn(),
  })
  render(
    <MemoryRouter>
      <Join />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  // shouldAdvanceTime keeps user-event's internal timers moving on the fake clock.
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(TODAY)
})

afterEach(() => vi.useRealTimers())

/** Fills everything except the birthdate, which each test drives itself. */
async function fillIdentity(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/handle/i), PROFILE.handle)
  await user.type(screen.getByLabelText(/legal name/i), PROFILE.legalName)
  await user.type(screen.getByLabelText(/street/i), PROFILE.address.street)
  await user.type(screen.getByLabelText(/city/i), PROFILE.address.city)
  await user.type(screen.getByLabelText(/state/i), PROFILE.address.state)
  await user.type(screen.getByLabelText(/zip/i), PROFILE.address.zip)
  await user.type(screen.getByLabelText(/phone/i), PROFILE.phone)
}

function setBirthdate(value: string) {
  fireEvent.change(screen.getByLabelText(/birthdate/i), { target: { value } })
}

const STEPS: [string, unknown, Profile | null, RegExp][] = [
  ['account', null, null, /create an account/i],
  ['verify', { ...VERIFIED, emailVerified: false }, null, /verify your email/i],
  ['profile', VERIFIED, null, /apply for membership/i],
  ['submitted', VERIFIED, PROFILE, /application received/i],
]

test.each(STEPS)('shows the %s step', (_name, user, profile, expected) => {
  setup(user, profile)
  expect(screen.getByRole('heading', { level: 1, name: /join the chapter/i })).toBeInTheDocument()
  // The panel heading and the terminal's step readout both name the step.
  expect(screen.getAllByText(expected).length).toBeGreaterThan(0)
})

test('the code-of-conduct checkbox gates the application submit', async () => {
  const user = userEvent.setup()
  vi.mocked(callRegisterProfile).mockResolvedValue({ ok: true, value: undefined })
  setup(VERIFIED, null)

  const submit = screen.getByRole('button', { name: /submit application/i })
  expect(submit).toBeDisabled()

  await fillIdentity(user)
  setBirthdate(PROFILE.birthdate)

  await user.click(screen.getByRole('checkbox'))
  expect(submit).toBeEnabled()

  await user.click(submit)
  expect(callRegisterProfile).toHaveBeenCalledWith({
    handle: PROFILE.handle,
    legalName: PROFILE.legalName,
    birthdate: PROFILE.birthdate,
    address: PROFILE.address,
    phone: PROFILE.phone,
  })
  expect(await screen.findByText(/application received/i)).toBeInTheDocument()
})

// COPPA: an under-13 birthdate has to stop the form in the browser, so the
// legal name, address and phone above it are never transmitted at all.
const AGES: [string, string, boolean][] = [
  ['exactly 13 today', '2013-08-13', true],
  ['one day short of 13', '2013-08-14', false],
  ['12 years old', '2014-03-02', false],
  ['an adult', '1990-12-10', true],
]

test.each(AGES)('birthdate %s: submits = %s', async (_name, birthdate, allowed) => {
  const user = userEvent.setup()
  vi.mocked(callRegisterProfile).mockResolvedValue({ ok: true, value: undefined })
  setup(VERIFIED, null)

  await fillIdentity(user)
  setBirthdate(birthdate)

  if (!allowed) {
    // The notice replaces the form the moment the date is entered — before the
    // submit button is ever reachable.
    expect(callRegisterProfile).not.toHaveBeenCalled()
    expect(screen.getByText(/welcome at every meetup/i)).toBeInTheDocument()
    expect(screen.getByText(/coppa/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /submit application/i })).not.toBeInTheDocument()
    return
  }

  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /submit application/i }))
  expect(callRegisterProfile).toHaveBeenCalledWith(expect.objectContaining({ birthdate }))
})

// The browser judges age locally and the server judges it in UTC, so a date can
// clear the client gate and still be refused. Same outcome, so same screen.
test('a server-side age refusal shows the welcome notice, not an error line', async () => {
  const user = userEvent.setup()
  vi.mocked(callRegisterProfile).mockResolvedValue({
    ok: false,
    code: 'failed-precondition',
    message: 'Membership starts at 13.',
  })
  setup(VERIFIED, null)

  await fillIdentity(user)
  setBirthdate('2013-08-13')
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /submit application/i }))

  expect(await screen.findByText(/welcome at every meetup/i)).toBeInTheDocument()
  expect(screen.queryByText(/not allowed in the current state/i)).toBeNull()
})

test('a missing birthdate blocks the submit with a field message', async () => {
  const user = userEvent.setup()
  setup(VERIFIED, null)

  await fillIdentity(user)
  setBirthdate('not-a-date') // jsdom sanitizes a bad date input value to ''

  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /submit application/i }))

  expect(callRegisterProfile).not.toHaveBeenCalled()
  expect(
    screen.getByText(/required — membership has an age floor|real calendar date/i),
  ).toBeInTheDocument()
})

test('rejects a handle that breaks the character rule', async () => {
  const user = userEvent.setup()
  setup(VERIFIED, null)

  await user.type(screen.getByLabelText(/handle/i), 'no spaces here')
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /submit application/i }))

  expect(callRegisterProfile).not.toHaveBeenCalled()
  expect(screen.getByText(/3 to 20 characters/i)).toBeInTheDocument()
})
