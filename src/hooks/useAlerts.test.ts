import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PolicyState, SpendSummary } from '../api/types'
import {
  readLastKillSwitch,
  spendDismissalKey,
  writeLastKillSwitch,
  writePerAgentThresholds,
  writeSpendThreshold,
} from '../lib/alerts'
import { DEFAULT_POLLING_INTERVAL_MS, POLICY_MIN_POLLING_INTERVAL_MS, writePollingInterval } from '../lib/polling'
import { DEST_B, policy, summary } from '../test/fixtures'
import { json, mockBackend } from '../test/mockFetch'
import { advance, renderHookWithClient } from '../test/renderHookWithClient'
import { useAlerts, usePerAgentThresholds } from './useAlerts'

const SUMMARY_POLL_MS = DEFAULT_POLLING_INTERVAL_MS
const POLICY_POLL_MS = POLICY_MIN_POLLING_INTERVAL_MS

const OWNER = policy().owner
const OTHER_OWNER = DEST_B

interface Answers {
  summary: Partial<SpendSummary> | null
  policy: Partial<PolicyState> | null
  noPolicyEndpoint: boolean
}

/** A backend whose answers a test can change between polls. null means the read fails with a 500; `noPolicyEndpoint` answers 404, as backends before 0.2 do. */
function liveBackend(initial: Partial<Answers> = {}) {
  const state: Answers = { summary: {}, policy: {}, noPolicyEndpoint: false, ...initial }
  const spy = mockBackend({
    '/transactions/summary': () => (state.summary ? json(summary(state.summary)) : json({ detail: 'x' }, 500)),
    '/policy': () => {
      if (state.noPolicyEndpoint) return json({ detail: 'Not Found' }, 404)
      return state.policy ? json(policy(state.policy)) : json({ detail: 'x' }, 500)
    },
  })
  const reads = (path: string) => spy.mock.calls.filter(([input]) => new URL(String(input)).pathname === path).length
  return { state, reads, spy }
}

async function renderAlerts() {
  const view = renderHookWithClient(() => useAlerts())
  await advance()
  return view
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup() // unmount while the clock is still fake
  vi.useRealTimers()
})

describe('useAlerts: spend crossing the threshold', () => {
  it('alerts on the poll where spend reaches the threshold, not one unit before', async () => {
    const backend = liveBackend({ summary: { total_spent: 799_999_999 } })
    const { result } = await renderAlerts()
    expect(backend.reads('/transactions/summary')).toBe(1)
    expect(result.current.spend).toBeNull()

    backend.state.summary = { total_spent: 800_000_000 }
    await advance(SUMMARY_POLL_MS)
    expect(result.current.spend).toMatchObject({ percent: 80, threshold: 80, spent: '800000000', cap: '1000000000', token: 'native' })
  })

  it('clears when a new policy day starts with nothing spent', async () => {
    const backend = liveBackend({ summary: { total_spent: 900_000_000 } })
    const { result } = await renderAlerts()
    expect(result.current.spend?.percent).toBe(90)

    backend.state.summary = { total_spent: 0, period_start: '2026-12-02T00:00:00.000Z' }
    await advance(SUMMARY_POLL_MS)
    expect(result.current.spend).toBeNull()
  })

  it('uses the threshold chosen in Settings, and follows it when it changes or is turned off', async () => {
    writeSpendThreshold(90)
    liveBackend({ summary: { total_spent: 859_999_999 } })
    const { result } = await renderAlerts()
    expect(result.current.spend).toBeNull()

    act(() => writeSpendThreshold(75))
    expect(result.current.spend).toMatchObject({ percent: 85, threshold: 75 })

    // Another tab saves a new threshold: this one only gets a storage event.
    act(() => {
      localStorage.setItem('bridle.alerts.spendThresholdPercent', '50')
      window.dispatchEvent(new StorageEvent('storage'))
    })
    expect(result.current.spend?.threshold).toBe(50)

    act(() => writeSpendThreshold(null))
    expect(result.current.spend).toBeNull()
  })

  it('reports more than 100% when the cap was lowered below what is already spent', async () => {
    liveBackend({ summary: { total_spent: 1_200_000_000 } })
    const { result } = await renderAlerts()
    expect(result.current.spend?.percent).toBe(120)
  })

  it.each([
    ['there is no cap', { total_spent: 900_000_000, cap: 0 }],
    ['spend cannot be read', null],
  ])('says nothing when %s', async (_, answer) => {
    const backend = liveBackend({ summary: answer })
    const { result } = await renderAlerts()
    expect(backend.reads('/transactions/summary')).toBe(1)
    expect(result.current.spend).toBeNull()
  })
})

