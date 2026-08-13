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

/**
 * "2026-08-20" -> local midnight in epoch millis. Date-only strings parse as UTC,
 * which drags a meeting into the previous day west of Greenwich, so build it by hand.
 */
export function fromDateInput(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime()
}

/** "2026-08-20T19:00" (local) -> epoch millis, or null when empty/unparseable. */
export function fromLocalInput(value: string): number | null {
  if (!value) return null
  const millis = new Date(value).getTime()
  return Number.isNaN(millis) ? null : millis
}
