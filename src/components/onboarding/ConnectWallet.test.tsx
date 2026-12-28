import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { connectedWallet, renderWithProviders } from '../../test/renderWithProviders'
import { ConnectWallet } from './ConnectWallet'

describe('ConnectWallet', () => {
  it('offers to connect and names the network', () => {
    renderWithProviders(<ConnectWallet />, { wallet: connectedWallet({ status: 'disconnected', address: null }) })
    expect(screen.getByRole('button', { name: 'Connect Freighter' })).toBeEnabled()
    expect(screen.getByText('TESTNET')).toBeInTheDocument()
  })

  it('explains a missing Freighter with an install link instead of a dead button', () => {
    renderWithProviders(<ConnectWallet />, { wallet: connectedWallet({ status: 'not-installed', address: null }) })
    expect(screen.getByText("Freighter isn't installed")).toBeInTheDocument()
    const installLink = screen.getByRole('link', { name: 'Install Freighter →' })
    expect(installLink).toHaveAttribute('href', 'https://www.freighter.app/')
    expect(installLink).toHaveAttribute('target', '_blank')
    expect(installLink).toHaveAttribute('rel', 'noopener noreferrer')
    expect(installLink).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(screen.queryByRole('button', { name: 'Connect Freighter' })).not.toBeInTheDocument()
  })

  it('shows the plain-language connect error', () => {
    renderWithProviders(<ConnectWallet />, {
      wallet: connectedWallet({ status: 'disconnected', address: null, error: 'You declined the request in Freighter. Nothing was changed.' }),
    })
    expect(screen.getByText('You declined the request in Freighter. Nothing was changed.')).toBeInTheDocument()
  })
})
