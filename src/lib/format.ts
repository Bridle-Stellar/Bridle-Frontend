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

/** Format an ISO-8601 timestamp using medium date + short time in the given (or runtime) locale. */
export function formatTimestamp(iso: string, locale?: Intl.LocalesArgument): string {
  const formatter =
    locale === undefined
      ? defaultDateTimeFormatter
      : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
  return formatter.format(new Date(iso))
}

/** Format an ISO-8601 timestamp relative to now (falling back to `formatTimestamp` after 7 days). */
export function formatRelativeTime(iso: string, locale?: Intl.LocalesArgument): string {
  const date = new Date(iso)
  const diffMs = date.getTime() - Date.now()
  const diffMinutes = Math.round(diffMs / 60_000)

  if (Math.abs(diffMinutes) < 1) return 'just now'
  if (Math.abs(diffMinutes) < 60) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(diffMinutes, 'minute')
  }
  const diffHours = Math.round(diffMinutes / 60)
  if (Math.abs(diffHours) < 24) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(diffHours, 'hour')
  }
  const diffDays = Math.round(diffHours / 24)
  if (Math.abs(diffDays) < 7) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(diffDays, 'day')
  }
  return formatTimestamp(iso, locale)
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
  if (address.length <= lead + trail + 1) return address
  return `${address.slice(0, lead)}…${address.slice(-trail)}`
}
