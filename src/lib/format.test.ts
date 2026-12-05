import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatRelativeTime, shortenAddress } from './format'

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
    expect(formatRelativeTime('2026-12-01T11:55:00.000Z')).toMatch(/5 minutes ago/)
    expect(formatRelativeTime('2026-12-01T09:00:00.000Z')).toMatch(/3 hours ago/)
    expect(formatRelativeTime('2026-11-30T12:00:00.000Z')).toMatch(/yesterday/)
  })
})
