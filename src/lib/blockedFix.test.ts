import type { TransactionOut } from '../api/types'
import { describe, expect, it } from 'vitest'
import { DEST_A, tx } from '../test/fixtures'
import { dailyCapNeeded, fixShortcutFor, parsePolicyFix } from './blockedFix'

const rejected = (reason: TransactionOut['rejection_reason']) => tx({ status: 'rejected', rejection_reason: reason, amount: 300_000_000 })

describe('fixShortcutFor', () => {
  it('links each fixable rejection to the policy change that addresses it', () => {
    expect(fixShortcutFor(rejected('daily_cap_exceeded'))).toEqual({ label: 'Raise daily cap', to: '/policy?fix=daily-cap&amount=300000000' })
    expect(fixShortcutFor(rejected('per_call_max_exceeded'))).toEqual({ label: 'Raise per-call max', to: '/policy?fix=per-call-max&amount=300000000' })
    expect(fixShortcutFor(rejected('destination_not_allowlisted'))).toEqual({
      label: 'Approve this destination',
      to: `/policy?fix=allowlist&destination=${DEST_A}`,
    })
    expect(fixShortcutFor(rejected('kill_switch_active'))).toEqual({ label: 'Review emergency stop', to: '/policy?fix=kill-switch' })
  })

  it('offers nothing when no policy change would help, or the payment went through', () => {
    expect(fixShortcutFor(rejected('chain_authorization_denied'))).toBeNull()
    expect(fixShortcutFor(rejected('upstream_error'))).toBeNull()
    expect(fixShortcutFor(rejected(null))).toBeNull()
    expect(fixShortcutFor(tx({ status: 'approved' }))).toBeNull()
  })
})

describe('parsePolicyFix', () => {
  const parse = (query: string) => parsePolicyFix(new URLSearchParams(query))

  it('round-trips every shortcut', () => {
    for (const reason of ['daily_cap_exceeded', 'per_call_max_exceeded', 'destination_not_allowlisted', 'kill_switch_active'] as const) {
      const shortcut = fixShortcutFor(rejected(reason))!
      expect(parse(shortcut.to.split('?')[1])).not.toBeNull()
    }
    expect(parse('fix=daily-cap&amount=300000000')).toEqual({ kind: 'daily-cap', amount: '300000000' })
    expect(parse(`fix=allowlist&destination=${DEST_A}`)).toEqual({ kind: 'allowlist', destination: DEST_A })
  })

  it('ignores anything malformed instead of guessing', () => {
    expect(parse('')).toBeNull()
    expect(parse('fix=daily-cap')).toBeNull()
    expect(parse('fix=daily-cap&amount=0')).toBeNull()
    expect(parse('fix=daily-cap&amount=1.5')).toBeNull()
    expect(parse('fix=per-call-max&amount=-5')).toBeNull()
    expect(parse('fix=per-call-max&amount=1e9')).toBeNull()
    expect(parse('fix=allowlist&destination=not-an-address')).toBeNull()
    expect(parse('fix=transfer-ownership')).toBeNull()
  })
})

describe('dailyCapNeeded', () => {
  it("adds the payment to today's spend exactly, beyond float precision", () => {
    expect(dailyCapNeeded('550000000', '300000000')).toBe('850000000')
    expect(dailyCapNeeded('9007199254740993', '1')).toBe('9007199254740994')
  })
})
