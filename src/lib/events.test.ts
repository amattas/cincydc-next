import { renderHook, waitFor } from '@testing-library/react'
import { fetchPublishedEvents, useEvents } from './events'

// No VITE_FIREBASE_API_KEY: the site must still render, so reads short-circuit.
vi.mock('./firebase', () => ({ firebaseConfigured: false, db: {} }))
// Firestore's grpc transport does not load under jsdom, and the guarded path
// must never reach it anyway.
vi.mock('firebase/firestore', () => ({}))

test('unconfigured firebase resolves to an empty schedule, not an error', async () => {
  await expect(fetchPublishedEvents()).resolves.toEqual([])

  const { result } = renderHook(() => useEvents())
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current).toEqual({ events: [], loading: false, error: null })
})
