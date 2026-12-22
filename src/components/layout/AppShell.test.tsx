import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders'
import { AppShell } from './AppShell'

function AppShellRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<><h1 tabIndex={-1}>Overview</h1><Link to="/onboarding">Onboarding</Link></>} />
        <Route path="transactions" element={<h1 tabIndex={-1}>Transaction history</h1>} />
        <Route path="policy" element={<h1 tabIndex={-1}>Policy</h1>} />
        <Route path="settings" element={<h1 tabIndex={-1}>Settings</h1>} />
        <Route path="onboarding" element={<h1 tabIndex={-1}>Set up policy</h1>} />
      </Route>
    </Routes>
  )
}

describe('AppShell route navigation', () => {
  it('sets a unique title and focuses the main heading on each route', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppShellRoutes />)

    const routes = [
      { link: 'Transactions', title: 'Transaction history | Bridle', heading: 'Transaction history' },
      { link: 'Policy', title: 'Policy | Bridle', heading: 'Policy' },
      { link: 'Settings', title: 'Settings | Bridle', heading: 'Settings' },
      { link: 'Overview', title: 'Overview | Bridle', heading: 'Overview' },
    ]
    const titles = new Set(['Overview | Bridle'])

    expect(document.title).toBe('Overview | Bridle')
    expect(screen.getByRole('heading', { name: 'Overview' })).toHaveFocus()

    for (const route of routes) {
      await user.click(screen.getByRole('link', { name: route.link }))
      expect(document.title).toBe(route.title)
      expect(screen.getByRole('heading', { name: route.heading })).toHaveFocus()
      titles.add(route.title)
    }

    await user.click(screen.getByRole('link', { name: 'Onboarding' }))
    expect(document.title).toBe('Set up policy | Bridle')
    expect(screen.getByRole('heading', { name: 'Set up policy' })).toHaveFocus()
    titles.add(document.title)
    expect(titles.size).toBe(5)
  })
})
