import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

// Keeps Firebase out of the render tree entirely: no init, no network, and the
// pages exercise their unconfigured/empty path. Auth resolves immediately to a
// signed-out visitor, so the guarded routes take their redirect.
vi.mock('./lib/firebase', () => ({
  firebaseConfigured: false,
  auth: {},
  db: {},
  functions: {},
  storage: {},
}))
vi.mock('firebase/auth', () => ({
  onIdTokenChanged: (_auth: unknown, next: (user: null) => void) => {
    next(null)
    return () => {}
  },
  signOut: vi.fn(),
  GithubAuthProvider: class {},
  signInWithPopup: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  sendEmailVerification: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}))
vi.mock('firebase/firestore', () => ({}))
vi.mock('firebase/functions', () => ({}))
vi.mock('firebase/storage', () => ({}))

const routes: [string, () => HTMLElement][] = [
  ['/', () => screen.getByRole('heading', { name: /def con group/i })],
  ['/schedule', () => screen.getByRole('heading', { level: 1, name: /^schedule$/i })],
  ['/conduct', () => screen.getByRole('heading', { level: 1, name: /code of conduct/i })],
  ['/faq', () => screen.getByRole('heading', { level: 1, name: /^faq$/i })],
  ['/join', () => screen.getByRole('heading', { level: 1, name: /join the chapter/i })],
  ['/signin', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  // Guarded: a signed-out visitor is redirected to the sign-in screen.
  ['/members', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  ['/members/profile', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  ['/members/elections', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  ['/members/minutes', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  ['/admin/members', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  ['/admin/elections', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  ['/admin/minutes', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  ['/admin/events', () => screen.getByRole('heading', { level: 1, name: /^sign in$/i })],
  ['/nope', () => screen.getByText(/err 404: page not found/i)],
]

test.each(routes)('renders %s inside the site chrome', (path, findDistinctive) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  expect(findDistinctive()).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: /main/i })).toBeInTheDocument()
})
