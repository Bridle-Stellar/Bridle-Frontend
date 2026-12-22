import { readFileSync } from 'node:fs'
import type { RejectionReason } from '../api/types'
import { describe, expect, it } from 'vitest'
import { DEST_A, tx } from '../test/fixtures'
import { dailyCapNeeded, fixShortcutFor, parsePolicyFix } from './blockedFix'
import type { PolicyFix } from './blockedFix'

/**
 * Every reason the backend can report, and whether a policy change exists
 * that would let a payment blocked for that reason through. Declared as a
 * full Record<RejectionReason, boolean> on purpose: when a new reason is
 * added to the enum in src/api/types.ts, typecheck fails here until this
 * table states whether owners get a fix link for it or a plain dead end.
 */
const HAS_FIX: Record<RejectionReason, boolean> = {
  daily_cap_exceeded: true,
  per_call_max_exceeded: true,
  destination_not_allowlisted: true,
  kill_switch_active: true,
  chain_authorization_denied: false,
  upstream_error: false,
}

const rejected = (reason: RejectionReason | null) => tx({ status: 'rejected', rejection_reason: reason, amount: 300_000_000 })

describe('fixShortcutFor', () => {
  // One row per rejection reason the backend reports, so a reason can never
  // regress to a wrong label, a wrong route, or a query the Policy screen
  // can't read back. `params` is the decoded query the link must carry; `fix`
  // is what the Policy screen must parse that query into.
  const fixableRows: ReadonlyArray<{ reason: RejectionReason; label: string; params: Record<string, string>; fix: PolicyFix }> = [
    { reason: 'daily_cap_exceeded', label: 'Raise daily cap', params: { fix: 'daily-cap', amount: '300000000' }, fix: { kind: 'daily-cap', amount: '300000000' } },
    { reason: 'per_call_max_exceeded', label: 'Raise per-call max', params: { fix: 'per-call-max', amount: '300000000' }, fix: { kind: 'per-call-max', amount: '300000000' } },
    { reason: 'destination_not_allowlisted', label: 'Approve this destination', params: { fix: 'allowlist', destination: DEST_A }, fix: { kind: 'allowlist', destination: DEST_A } },
    { reason: 'kill_switch_active', label: 'Review emergency stop', params: { fix: 'kill-switch' }, fix: { kind: 'kill-switch' } },
  ]

  it.each(fixableRows)('links $reason to the policy change that addresses it', ({ reason, label, params, fix }) => {
    const shortcut = fixShortcutFor(rejected(reason))
    expect(shortcut).not.toBeNull()
    expect(shortcut!.label).toBe(label)
    // The shortcut must land on the Policy route (App.tsx mounts PolicyPage
    // at path "policy"), never on a renamed or misspelled path.
    const url = new URL(shortcut!.to, 'http://localhost')
    expect(url.pathname).toBe('/policy')
    expect(Object.fromEntries(url.searchParams)).toEqual(params)
    // The query must parse back into exactly the change the link promises.
    expect(parsePolicyFix(url.searchParams)).toEqual(fix)
  })

  const deadEndRows: ReadonlyArray<{ name: string; reason: RejectionReason | null }> = [
    { name: 'a contract denial', reason: 'chain_authorization_denied' },
    { name: 'an upstream error', reason: 'upstream_error' },
    { name: 'no reason recorded', reason: null },
    // A reason code from a newer backend, which this frontend doesn't map.
    { name: 'an unmapped reason code', reason: 'insufficient_balance' as unknown as RejectionReason },
  ]

  it.each(deadEndRows)('offers no shortcut for $name', ({ reason }) => {
    expect(fixShortcutFor(rejected(reason))).toBeNull()
  })

  it('offers nothing when the payment went through', () => {
    expect(fixShortcutFor(tx({ status: 'approved' }))).toBeNull()
  })

  it('classifies every rejection reason exactly once, so a new one cannot slip past these tables', () => {
    const claimed = [
      ...fixableRows.map((row) => row.reason),
      ...deadEndRows.flatMap((row) => (row.reason === null ? [] : [row.reason])),
    ]
    // Sorted equality catches both a reason missing from both tables and a
    // reason listed twice with contradictory expectations.
    expect(claimed.sort()).toEqual([...Object.keys(HAS_FIX)].sort())
    for (const reason of Object.keys(HAS_FIX) as RejectionReason[]) {
      expect(fixableRows.some((row) => row.reason === reason)).toBe(HAS_FIX[reason])
    }
  })
})

describe('parsePolicyFix', () => {
  const parse = (query: string) => parsePolicyFix(new URLSearchParams(query))

  const readBackRows: ReadonlyArray<{ query: string; fix: PolicyFix }> = [
    { query: 'fix=daily-cap&amount=300000000', fix: { kind: 'daily-cap', amount: '300000000' } },
    { query: 'fix=per-call-max&amount=300000000', fix: { kind: 'per-call-max', amount: '300000000' } },
    { query: `fix=allowlist&destination=${DEST_A}`, fix: { kind: 'allowlist', destination: DEST_A } },
    { query: 'fix=kill-switch', fix: { kind: 'kill-switch' } },
  ]

  it.each(readBackRows)('reads back the change named by $query', ({ query, fix }) => {
    expect(parse(query)).toEqual(fix)
  })

  const malformedRows: ReadonlyArray<{ name: string; query: string }> = [
    { name: 'no query at all', query: '' },
    { name: 'a missing amount', query: 'fix=daily-cap' },
    { name: 'a zero amount', query: 'fix=daily-cap&amount=0' },
    { name: 'a fractional amount', query: 'fix=daily-cap&amount=1.5' },
    { name: 'a negative amount', query: 'fix=per-call-max&amount=-5' },
    { name: 'an exponent amount', query: 'fix=per-call-max&amount=1e9' },
    { name: 'a malformed address', query: 'fix=allowlist&destination=not-an-address' },
    { name: 'an unknown fix kind', query: 'fix=transfer-ownership' },
  ]

  it.each(malformedRows)('ignores $name instead of guessing', ({ query }) => {
    expect(parse(query)).toBeNull()
  })
})

describe('dailyCapNeeded', () => {
  it("adds the payment to today's spend exactly, beyond float precision", () => {
    expect(dailyCapNeeded('550000000', '300000000')).toBe('850000000')
    expect(dailyCapNeeded('9007199254740993', '1')).toBe('9007199254740994')
  })
})

describe('the route every shortcut targets', () => {
  it('is real: App.tsx mounts PolicyPage at path "policy"', () => {
    // The link helpers above promise "/policy?fix=...". This reads the mount
    // App.tsx actually declares, so renaming or misspelling the route breaks
    // this test in the same commit, not in a later bug report.
    const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8')
    expect(app).toMatch(/<Route\s+path="policy"\s+element=\{<PolicyPage\s*\/>\}\s*\/>/)
  })
})
