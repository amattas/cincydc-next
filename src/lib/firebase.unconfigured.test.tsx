// Deliberately does NOT mock ./firebase: this file exists to prove the real
// module evaluates — and the app shell mounts — with zero VITE_FIREBASE_* env.
// (Regression: a top-level getAuth() once threw auth/invalid-api-key at module
// eval and white-screened every route before React mounted.)
import { render, screen } from '@testing-library/react'
import { AuthProvider } from '../components/AuthProvider'
import { useAuth } from './auth'
import * as firebase from './firebase'

// firebase/firestore alone is stubbed: its gRPC transport cannot load under
// jsdom. The unconfigured branch never calls it, which the stub also proves.
vi.mock('firebase/firestore', () => ({
  getFirestore: () => {
    throw new Error('getFirestore must not be called when unconfigured')
  },
  connectFirestoreEmulator: () => {},
}))

test('real firebase module evaluates with zero env and fails loudly only on use', () => {
  expect(firebase.firebaseConfigured).toBe(false)
  // Services must be inert stand-ins, not eager SDK instances: touching one is
  // the bug, so it throws with a pointer at the guard.
  expect(() => firebase.auth.currentUser).toThrow(/without configuration/)
  expect(() => firebase.db.type).toThrow(/without configuration/)
})

function Probe() {
  const { user, loading } = useAuth()
  return <span>{loading ? 'loading' : user ? 'signed-in' : 'signed-out'}</span>
}

test('AuthProvider settles as signed-out without config instead of subscribing', () => {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  )
  expect(screen.getByText('signed-out')).toBeInTheDocument()
})
