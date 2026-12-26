import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { connectedWallet, renderWithProviders } from '../../test/renderWithProviders'
import { WalletNotices } from './WalletNotices'

describe('WalletNotices', () => {
  it('renders nothing in the normal state', () => {
    const { container } = renderWithProviders(<WalletNotices />)
    expect(container).toBeEmptyDOMElement()
  })

  it('explains a locked wallet and what to do', () => {
    renderWithProviders(<WalletNotices />, { wallet: connectedWallet({ locked: true }) })
    expect(screen.getByText('Freighter is locked')).toBeInTheDocument()
    expect(screen.getByText(/open the Freighter extension and unlock it/)).toBeInTheDocument()
  })

  it('shows an account-change notice that can be dismissed', async () => {
    const user = userEvent.setup()
    const wallet = connectedWallet({ notice: 'Freighter switched to a different account.' })
    renderWithProviders(<WalletNotices />, { wallet })
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(wallet.dismissNotice).toHaveBeenCalled()
  })

  it('shows an idle timeout warning with Stay connected and Disconnect actions', async () => {
    const user = userEvent.setup()
    const wallet = connectedWallet({ idleWarningSeconds: 45 })
    renderWithProviders(<WalletNotices />, { wallet })
    expect(screen.getByText('Session timing out soon')).toBeInTheDocument()
    expect(screen.getByText(/45s due to inactivity/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stay connected' }))
    expect(wallet.stayConnected).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Disconnect' }))
    expect(wallet.disconnect).toHaveBeenCalled()
  })
})
