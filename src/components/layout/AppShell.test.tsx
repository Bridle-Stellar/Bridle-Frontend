import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { shortenAddress } from '../../lib/format'
import { connectedWallet, renderWithProviders, TEST_OWNER } from '../../test/renderWithProviders'
import { AppShell } from './AppShell'

describe('AppShell', () => {
  it('renders the brand and the navigation links', () => {
    renderWithProviders(<AppShell />)
    expect(screen.getByText('Bridle')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Transactions' })).toHaveAttribute('href', '/transactions')
    expect(screen.getByRole('link', { name: 'Policy' })).toHaveAttribute('href', '/policy')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('marks the current route as active', () => {
    renderWithProviders(<AppShell />, { route: '/transactions' })
    expect(screen.getByRole('link', { name: 'Transactions' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows the connected wallet address and disconnect button', () => {
    renderWithProviders(<AppShell />)
    expect(screen.getByText(shortenAddress(TEST_OWNER))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument()
  })

  it('calls disconnect when the button is clicked', async () => {
    const user = userEvent.setup()
    const disconnect = vi.fn()
    renderWithProviders(<AppShell />, { wallet: connectedWallet({ disconnect }) })
    await user.click(screen.getByRole('button', { name: 'Disconnect' }))
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('hides the wallet info when there is no address', () => {
    renderWithProviders(<AppShell />, { wallet: connectedWallet({ address: null }) })
    expect(screen.queryByRole('button', { name: 'Disconnect' })).not.toBeInTheDocument()
  })

  it('renders the main content region', () => {
    renderWithProviders(<AppShell />)
    expect(screen.getByRole('main')).toBeInTheDocument()
  })
})
