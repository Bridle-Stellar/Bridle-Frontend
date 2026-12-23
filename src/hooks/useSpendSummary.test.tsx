import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { queryKeys } from '../api/queryKeys'
import { summary } from '../test/fixtures'
import { json, mockBackend } from '../test/mockFetch'
import { useSpendSummary } from './useSpendSummary'

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

function createClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

describe('useSpendSummary', () => {
  it('loads the summary and caches it under the spend summary query key', async () => {
    let respond!: (response: Response) => void
    const response = new Promise<Response>((resolve) => {
      respond = resolve
    })
    const fetchSpy = mockBackend({ '/transactions/summary': () => response })
    const client = createClient()
    const { result } = renderHook(() => useSpendSummary(), { wrapper: createWrapper(client) })

    expect(result.current.isPending).toBe(true)
    respond(json(summary()))

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(summary())
    expect(client.getQueryData(queryKeys.spendSummary)).toEqual(summary())
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(String(fetchSpy.mock.calls[0][0])).toMatch(/\/transactions\/summary$/)
  })

  it('exposes backend errors instead of caching a successful value', async () => {
    const fetchSpy = mockBackend({
      '/transactions/summary': () => json({ detail: 'Unavailable' }, 502),
    })
    const client = createClient()
    const { result } = renderHook(() => useSpendSummary(), { wrapper: createWrapper(client) })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({ name: 'ApiError', status: 502 })
    expect(client.getQueryData(queryKeys.spendSummary)).toBeUndefined()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(String(fetchSpy.mock.calls[0][0])).toMatch(/\/transactions\/summary$/)
  })
})
