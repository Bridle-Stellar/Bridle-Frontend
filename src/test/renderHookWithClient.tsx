import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

/**
 * Renders one data hook with a fresh React Query client (no retries).
 * `gcTime: Infinity` turns off React Query's own cache-cleanup timer, so the
 * only timers a test can count are the ones the hook keeps running.
 */
export function renderHookWithClient<T>(hook: () => T) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  return renderHook(hook, {
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  })
}

/**
 * Moves a fake clock forward by `ms`, then by 1 ms more. React Query hands an
 * answer to the hook through a zero-delay timer, and the fake clock counts one
 * set during a tick as 1 ms, so without the extra step the answer to a poll
 * that is due exactly at `ms` would not be visible yet.
 */
export async function advance(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
    await vi.advanceTimersByTimeAsync(1)
  })
}
