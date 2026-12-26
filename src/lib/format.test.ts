import Decimal from 'decimal.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatRelativeTime, formatUtcTimestamp, shortenAddress } from './format'

describe('shortenAddress', () => {
  it('keeps the start and end of a long address', () => {
    expect(shortenAddress('GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO')).toBe('GA3TO…S4WSO')
    expect(shortenAddress('GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO', 6, 6)).toBe('GA3TOQ…KS4WSO')
  })

  it('leaves short strings alone', () => {
    expect(shortenAddress('GABC')).toBe('GABC')
  })
})

describe('formatRelativeTime', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('describes recent times relative to now', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T12:00:00.000Z'))
    expect(formatRelativeTime('2026-12-01T11:59:45.000Z')).toBe('just now')
    expect(formatRelativeTime('2026-12-01T11:55:00.000Z', 'en-US')).toMatch(/5 minutes ago/)
    expect(formatRelativeTime('2026-12-01T09:00:00.000Z', 'en-US')).toMatch(/3 hours ago/)
    expect(formatRelativeTime('2026-11-30T12:00:00.000Z', 'en-US')).toMatch(/yesterday/)
  })

  it('formats relative times across locales (en-US, de-DE, fr-FR)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T12:00:00.000Z'))
    const fiveMinAgo = '2026-12-01T11:55:00.000Z'
    const twoWeeksAgo = '2026-11-15T12:00:00.000Z'

    expect(formatRelativeTime(fiveMinAgo, 'en-US')).toBe(
      new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' }).format(-5, 'minute'),
    )
    expect(formatRelativeTime(fiveMinAgo, 'de-DE')).toBe(
      new Intl.RelativeTimeFormat('de-DE', { numeric: 'auto' }).format(-5, 'minute'),
    )
    expect(formatRelativeTime(fiveMinAgo, 'fr-FR')).toBe(
      new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' }).format(-5, 'minute'),
    )

    // Older than 7 days falls back to locale-formatted timestamp
    expect(formatRelativeTime(twoWeeksAgo, 'de-DE')).toBe(formatTimestamp(twoWeeksAgo, 'de-DE'))
  })
})

describe('formatTimestamp and formatTimeOnly', () => {
  const iso = '2026-12-01T15:30:00.000Z'

  it('formats timestamps and time-only values according to locale (en-US, de-DE, fr-FR)', () => {
    for (const locale of ['en-US', 'de-DE', 'fr-FR']) {
      expect(formatTimestamp(iso, locale)).toBe(
        new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)),
      )
      expect(formatTimeOnly(iso, locale)).toBe(
        new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(iso)),
      )
    }
    // Default locale (omitted) also returns non-empty strings
    expect(formatTimestamp(iso).length).toBeGreaterThan(0)
    expect(formatTimeOnly(iso).length).toBeGreaterThan(0)
  })
})

describe('formatDecimal', () => {
  it('applies locale-aware grouping and decimal separators (en-US, de-DE, fr-FR)', () => {
    expect(formatDecimal('1234567.89', 'en-US')).toBe('1,234,567.89')
    expect(formatDecimal('1234567.89', 'de-DE')).toBe('1.234.567,89')
    expect(formatDecimal('1234567.89', 'fr-FR')).toBe('1\u202f234\u202f567,89')
  })

  it('accepts Decimal instances and preserves exact precision without float rounding', () => {
    // 9007199254740993 exceeds Number.MAX_SAFE_INTEGER (9007199254740991) and would
    // round to 9007199254740992 if converted through a JS float.
    expect(formatDecimal('9007199254740993.1234567', 'en-US')).toBe('9,007,199,254,740,993.1234567')
    expect(formatDecimal(new Decimal('0.0000001'), 'de-DE')).toBe('0,0000001')
    expect(formatDecimal(new Decimal('1000000'), 'fr-FR')).toBe('1\u202f000\u202f000')
  })

  it('keeps describing older and future times relatively', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T12:00:00.000Z'))
    expect(formatRelativeTime('2026-11-20T12:00:00.000Z')).toMatch(/2 weeks ago/)
    expect(formatRelativeTime('2026-09-01T12:00:00.000Z')).toMatch(/3 months ago/)
    expect(formatRelativeTime('2024-12-01T12:00:00.000Z')).toMatch(/2 years ago/)
    expect(formatRelativeTime('2026-12-01T12:05:00.000Z')).toMatch(/in 5 minutes/)
  })

  it('accepts an explicit reference time', () => {
    expect(formatRelativeTime('2026-12-01T11:55:00.000Z', new Date('2026-12-01T12:00:00.000Z'))).toMatch(/5 minutes ago/)
  })
})

describe('formatUtcTimestamp', () => {
  it('formats the date and time in UTC regardless of local timezone', () => {
    expect(formatUtcTimestamp('2026-12-01T10:05:09.000Z')).toMatch(/Dec 1, 2026/)
    expect(formatUtcTimestamp('2026-12-01T10:05:09.000Z')).toMatch(/10:05:09 UTC/)
    expect(formatUtcTimestamp('2026-12-01T23:59:59.000Z')).toMatch(/23:59:59 UTC/)
  })
})
