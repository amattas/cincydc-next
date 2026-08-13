import { render, screen } from '@testing-library/react'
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

const PROFILE: Profile = {
  handle: 'n0ct1s',
  legalName: 'Ada Lovelace',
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

beforeEach(() => vi.clearAllMocks())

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

  await user.type(screen.getByLabelText(/handle/i), PROFILE.handle)
  await user.type(screen.getByLabelText(/legal name/i), PROFILE.legalName)
  await user.type(screen.getByLabelText(/street/i), PROFILE.address.street)
  await user.type(screen.getByLabelText(/city/i), PROFILE.address.city)
  await user.type(screen.getByLabelText(/state/i), PROFILE.address.state)
  await user.type(screen.getByLabelText(/zip/i), PROFILE.address.zip)
  await user.type(screen.getByLabelText(/phone/i), PROFILE.phone)

  await user.click(screen.getByRole('checkbox'))
  expect(submit).toBeEnabled()

  await user.click(submit)
  expect(callRegisterProfile).toHaveBeenCalledWith({
    handle: PROFILE.handle,
    legalName: PROFILE.legalName,
    address: PROFILE.address,
    phone: PROFILE.phone,
  })
  expect(await screen.findByText(/application received/i)).toBeInTheDocument()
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
