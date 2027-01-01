const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function toUtc(date: string): Date {
  const [, year, month, day] = DATE_PATTERN.exec(date) ?? []
  const result = new Date(0)
  result.setUTCFullYear(Number(year), Number(month) - 1, Number(day))
  return result
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false
  return toUtc(value).toISOString().slice(0, 10) === value
}

/** Rechnet in UTC, damit Zeitumstellungen keine Kalendertage verschieben. */
export function addDays(date: string, days: number): string {
  const result = toUtc(date)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

/** Anzahl Kalendertage von `from` bis `to` (negativ, wenn `to` früher liegt). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000)
}

export function todayLocal(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

export function isCalendarMonth(value: unknown): value is string {
  return typeof value === 'string' && MONTH_PATTERN.test(value)
}

export function addMonths(month: string, offset: number): string {
  const result = toUtc(`${month}-01`)
  result.setUTCMonth(result.getUTCMonth() + offset)
  return result.toISOString().slice(0, 7)
}

/** 0 = Montag … 6 = Sonntag. */
export function weekdayIndex(date: string): number {
  return (toUtc(date).getUTCDay() + 6) % 7
}

/** Alle Tage des Monats, ergänzt zu vollen Wochen von Montag bis Sonntag. */
export function monthGrid(month: string): string[][] {
  const first = `${month}-01`
  const last = addDays(`${addMonths(month, 1)}-01`, -1)
  const end = addDays(last, 6 - weekdayIndex(last))
  const weeks: string[][] = []
  for (let monday = addDays(first, -weekdayIndex(first)); monday <= end; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, offset) => addDays(monday, offset)))
  }
  return weeks
}

export function formatMonth(month: string): string {
  return new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(toUtc(`${month}-01`))
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' }).format(toUtc(date))
}

export function formatShortDate(date: string): string {
  return new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' })
    .format(toUtc(date))
}

export function formatTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' }).format(new Date(timestamp))
}
