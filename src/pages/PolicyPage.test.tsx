import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, Route, Routes, useNavigate } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { json, mockBackend, mockBackendDown } from '../test/mockFetch'
import { policy } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { PolicyPage } from './PolicyPage'

function PolicyNavigationHarness() {
  return (
    <Routes>
      <Route
        path="/policy"
        element={
          <>
            <PolicyPage />
            <Link to="/next">Leave policy</Link>
            <BackButton />
          </>
        }
      />
      <Route path="/next" element={<p>Next page</p>} />
    </Routes>
  )
}

function BackButton() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Back
    </button>
  )
}

describe('PolicyPage', () => {
  it('renders current limits, allowlist and emergency stop from GET /policy', async () => {
    mockBackend({ '/policy': () => json(policy()) })
    renderWithProviders(<PolicyPage />)
    expect(screen.getByText('Loading policy…')).toBeInTheDocument()
    expect(await screen.findByRole('textbox', { name: 'Daily cap' })).toHaveValue('100')
    expect(screen.getByRole('textbox', { name: 'Per-call max' })).toHaveValue('25')
    expect(screen.getByText('api')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stop all spending' })).toBeInTheDocument()
  })

  it('shows the "can’t confirm" notice instead of editable defaults when GET /policy is missing', async () => {
    mockBackend({})
    renderWithProviders(<PolicyPage />)
    expect(await screen.findByText("Can't confirm current policy details")).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('shows the unreachable state when the backend is down', async () => {
    mockBackendDown()
    renderWithProviders(<PolicyPage />)
    expect(await screen.findByText("Can't reach Bridle right now")).toBeInTheDocument()
  })

  it('guards navigation away from a changed policy limit and allows staying or discarding', async () => {
    const user = userEvent.setup()
    mockBackend({ '/policy': () => json(policy()) })
    renderWithProviders(<PolicyNavigationHarness />, { route: '/policy' })

    const dailyCap = await screen.findByRole('textbox', { name: 'Daily cap' })
    await user.clear(dailyCap)
    await user.type(dailyCap, '120')
    await user.click(screen.getByRole('link', { name: 'Leave policy' }))

    const dialog = screen.getByRole('dialog', { name: 'Discard unsaved changes?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('Your policy edits haven’t been saved. Leave this page and discard them?')
    const stayButton = screen.getByRole('button', { name: 'Stay on page' })
    const discardButton = screen.getByRole('button', { name: 'Discard changes' })
    expect(stayButton).toHaveFocus()
    await user.keyboard('x')
    expect(dialog).toBeInTheDocument()
    await user.tab()
    expect(discardButton).toHaveFocus()
    await user.tab()
    expect(stayButton).toHaveFocus()
    await user.tab({ shift: true })
    expect(discardButton).toHaveFocus()
    await user.tab({ shift: true })
    expect(stayButton).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Stay on page' }))
    expect(screen.getByRole('link', { name: 'Leave policy' })).toHaveFocus()
    expect(screen.getByRole('textbox', { name: 'Daily cap' })).toHaveValue('120')

    await user.click(screen.getByRole('link', { name: 'Leave policy' }))
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(await screen.findByText('Next page')).toBeInTheDocument()
  })

  it('guards browser back while an allowlist draft is present', async () => {
    const user = userEvent.setup()
    mockBackend({ '/policy': () => json(policy()) })
    renderWithProviders(<PolicyNavigationHarness />, { initialEntries: ['/next', '/policy'] })

    const destination = await screen.findByRole('textbox', { name: 'Destination Stellar address' })
    await user.type(destination, 'G')
    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByRole('dialog', { name: 'Discard unsaved changes?' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('textbox', { name: 'Destination Stellar address' })).toHaveValue('G')
    await user.click(screen.getByRole('button', { name: 'Back' }))
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(await screen.findByText('Next page')).toBeInTheDocument()
  })
})

describe('PolicyPage: shortcuts from a blocked payment', () => {
  const DEST_B = 'GCXYNOH5B62Y4LBWCMWZKFJN62NGAIUHMEQTSOKVBR6OTU3GFL7SHJJ7'

  function trackWrites() {
    const writes: string[] = []
    mockBackend({
      '/policy': () => json(policy()),
      'POST /policy/daily-cap': (url) => {
        writes.push(url.pathname)
        return json({})
      },
      'POST /policy/per-call-max': (url) => {
        writes.push(url.pathname)
        return json({})
      },
    })
    return writes
  }

  it('opens the per-call max confirm step filled in with the blocked amount, and signs nothing on its own', async () => {
    const writes = trackWrites()
    renderWithProviders(<PolicyPage />, { route: '/policy?fix=per-call-max&amount=300000000' })
    const dialog = await screen.findByRole('dialog', { name: 'Update per-call max?' })
    expect(dialog).toHaveTextContent('25 XLM')
    expect(dialog).toHaveTextContent('30 XLM')
    expect(dialog).toHaveTextContent('larger than the per-call max')
    // Focus starts on Cancel, so Enter can't sign by accident.
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    expect(writes).toEqual([])
  })

  it("proposes today's spend plus the blocked payment as the new daily cap", async () => {
    trackWrites()
    // 55 XLM spent today + 60 XLM blocked payment = 115 XLM, over the 100 XLM cap.
    renderWithProviders(<PolicyPage />, { route: '/policy?fix=daily-cap&amount=600000000' })
    const dialog = await screen.findByRole('dialog', { name: 'Update daily cap?' })
    expect(dialog).toHaveTextContent('115 XLM')
    expect(screen.getByRole('textbox', { name: 'Daily cap' })).toHaveValue('115')
  })

  it('says so instead of opening a dialog when the limit is already high enough', async () => {
    trackWrites()
    // 55 + 30 = 85 XLM fits under the current 100 XLM cap.
    renderWithProviders(<PolicyPage />, { route: '/policy?fix=daily-cap&amount=300000000' })
    expect(await screen.findByText(/already 100 XLM, which is enough for that payment now/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('fills in the blocked destination and puts focus on its label', async () => {
    trackWrites()
    renderWithProviders(<PolicyPage />, { route: `/policy?fix=allowlist&destination=${DEST_B}` })
    expect(await screen.findByRole('textbox', { name: 'Destination Stellar address' })).toHaveValue(DEST_B)
    expect(screen.getByRole('textbox', { name: 'Destination label' })).toHaveFocus()
    expect(screen.getByText(/Give it a label, then approve it/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the resume step when the emergency stop is still on', async () => {
    mockBackend({ '/policy': () => json(policy({ kill_switch_active: true })) })
    renderWithProviders(<PolicyPage />, { route: '/policy?fix=kill-switch' })
    expect(await screen.findByRole('dialog', { name: 'Resume spending?' })).toBeInTheDocument()
  })

  it('ignores a malformed shortcut', async () => {
    trackWrites()
    renderWithProviders(<PolicyPage />, { route: '/policy?fix=per-call-max&amount=lots' })
    expect(await screen.findByRole('textbox', { name: 'Per-call max' })).toHaveValue('25')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
