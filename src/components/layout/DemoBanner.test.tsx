import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders'
import { DemoBanner } from './DemoBanner'

/**
 * The demo-mode gate lives in App, and DEMO_MODE is fixed at build time, so
 * mock the flag and load a fresh App. App brings its own providers; the wallet
 * provider is swapped for a disconnected one so Freighter is never involved.
 */
async function renderApp(demoMode: boolean) {
  vi.resetModules()
  vi.doMock('../../demo/demoMode', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../demo/demoMode')>()),
    DEMO_MODE: demoMode,
  }))
  vi.doMock('../../context/WalletContext', async () => {
    const { WalletContext } = await import('../../context/walletState')
    const { connectedWallet } = await import('../../test/renderWithProviders')
    const wallet = connectedWallet({ status: 'disconnected', address: null })
    return {
      WalletProvider: ({ children }: { children: ReactNode }) => <WalletContext.Provider value={wallet}>{children}</WalletContext.Provider>,
    }
  })
  const { App } = await import('../../App')
  render(<App />)
}

describe('DemoBanner', () => {
  it('announces that the data is demo data and nothing is real', () => {
    renderWithProviders(<DemoBanner />)

    const banner = screen.getByRole('status')
    expect(banner).toHaveTextContent('Demo data')
    expect(banner).toHaveTextContent('Not connected to a wallet, Bridle Backend, or the Stellar network.')
    expect(banner).toHaveTextContent('Nothing here is real, signed, or sent anywhere.')
  })

  it('is shown by the app in demo mode', async () => {
    await renderApp(true)

    expect(screen.getByRole('status')).toHaveTextContent('Demo data')
  })

  it('is not shown by the app outside demo mode', async () => {
    await renderApp(false)

    // Proves the app did render, so the absence below is meaningful.
    expect(screen.getByRole('button', { name: 'Connect Freighter' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
