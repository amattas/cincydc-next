// datetime-local inputs speak local wall-clock strings; every timestamp we store
// is epoch millis. These are the only two places that conversion happens.

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Epoch millis -> "2026-08-20T19:00" in the viewer's local zone. */
export function toLocalInput(millis: number | null | undefined): string {
  if (millis == null || Number.isNaN(millis)) return ''
  const date = new Date(millis)
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  )
}

/** Epoch millis -> "2026-08-20" in the viewer's local zone, for `type="date"`. */
export function toDateInput(millis: number | null | undefined): string {
  if (millis == null || Number.isNaN(millis)) return ''
  const date = new Date(millis)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Year/month/day as written on a calendar. Month is 1-based, like the string. */
export interface DateParts {
  year: number
  month: number
  day: number
}

/**
 * "2026-08-20" -> its calendar parts, or null when the string is not a real date.
 * Rejects rollovers ("2026-02-31"), which the Date constructor silently accepts.
 */
export function parseDateInput(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const probe = new Date(year, month - 1, day)
  if (probe.getFullYear() !== year || probe.getMonth() !== month - 1 || probe.getDate() !== day) {
    return null
  }
  return { year, month, day }
}

/**
 * "2026-08-20" -> local midnight in epoch millis. Date-only strings parse as UTC,
 * which drags a meeting into the previous day west of Greenwich, so build it by hand.
 */
export function fromDateInput(value: string): number | null {
  const parts = parseDateInput(value)
  if (!parts) return null
  return new Date(parts.year, parts.month - 1, parts.day).getTime()
}

/**
 * Whole years between a "YYYY-MM-DD" birthdate and `on` (default: now), or null
 * when the birthdate is not a real calendar date. Compared field by field rather
 * than by subtracting instants: an age is a calendar fact, and millisecond math
 * across a DST edge or a time zone can hand back a birthday a day early.
 * Dates in the future come back negative.
 */
export function ageInYears(birthdate: string, on: Date = new Date()): number | null {
  const parts = parseDateInput(birthdate)
  if (!parts) return null
  const today = { year: on.getFullYear(), month: on.getMonth() + 1, day: on.getDate() }
  const beforeBirthday =
    today.month < parts.month || (today.month === parts.month && today.day < parts.day)
  return today.year - parts.year - (beforeBirthday ? 1 : 0)
}

/** "2026-08-20T19:00" (local) -> epoch millis, or null when empty/unparseable. */
export function fromLocalInput(value: string): number | null {
  if (!value) return null
  const millis = new Date(value).getTime()
  return Number.isNaN(millis) ? null : millis
}
