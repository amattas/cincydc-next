import { initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions'
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage'

// The public site has to render with zero env (local checkout, preview builds).
// Callers use this to skip Firebase reads instead of surfacing an error.
export const firebaseConfigured = Boolean(import.meta.env.VITE_FIREBASE_API_KEY)

// getAuth() asserts on the API key at call time, so none of the services may be
// created eagerly when config is absent — module evaluation would throw and
// white-screen the whole SPA. Unconfigured builds get proxies that fail loudly
// at the first *use* instead, which only guarded code paths can reach.
function unconfigured<T extends object>(service: string): T {
  return new Proxy({} as T, {
    get(_target, prop) {
      if (typeof prop === 'symbol') return undefined
      throw new Error(
        `firebase ${service} used without configuration — set VITE_FIREBASE_* (see env.example) ` +
          `or guard the call with firebaseConfigured`,
      )
    },
  })
}

const app: FirebaseApp | null = firebaseConfigured
  ? initializeApp({
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    })
  : null

export const auth: Auth = app ? getAuth(app) : unconfigured<Auth>('auth')
export const db: Firestore = app ? getFirestore(app) : unconfigured<Firestore>('firestore')
export const functions: Functions = app ? getFunctions(app) : unconfigured<Functions>('functions')
export const storage: FirebaseStorage = app
  ? getStorage(app)
  : unconfigured<FirebaseStorage>('storage')

if (app && import.meta.env.VITE_USE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8081)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
  connectStorageEmulator(storage, '127.0.0.1', 9199)
}
