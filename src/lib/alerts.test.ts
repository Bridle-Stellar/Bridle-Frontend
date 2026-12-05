import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SPEND_THRESHOLD,
  dismissSpendAlert,
  isSpendAlertDismissed,
  percentOfCap,
  readLastKillSwitch,
  readSpendThreshold,
  spendDismissalKey,
  spendThresholdReached,
  writeLastKillSwitch,
  writeSpendThreshold,
} from './alerts'

describe('spend threshold setting', () => {
  it('defaults to 80% and round-trips a chosen value or off', () => {
    expect(readSpendThreshold()).toBe(DEFAULT_SPEND_THRESHOLD)
    writeSpendThreshold(90)
    expect(readSpendThreshold()).toBe(90)
    writeSpendThreshold(null)
    expect(readSpendThreshold()).toBeNull()
  })

  it('falls back to the default for a corrupted value', () => {
    for (const bad of ['0', '101', '12.5', 'lots', '']) {
      localStorage.setItem('bridle.alerts.spendThresholdPercent', bad)
      expect(readSpendThreshold()).toBe(DEFAULT_SPEND_THRESHOLD)
    }
  })

  it('works when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('SecurityError')
      },
    } as unknown as Storage
    expect(readSpendThreshold(blocked)).toBe(DEFAULT_SPEND_THRESHOLD)
    expect(() => writeSpendThreshold(50, blocked)).not.toThrow()
  })
})

describe('spendThresholdReached', () => {
  it('compares exactly, so 79.99% does not trip an 80% alert', () => {
    expect(spendThresholdReached(799_900_000, 1_000_000_000, 80)).toBe(false)
    expect(spendThresholdReached(800_000_000, 1_000_000_000, 80)).toBe(true)
    expect(spendThresholdReached('7999999999999999', '10000000000000000', 80)).toBe(false)
  })

  it('never fires when off or when there is no cap', () => {
    expect(spendThresholdReached(900, 1000, null)).toBe(false)
    expect(spendThresholdReached(900, 0, 80)).toBe(false)
  })
})

describe('percentOfCap', () => {
  it('rounds down and handles a zero cap', () => {
    expect(percentOfCap(799_999_999, 1_000_000_000)).toBe(79)
    expect(percentOfCap(1_200_000_000, 1_000_000_000)).toBe(120)
    expect(percentOfCap(5, 0)).toBeNull()
  })
})

describe('dismissals and last-seen kill switch', () => {
  it('remembers a dismissal for one day and threshold only', () => {
    const today = spendDismissalKey('2026-12-05T00:00:00Z', 80)
    dismissSpendAlert(today)
    expect(isSpendAlertDismissed(today)).toBe(true)
    expect(isSpendAlertDismissed(spendDismissalKey('2026-12-06T00:00:00Z', 80))).toBe(false)
    expect(isSpendAlertDismissed(spendDismissalKey('2026-12-05T00:00:00Z', 90))).toBe(false)
  })

  it('stores the kill-switch state per owner', () => {
    expect(readLastKillSwitch('GOWNER1')).toBeNull()
    writeLastKillSwitch('GOWNER1', true)
    writeLastKillSwitch('GOWNER2', false)
    expect(readLastKillSwitch('GOWNER1')).toBe(true)
    expect(readLastKillSwitch('GOWNER2')).toBe(false)
  })
})