describe('useAlerts: dismissing the spend alert', () => {
  it('stays dismissed for the rest of the day, also when shown again, and returns the next day', async () => {
    const backend = liveBackend({ summary: { total_spent: 850_000_000 } })
    const first = await renderAlerts()
    act(() => first.result.current.spend?.dismiss())
    expect(first.result.current.spend).toBeNull()
    // Saved in the browser, so a page reload keeps it too.
    expect(localStorage.getItem('bridle.alerts.dismissedSpend')).toBe(spendDismissalKey(summary().period_start, 80))

    backend.state.summary = { total_spent: 950_000_000 }
    await advance(SUMMARY_POLL_MS)
    expect(backend.reads('/transactions/summary')).toBe(2)
    expect(first.result.current.spend).toBeNull()
    first.unmount()

    const second = await renderAlerts()
    expect(backend.reads('/transactions/summary')).toBe(3)
    expect(second.result.current.spend).toBeNull()

    backend.state.summary = { total_spent: 850_000_000, period_start: '2026-12-02T00:00:00.000Z' }
    await advance(SUMMARY_POLL_MS)
    expect(second.result.current.spend?.percent).toBe(85)
  })

  it('only covers the threshold it was dismissed at', async () => {
    liveBackend({ summary: { total_spent: 950_000_000 } })
    const { result } = await renderAlerts()
    act(() => result.current.spend?.dismiss())
    expect(result.current.spend).toBeNull()

    act(() => writeSpendThreshold(90))
    expect(result.current.spend).toMatchObject({ percent: 95, threshold: 90 })
  })
})

describe('useAlerts: when the browser cannot save', () => {
  it('still hides a dismissed spend alert for as long as the page is open', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'QuotaExceededError')
    })
    const backend = liveBackend({ summary: { total_spent: 850_000_000 } })
    const { result } = await renderAlerts()
    act(() => result.current.spend?.dismiss())
    expect(result.current.spend).toBeNull()

    await advance(SUMMARY_POLL_MS)
    expect(backend.reads('/transactions/summary')).toBe(2)
    expect(result.current.spend).toBeNull()
  })
})

describe('useAlerts: spend per agent', () => {
  const withAgents = (...by_agent: { agent: string | null; total_spent: number }[]) => ({ by_agent }) as Partial<SpendSummary>

  it('alerts for an agent that reaches its own threshold of the daily cap, until dismissed', async () => {
    writePerAgentThresholds({ [OWNER]: 50, [OTHER_OWNER]: 50 })
    const backend = liveBackend({ summary: withAgents({ agent: OWNER, total_spent: 499_999_999 }, { agent: OTHER_OWNER, total_spent: 100 }) })
    const { result } = await renderAlerts()
    expect(result.current.perAgentSpend).toEqual([])

    backend.state.summary = withAgents({ agent: OWNER, total_spent: 500_000_000 }, { agent: OTHER_OWNER, total_spent: 100 })
    await advance(SUMMARY_POLL_MS)
    expect(result.current.perAgentSpend).toMatchObject([{ agent: OWNER, percent: 50, threshold: 50, spent: '500000000', cap: '1000000000' }])

    act(() => result.current.perAgentSpend[0].dismiss())
    expect(result.current.perAgentSpend).toEqual([])
    // It must not use up the saved dismissal of the overall alert.
    expect(localStorage.getItem('bridle.alerts.dismissedSpend')).toBeNull()
  })

  it('says nothing for an agent without a threshold, one turned off, or spend with no known agent', async () => {
    writePerAgentThresholds({ [OWNER]: null })
    liveBackend({
      summary: withAgents(
        { agent: OWNER, total_spent: 1_000_000_000 },
        { agent: OTHER_OWNER, total_spent: 1_000_000_000 },
        { agent: null, total_spent: 1_000_000_000 },
      ),
    })
    const { result } = await renderAlerts()
    expect(result.current.perAgentSpend).toEqual([])
  })
})

