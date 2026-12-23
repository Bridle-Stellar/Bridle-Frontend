import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { vi } from 'vitest'
import { WalletContext, type WalletContextValue } from '../context/walletState'

export const TEST_OWNER = 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ'
export const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015'

export function connectedWallet(overrides: Partial<WalletContextValue> = {}): WalletContextValue {
  return {
    status: 'connected',
    address: TEST_OWNER,
    network: 'TESTNET',
    networkPassphrase: TESTNET_PASSPHRASE,
    error: null,
    locked: false,
    notice: null,
    dismissNotice: vi.fn(),
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn(),
    ...overrides,
  }
}

/** Renders with a fresh React Query client (no retries), a memory router, and a fixed wallet state — no Freighter involved. */
export function renderWithProviders(
  ui: ReactElement,
  { wallet = connectedWallet(), route = '/', initialEntries }: { wallet?: WalletContextValue; route?: string; initialEntries?: string[] } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const router = createMemoryRouter([{ path: '*', element: ui }], { initialEntries: initialEntries ?? [route] })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <WalletContext.Provider value={wallet}>
        <RouterProvider router={router} />
      </WalletContext.Provider>
    </QueryClientProvider>,
  )
  return { ...result, queryClient, router, wallet }
}
