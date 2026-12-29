import { screen, waitFor } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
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

  it('shows the filter summary bar with total count and page approved spend', async () => {
    mockBackend(routes())
    renderWithProviders(<TransactionsPage />)
    // routes() returns total=2; one approved tx at 125_000_000 stroops = 12.5 XLM
    expect(await screen.findByTestId('filter-summary')).toBeInTheDocument()
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('2 transactions matched')
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('12.5 XLM')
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
    expect(screen.queryByTestId('filter-summary')).not.toBeInTheDocument()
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

  it('renders an explorer link for transactions with a tx hash', async () => {
    mockBackend({
      '/transactions': () =>
        json({
          items: [
            tx({ id: 'with-hash', payment_tx_hash: 'deadbeef' }),
            tx({ id: 'without-hash', payment_tx_hash: null, contract_tx_hash: null }),
          ],
          total: 2,
          limit: 20,
          offset: 0,
        }),
      '/transactions/stats': () => json({ by_destination: [], over_time: [] }),
    })
    renderWithProviders(<TransactionsPage />)
    const link = await screen.findByRole('link', { name: 'View' })
    expect(link).toHaveAttribute('href', 'https://stellar.expert/explorer/testnet/tx/deadbeef')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
})

describe('TransactionsPage: URL sync', () => {
  it('loads filters from URL and sends them to the backend', async () => {
    const fetchSpy = mockBackend(routes(45))
    renderWithProviders(<TransactionsPage />, { route: '/transactions?status=rejected&offset=20' })
    await screen.findByText('21–40 of 45')
    const urls = fetchSpy.mock.calls.map(([input]) => String(input))
    expect(urls.some((u) => u.includes('status=rejected') && u.includes('offset=20'))).toBe(true)
  })

  it('ignores invalid URL params', async () => {
    const fetchSpy = mockBackend(routes(2))
    renderWithProviders(<TransactionsPage />, { route: '/transactions?status=banana&offset=-5' })
    await screen.findByText('1–2 of 2')
    const urls = fetchSpy.mock.calls.map(([input]) => String(input))
    expect(urls.some((u) => u.includes('status=banana'))).toBe(false)
    expect(urls.some((u) => u.includes('offset=-5'))).toBe(false)
  })
})
