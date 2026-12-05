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
