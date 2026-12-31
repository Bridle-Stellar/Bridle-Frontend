/**
 * Locale-aware date, time, and decimal number formatting backed by the `Intl` API.
 *
 * - Dates and times use `Intl.DateTimeFormat` and `Intl.RelativeTimeFormat`,
 *   defaulting to the browser/runtime locale when `locale` is omitted.
 * - Numeric grouping (`formatDecimal`) normalises values with `decimal.js` and
 *   passes exact decimal strings directly to `Intl.NumberFormat.prototype.format`
 *   so amounts are never converted to IEEE-754 floats.
 */
import Decimal from 'decimal.js'

const defaultDateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const defaultTimeFormatter = new Intl.DateTimeFormat(undefined, {
  timeStyle: 'short',
})

const utcDateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
})

const localDateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function formatTimestamp(iso: string): string {
  return dateTimeFormatter.format(new Date(iso))
}

/** Full, unambiguous timestamp in UTC (e.g. for tooltips next to relative times). */
export function formatUtcTimestamp(iso: string): string {
  return `${utcFormatter.format(new Date(iso))} UTC`
}

export function formatRelativeTime(iso: string, now: number | Date = Date.now()): string {
  const date = new Date(iso)
  const nowMs = typeof now === 'number' ? now : now.getTime()
  const diffSeconds = Math.round((date.getTime() - nowMs) / 1000)

  if (Math.abs(diffSeconds) < 60) return 'just now'

  const diffMinutes = Math.round(diffSeconds / 60)
  if (Math.abs(diffMinutes) < 60) {
    return relativeTimeFormatter.format(diffMinutes, 'minute')
  }

  const diffHours = Math.round(diffMinutes / 60)
  if (Math.abs(diffHours) < 24) {
    return relativeTimeFormatter.format(diffHours, 'hour')
  }

  const diffDays = Math.round(diffHours / 24)
  if (Math.abs(diffDays) < 7) {
    return relativeTimeFormatter.format(diffDays, 'day')
  }
  if (Math.abs(diffDays) < 30) {
    return relativeTimeFormatter.format(Math.round(diffDays / 7), 'week')
  }
  if (Math.abs(diffDays) < 365) {
    return relativeTimeFormatter.format(Math.round(diffDays / 30), 'month')
  }
  return relativeTimeFormatter.format(Math.round(diffDays / 365), 'year')
}

/** Format only the time portion of an ISO-8601 timestamp in the given (or runtime) locale. */
export function formatTimeOnly(iso: string, locale?: Intl.LocalesArgument): string {
  const formatter = locale === undefined ? defaultTimeFormatter : new Intl.DateTimeFormat(locale, { timeStyle: 'short' })
  return formatter.format(new Date(iso))
}

/**
 * Format an exact decimal value with locale-aware grouping and decimal separator.
 *
 * Uses `decimal.js` to produce an exact base-10 string and passes that string
 * directly to `Intl.NumberFormat` so values are never converted to JS floats.
 */
export function formatDecimal(value: string | Decimal, locale?: Intl.LocalesArgument): string {
  const normalized = new Decimal(value).toFixed()
  const fracPart = normalized.split('.')[1] ?? ''
  const fracDigits = Math.min(fracPart.length, 100)
  return new Intl.NumberFormat(locale, {
    useGrouping: true,
    minimumFractionDigits: fracDigits,
    maximumFractionDigits: fracDigits,
  }).format(normalized as `${number}`)
}

export function shortenAddress(address: string, lead = 5, trail = 5): string {
  const clean = stripUntrustedCharacters(address)
  if (clean.length <= lead + trail + 1) return clean
  return `${clean.slice(0, lead)}…${clean.slice(-trail)}`
}

/**
 * Returns the next UTC midnight strictly after the given instant.
 * Uses the UTC calendar date so the result is independent of the viewer's
 * timezone and of DST transitions.
 */
export function nextUtcMidnight(from: Date = new Date()): Date {
  const year = from.getUTCFullYear()
  const month = from.getUTCMonth()
  const day = from.getUTCDate()
  return new Date(Date.UTC(year, month, day + 1, 0, 0, 0, 0))
}

/**
 * Formats an instant in UTC and in the viewer's local timezone.
 * Intl.DateTimeFormat handles DST correctly for the local rendering.
 */
export function formatResetTimes(resetAt: Date): { utc: string; local: string } {
  return {
    utc: utcDateTimeFormatter.format(resetAt),
    local: localDateTimeFormatter.format(resetAt),
  }
}

/**
 * Formats the duration until `target` as an accessible, human-readable
 * countdown (e.g. "5 hours 12 minutes"). All arithmetic is done in UTC epoch
 * milliseconds.
 */
export function formatCountdown(target: Date, from: Date = new Date()): string {
  const diffMs = Math.max(0, target.getTime() - from.getTime())
  const totalMinutes = Math.floor(diffMs / 60_000)
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60

  const parts: string[] = []
  if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`)
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`)
  if (minutes > 0 || parts.length === 0) {
    parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`)
  }
  return parts.join(' ')
}