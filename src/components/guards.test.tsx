import { render, screen } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { RequireAdmin, RequireAuth, RequireMember } from './guards'

vi.mock('../lib/auth', () => ({
  useAuth: vi.fn(),
  isMemberRole: (role: string | null) => role === 'member' || role === 'admin',
}))

// The status page reads the profile; the guards only care that it renders.
vi.mock('../lib/members', () => ({
  useOwnProfile: () => ({
    profile: { handle: 'n0ct1s', status: 'pending' },
    loading: false,
    error: null,
    reload: vi.fn(),
  }),
}))

type AuthState = 'loading' | 'signed-out' | 'unverified' | 'pending' | 'member' | 'admin'
/** `nothing` = the no-flicker loading hold; `status` = the membership status page. */
type Outcome = 'render' | 'redirect' | 'status' | 'nothing'
type Guard = ComponentType<{ children?: ReactNode }>

const STATES = {
  loading: { user: null, role: null, loading: true },
  'signed-out': { user: null, role: null, loading: false },
  unverified: { user: { emailVerified: false }, role: null, loading: false },
  pending: { user: { emailVerified: true }, role: null, loading: false },
  member: { user: { emailVerified: true }, role: 'member', loading: false },
  admin: { user: { emailVerified: true }, role: 'admin', loading: false },
} as unknown as Record<AuthState, ReturnType<typeof useAuth>>

const EXPECTED: [string, Guard, Record<AuthState, Outcome>][] = [
  [
    'RequireAuth',
    RequireAuth,
    {
      loading: 'nothing',
      'signed-out': 'redirect',
      unverified: 'render',
      pending: 'render',
      member: 'render',
      admin: 'render',
    },
  ],
  [
    'RequireMember',
    RequireMember,
    {
      loading: 'nothing',
      'signed-out': 'redirect',
      unverified: 'status',
      pending: 'status',
      member: 'render',
      admin: 'render',
    },
  ],
  [
    'RequireAdmin',
    RequireAdmin,
    {
      loading: 'nothing',
      'signed-out': 'redirect',
      unverified: 'status',
      pending: 'status',
      member: 'status',
      admin: 'render',
    },
  ],
]

const MATRIX: [string, AuthState, Outcome, Guard][] = EXPECTED.flatMap(
  ([name, guard, expectations]) =>
    (Object.keys(expectations) as AuthState[]).map((state): [string, AuthState, Outcome, Guard] => [
      name,
      state,
      expectations[state],
      guard,
    ]),
)

test.each(MATRIX)('%s with a %s visitor -> %s', (_name, state, outcome, Guard) => {
  vi.mocked(useAuth).mockReturnValue(STATES[state])
  render(
    <MemoryRouter initialEntries={['/protected']}>
      <Routes>
        <Route
          path="/protected"
          element={
            <Guard>
              <p>protected content</p>
            </Guard>
          }
        />
        <Route path="/signin" element={<p>sign-in screen</p>} />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.queryByText('protected content') !== null).toBe(outcome === 'render')
  expect(screen.queryByText('sign-in screen') !== null).toBe(outcome === 'redirect')
  // The status page is the only outcome that explains itself with a heading.
  expect(screen.queryByRole('heading', { level: 1 }) !== null).toBe(outcome === 'status')
  if (outcome === 'nothing') {
    // Held, not decided — nothing about the session has resolved yet.
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  }
})
