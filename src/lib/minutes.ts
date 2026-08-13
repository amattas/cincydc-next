// Meeting minutes: a Firestore doc per meeting, with an optional PDF in Storage
// under /minutes/{filename}. Storage rules only accept application/pdf under 20MB
// with a conservative filename, so the same limits are enforced here before the
// upload starts — a rejected write is a worse error message than a caught one.

import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query } from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { db, storage } from './firebase'
import { attempt, fail, type Result } from './service'
import type { Minutes } from './types'

export type { Result } from './service'

export interface MinutesRecord extends Minutes {
  id: string
}

/** Filenames the Storage rules accept, verbatim. */
export const MINUTES_FILENAME_PATTERN = /^[A-Za-z0-9_.-]+\.pdf$/
export const MINUTES_MAX_BYTES = 20 * 1024 * 1024
export const MINUTES_MAX_FILENAME = 128

export function isValidMinutesFilename(name: string): boolean {
  return name.length <= MINUTES_MAX_FILENAME && MINUTES_FILENAME_PATTERN.test(name)
}

const MINUTES = 'minutes'

/** Newest meeting first. */
export function listMinutes(): Promise<Result<MinutesRecord[]>> {
  return attempt(async () => {
    const snapshot = await getDocs(query(collection(db, MINUTES), orderBy('meetingDate', 'desc')))
    return snapshot.docs.map((entry) => ({ id: entry.id, ...(entry.data() as Minutes) }))
  })
}

export interface MinutesInput {
  title: string
  meetingDate: number
  body?: string
  storagePath?: string
}

export function createMinutes(input: MinutesInput): Promise<Result<string>> {
  return attempt(async () => {
    const created = await addDoc(collection(db, MINUTES), {
      title: input.title,
      meetingDate: input.meetingDate,
      ...(input.body ? { body: input.body } : {}),
      ...(input.storagePath ? { storagePath: input.storagePath } : {}),
      createdAt: Date.now(),
    })
    return created.id
  })
}

/** Uploads the PDF and returns its storage path. Validated before any network call. */
export function uploadMinutesPdf(file: File): Promise<Result<string>> {
  if (!isValidMinutesFilename(file.name)) return Promise.resolve(fail<string>('invalid-argument'))
  if (file.type !== 'application/pdf') return Promise.resolve(fail<string>('invalid-argument'))
  if (file.size >= MINUTES_MAX_BYTES) return Promise.resolve(fail<string>('invalid-argument'))
  const path = `minutes/${file.name}`
  return attempt(async () => {
    await uploadBytes(ref(storage, path), file, { contentType: 'application/pdf' })
    return path
  })
}

export function getMinutesPdfUrl(storagePath: string): Promise<Result<string>> {
  return attempt(() => getDownloadURL(ref(storage, storagePath)))
}

export function deleteMinutes(id: string): Promise<Result<void>> {
  return attempt(async () => {
    await deleteDoc(doc(db, MINUTES, id))
  })
}
