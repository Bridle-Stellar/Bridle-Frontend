import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { queryKeys } from '../api/queryKeys'
import type { StatsParams, StatsResponse } from '../api/types'
import { json, mockBackend } from '../test/mockFetch'
import { useStats } from './useStats'

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

function createClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

const params: StatsParams = {
  start_date: '2026-12-01',
  end_date: '2026-12-02',
  bucket: 'day',
}

const stats: StatsResponse = {
  by_destination: [{ destination: 'GDESTINATION', total_spent: 125_000_000, payment_count: 2 }],
  over_time: [{ period_start: '2026-12-01T00:00:00.000Z', approved_count: 2, rejected_count: 1, approved_amount: 125_000_000 }],
}

describe('useStats', () => {
  it('loads stats with the requested filters and caches them under the parameterized query key', async () => {
    let respond!: (response: Response) => void
    const response = new Promise<Response>((resolve) => {
      respond = resolve
    })
    const fetchSpy = mockBackend({ '/transactions/stats': () => response })
    const client = createClient()
    const { result } = renderHook(() => useStats(params), { wrapper: createWrapper(client) })

    expect(result.current.isPending).toBe(true)
    respond(json(stats))

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(stats)
    expect(client.getQueryData(queryKeys.stats(params))).toEqual(stats)

    const requestUrl = new URL(String(fetchSpy.mock.calls[0][0]))
    expect(requestUrl.pathname).toBe('/transactions/stats')
    expect(Object.fromEntries(requestUrl.searchParams)).toEqual(params)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('exposes backend errors instead of caching a successful value', async () => {
    const fetchSpy = mockBackend({ '/transactions/stats': () => json({ detail: 'Unavailable' }, 502) })
    const client = createClient()
    const { result } = renderHook(() => useStats(params), { wrapper: createWrapper(client) })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({ name: 'ApiError', status: 502 })
    expect(client.getQueryData(queryKeys.stats(params))).toBeUndefined()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(new URL(String(fetchSpy.mock.calls[0][0])).pathname).toBe('/transactions/stats')
  })
})
