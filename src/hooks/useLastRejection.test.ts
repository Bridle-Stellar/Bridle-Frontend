import { act, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TransactionOut } from '../api/types'
import { tx } from '../test/fixtures'
import { json, mockBackend } from '../test/mockFetch'
import { advance, renderHookWithClient } from '../test/renderHookWithClient'
import { useLastRejection } from './useLastRejection'

const rejected = (id: string) => tx({ id, status: 'rejected', rejection_reason: 'daily_cap_exceeded' })
const page = (items: TransactionOut[]) => json({ items, total: items.length, limit: 1, offset: 0 })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
})

afterEach(() => {
  cleanup() // unmount while the clock is still fake
  vi.useRealTimers()
})

describe('useLastRejection', () => {
  it('asks for one rejected transaction and returns it', async () => {
    const spy = mockBackend({ '/transactions': () => page([rejected('r1')]) })
    const { result } = renderHookWithClient(() => useLastRejection())
    expect(result.current).toMatchObject({ isLoading: true, data: null })

    await advance()
    expect(result.current).toMatchObject({ isLoading: false, data: rejected('r1') })
    const query = new URL(String(spy.mock.calls[0][0])).searchParams
    expect(Object.fromEntries(query)).toEqual({ status: 'rejected', limit: '1' })
  })

  it('returns null, not undefined, when nothing was ever rejected', async () => {
    mockBackend({ '/transactions': () => page([]) })
    const { result } = renderHookWithClient(() => useLastRejection())
    await advance()
    expect(result.current).toMatchObject({ isSuccess: true, data: null })
  })

  it('keeps a failed read apart from "nothing was rejected"', async () => {
    mockBackend({ '/transactions': () => json({ detail: 'x' }, 500) })
    const { result } = renderHookWithClient(() => useLastRejection())
    await advance()
    expect(result.current).toMatchObject({ isError: true, isSuccess: false, data: null })
  })

  it('moves to a newer rejection on refetch', async () => {
    let latest = rejected('r1')
    mockBackend({ '/transactions': () => page([latest]) })
    const { result } = renderHookWithClient(() => useLastRejection())
    await advance()

    latest = rejected('r2')
    act(() => void result.current.refetch())
    await advance()
    expect(result.current.data?.id).toBe('r2')
  })

  it('leaves no timer running and sends nothing after unmount', async () => {
    const spy = mockBackend({ '/transactions': () => page([rejected('r1')]) })
    const { unmount } = renderHookWithClient(() => useLastRejection())
    await advance()
    unmount()
    expect(vi.getTimerCount()).toBe(0)
    const before = spy.mock.calls.length
    await advance(60_000)
    expect(spy).toHaveBeenCalledTimes(before)
  })
})
