import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Link, Route, Routes } from 'react-router-dom'
import { mockBackend } from '../../test/mockFetch'
import { connectedWallet, renderWithProviders } from '../../test/renderWithProviders'
import { AppShell } from './AppShell'

function renderShell(wallet = connectedWallet()) {
  mockBackend({})
  return renderWithProviders(
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Link to="/policy">Set up policy</Link>} />
        <Route path="policy" element={<p>Policy page</p>} />
      </Route>
    </Routes>,
    { wallet },
  )
}

describe('AppShell focus', () => {
  it('offers a skip link first, which moves focus to the main content', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.tab()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('moves focus to the main content when the link used disappears with its page', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('link', { name: 'Set up policy' }))
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('leaves focus on a navigation link, which stays on screen', async () => {
    const user = userEvent.setup()
    renderShell()
    const policy = screen.getByRole('link', { name: 'Policy' })
    await user.click(policy)
    expect(policy).toHaveFocus()
  })

  it('keeps focus in the page after a wallet notice is dismissed', async () => {
    const user = userEvent.setup()
    renderShell(connectedWallet({ notice: 'Freighter switched to a different account.' }))
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.getByRole('main')).toHaveFocus()
  })
})