describe('useAlerts: emergency stop changes', () => {
  it('reports each change once, and a dismissed one stays dismissed until the next change', async () => {
    const backend = liveBackend({ policy: { kill_switch_active: false } })
    const { result } = await renderAlerts()
    expect(readLastKillSwitch(OWNER)).toBe(false)
    expect(result.current.killSwitch).toBeNull()

    backend.state.policy = { kill_switch_active: true }
    await advance(POLICY_POLL_MS)
    expect(result.current.killSwitch?.active).toBe(true)
    expect(readLastKillSwitch(OWNER)).toBe(true)

    act(() => result.current.killSwitch?.dismiss())
    expect(result.current.killSwitch).toBeNull()
    await advance(POLICY_POLL_MS)
    expect(backend.reads('/policy')).toBe(3)
    expect(result.current.killSwitch).toBeNull()

    backend.state.policy = { kill_switch_active: false }
    await advance(POLICY_POLL_MS)
    expect(result.current.killSwitch?.active).toBe(false)
  })

  it('still reports a change when another tab saw and saved it first', async () => {
    const backend = liveBackend({ policy: { kill_switch_active: false } })
    const { result } = await renderAlerts()

    writeLastKillSwitch(OWNER, true)
    backend.state.policy = { kill_switch_active: true }
    await advance(POLICY_POLL_MS)
    expect(result.current.killSwitch?.active).toBe(true)
  })

  it('reports a change made since this browser last looked', async () => {
    writeLastKillSwitch(OWNER, false)
    liveBackend({ policy: { kill_switch_active: true } })
    const { result } = await renderAlerts()
    expect(result.current.killSwitch?.active).toBe(true)
  })

  it.each([
    ['the read fails', { policy: null }],
    ['the backend has no policy endpoint', { noPolicyEndpoint: true }],
  ])('never guesses "off" when %s: no alert, and the last confirmed state is kept', async (_, broken) => {
    const backend = liveBackend({ policy: { kill_switch_active: true } })
    const { result } = await renderAlerts()

    Object.assign(backend.state, broken)
    await advance(POLICY_POLL_MS)
    expect(backend.reads('/policy')).toBe(2)
    expect(result.current.killSwitch).toBeNull()
    expect(readLastKillSwitch(OWNER)).toBe(true)

    Object.assign(backend.state, { policy: { kill_switch_active: false }, noPolicyEndpoint: false })
    await advance(POLICY_POLL_MS)
    expect(result.current.killSwitch?.active).toBe(false)
  })

  it("does not compare one owner's state with another's", async () => {
    const backend = liveBackend({ policy: { kill_switch_active: false } })
    const { result } = await renderAlerts()

    backend.state.policy = { owner: OTHER_OWNER, kill_switch_active: true }
    await advance(POLICY_POLL_MS)
    expect(readLastKillSwitch(OTHER_OWNER)).toBe(true)
    expect(result.current.killSwitch).toBeNull()
  })

  it("drops one owner's alert when the owner changes", async () => {
    const backend = liveBackend({ policy: { kill_switch_active: false } })
    const { result } = await renderAlerts()
    backend.state.policy = { kill_switch_active: true }
    await advance(POLICY_POLL_MS)
    expect(result.current.killSwitch?.active).toBe(true)

    backend.state.policy = { owner: OTHER_OWNER, kill_switch_active: false }
    await advance(POLICY_POLL_MS)
    expect(result.current.killSwitch).toBeNull()
  })

  it('compares a new owner with what this browser last saw for that owner', async () => {
    writeLastKillSwitch(OTHER_OWNER, false)
    const backend = liveBackend({ policy: { kill_switch_active: true } })
    const { result } = await renderAlerts()
    expect(result.current.killSwitch).toBeNull()

    backend.state.policy = { owner: OTHER_OWNER, kill_switch_active: true }
    await advance(POLICY_POLL_MS)
    expect(result.current.killSwitch?.active).toBe(true)
  })
})

describe('usePerAgentThresholds', () => {
  it('keeps the same value between renders, and follows a change made in Settings', () => {
    const { result, rerender } = renderHook(() => usePerAgentThresholds())
    const first = result.current
    expect(first).toEqual({})
    rerender()
    expect(result.current).toBe(first)

    act(() => writePerAgentThresholds({ [OTHER_OWNER]: 50 }))
    expect(result.current).toEqual({ [OTHER_OWNER]: 50 })
  })
})

describe('useAlerts: cleaning up', () => {
  it('polls while mounted and leaves no timer running after unmount', async () => {
    const backend = liveBackend()
    const { unmount } = await renderAlerts()
    await advance(POLICY_POLL_MS)
    expect(backend.reads('/transactions/summary')).toBeGreaterThan(1)
    expect(backend.reads('/policy')).toBeGreaterThan(1)
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    unmount()
    expect(vi.getTimerCount()).toBe(0)
    const before = backend.spy.mock.calls.length
    await advance(4 * POLICY_POLL_MS)
    expect(backend.spy).toHaveBeenCalledTimes(before)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('sends nothing more and keeps no timer when live refresh is turned off', async () => {
    writePollingInterval(false)
    const backend = liveBackend()
    await renderAlerts()
    const before = backend.spy.mock.calls.length
    await advance(4 * POLICY_POLL_MS)
    expect(backend.spy).toHaveBeenCalledTimes(before)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('removes every window listener it added', async () => {
    const added = vi.spyOn(window, 'addEventListener')
    const removed = vi.spyOn(window, 'removeEventListener')
    liveBackend()
    const { unmount } = await renderAlerts()
    expect(added.mock.calls.map(([type]) => type)).toContain('storage')

    unmount()
    expect(removed.mock.calls.map(([type]) => type).sort()).toEqual(added.mock.calls.map(([type]) => type).sort())
  })
})
