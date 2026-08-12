import { collection, getDocs, orderBy, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db, firebaseConfigured } from './firebase'
import type { ChapterEvent } from './types'

export interface PublishedEvent extends ChapterEvent {
  id: string
}

/**
 * Published events, soonest first. Resolves empty when Firebase has no config,
 * so the public site renders its empty state instead of failing.
 */
export async function fetchPublishedEvents(): Promise<PublishedEvent[]> {
  if (!firebaseConfigured) return []
  const snapshot = await getDocs(
    query(collection(db, 'events'), where('status', '==', 'published'), orderBy('startsAt')),
  )
  return snapshot.docs.map((doc) => ({ id: doc.id, ...(doc.data() as ChapterEvent) }))
}

export interface EventsState {
  events: PublishedEvent[]
  loading: boolean
  error: Error | null
}

export function useEvents(): EventsState {
  const [state, setState] = useState<EventsState>({
    events: [],
    loading: firebaseConfigured,
    error: null,
  })

  useEffect(() => {
    if (!firebaseConfigured) return
    let live = true
    fetchPublishedEvents()
      .then((events) => {
        if (live) setState({ events, loading: false, error: null })
      })
      .catch((cause: unknown) => {
        if (live) {
          setState({
            events: [],
            loading: false,
            error: cause instanceof Error ? cause : new Error(String(cause)),
          })
        }
      })
    return () => {
      live = false
    }
  }, [])

  return state
}

export function splitEvents(events: PublishedEvent[], now = Date.now()) {
  return {
    upcoming: events.filter((e) => e.startsAt >= now),
    // Most recent first — the archive reads backwards.
    past: events.filter((e) => e.startsAt < now).reverse(),
  }
}

const DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})

const TIME = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** "Thu, Aug 20" */
export function formatEventDate(startsAt: number): string {
  return DATE.format(new Date(startsAt))
}

/** 24-hour, always: "19:00" */
export function formatEventTime(startsAt: number): string {
  return TIME.format(new Date(startsAt))
}

export function isToday(startsAt: number, now = Date.now()): boolean {
  const a = new Date(startsAt)
  const b = new Date(now)
  return a.toDateString() === b.toDateString()
}
