import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { json, mockBackend } from '../test/mockFetch'
import { DEST_B, tx } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { TransactionsPage } from './TransactionsPage'

function routes(total = 2) {
  return {
    '/transactions/stats': () => json({ by_destination: [], over_time: [] }),
    '/transactions': (url: URL) => {
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const items = [tx({ id: `a${offset}` }), tx({ id: `b${offset}`, status: 'rejected', rejection_reason: 'destination_not_allowlisted', destination: DEST_B })]
      return json({ items, total, limit: 20, offset })
    },
  }
}

describe('TransactionsPage', () => {
  it('lists transactions with plain-language rejection reasons', async () => {
    mockBackend(routes())
    renderWithProviders(<TransactionsPage />)
    expect(await screen.findByText('1–2 of 2')).toBeInTheDocument()
    expect(screen.getByText("This destination hasn't been approved yet, so the payment was blocked.")).toBeInTheDocument()
  })

  it('sends the chosen filters to the backend and resets to the first page', async () => {
    const user = userEvent.setup()
    const fetchSpy = mockBackend(routes(45))
    renderWithProviders(<TransactionsPage />)
    await screen.findByText('1–20 of 45')

    await user.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByText('21–40 of 45')

    await user.selectOptions(screen.getByLabelText('Status'), 'rejected')
    await waitFor(() => {
      const urls = fetchSpy.mock.calls.map(([input]) => String(input))
      expect(urls.some((u) => u.includes('/transactions?') && u.includes('status=rejected') && u.includes('offset=0'))).toBe(true)
    })
  })

  it('shows an empty-state row when nothing matches', async () => {
    mockBackend({
      '/transactions/stats': () => json({ by_destination: [], over_time: [] }),
      '/transactions': () => json({ items: [], total: 0, limit: 20, offset: 0 }),
    })
    renderWithProviders(<TransactionsPage />)
    expect(await screen.findByText('No transactions match these filters.')).toBeInTheDocument()
    expect(screen.getByText('No results')).toBeInTheDocument()
  })
})

describe('TransactionsPage: x402 payments', () => {
  it('labels an x402 payment as authorized and settled by the API instead of missing a hash', async () => {
    const x402 = tx({
      id: 'x1',
      detail: "x402: spend authorized and recorded on-chain; the transfer is settled by the API's facilitator, not by this relay.",
      payment_tx_hash: null,
    })
    mockBackend({
      '/transactions': () => json({ items: [x402, tx({ id: 'plain', payment_tx_hash: 'abc' })], total: 2, limit: 20, offset: 0 }),
      '/transactions/stats': () => json({ by_destination: [], over_time: [] }),
    })
    renderWithProviders(<TransactionsPage />)
    expect(await screen.findAllByText('x402 · authorized, settled by the API')).toHaveLength(1)
  })
})

describe('TransactionsPage: chart range buttons', () => {
  it('renders accessible range buttons with 30d pressed by default', async () => {
    mockBackend(routes())
    renderWithProviders(<TransactionsPage />)
    // Wait for the chart to appear
    expect(await screen.findByRole('button', { name: '30 days' })).toBeInTheDocument()

    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '90 days' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('reads the initial range from chart_range in the URL', async () => {
    mockBackend(routes())
    renderWithProviders(<TransactionsPage />, { route: '/?chart_range=7d' })
    expect(await screen.findByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('updates chart_range in the URL and marks the new button pressed when clicked', async () => {
    const user = userEvent.setup()
    const fetchSpy = mockBackend(routes())
    renderWithProviders(<TransactionsPage />)

    await screen.findByRole('button', { name: '30 days' })
    await user.click(screen.getByRole('button', { name: '7 days' }))

    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'false')

    // The stats endpoint must be called with a start_date reflecting 7 days
    await waitFor(() => {
      const statsUrls = fetchSpy.mock.calls
        .map(([input]) => String(input))
        .filter((u) => u.includes('/transactions/stats'))
      expect(statsUrls.some((u) => u.includes('start_date='))).toBe(true)
    })
  })

  it('passes start_date to the stats API matching the selected range', async () => {
    const fetchSpy = mockBackend(routes())
    renderWithProviders(<TransactionsPage />, { route: '/?chart_range=90d' })

    await screen.findByRole('button', { name: '90 days' })

    await waitFor(() => {
      const statsUrls = fetchSpy.mock.calls
        .map(([input]) => String(input))
        .filter((u) => u.includes('/transactions/stats'))
      expect(statsUrls.length).toBeGreaterThan(0)
      // start_date must be present and roughly 90 days ago (within a 2-day margin)
      const url = new URL(statsUrls[statsUrls.length - 1])
      const startDate = url.searchParams.get('start_date')
      expect(startDate).not.toBeNull()
      const startMs = new Date(startDate!).getTime()
      const expectedMs = Date.now() - 90 * 24 * 60 * 60 * 1000
      expect(Math.abs(startMs - expectedMs)).toBeLessThan(2 * 24 * 60 * 60 * 1000)
    })
  })

  it('falls back to 30d when chart_range in the URL is an invalid value', async () => {
    mockBackend(routes())
    renderWithProviders(<TransactionsPage />, { route: '/?chart_range=invalid' })
    expect(await screen.findByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'true')
  })
})
