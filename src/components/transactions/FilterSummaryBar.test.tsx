import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TransactionPage } from '../../api/types'
import { tx } from '../../test/fixtures'
import { FilterSummaryBar } from './FilterSummaryBar'

function page(overrides: Partial<TransactionPage> = {}): TransactionPage {
  return { items: [], total: 0, limit: 20, offset: 0, ...overrides }
}

describe('FilterSummaryBar', () => {
  it('renders nothing when total is zero', () => {
    const { container } = render(<FilterSummaryBar page={page()} />)
    expect(container.firstChild).toBeNull()
  })

  it('shows the total matched count from page.total', () => {
    render(<FilterSummaryBar page={page({ items: [tx()], total: 42 })} />)
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('42 transactions matched')
  })

  it('uses singular "transaction" when total is 1', () => {
    render(<FilterSummaryBar page={page({ items: [tx()], total: 1 })} />)
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('1 transaction matched')
  })

  it('sums only approved amounts on the current page', () => {
    const items = [
      tx({ id: 'a', amount: 100_000_000, status: 'approved' }),
      tx({ id: 'b', amount: 50_000_000, status: 'approved' }),
      tx({ id: 'c', amount: 200_000_000, status: 'rejected', rejection_reason: 'daily_cap_exceeded' }),
    ]
    render(<FilterSummaryBar page={page({ items, total: 3 })} />)
    // 100_000_000 + 50_000_000 = 150_000_000 stroops = 15 XLM
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('15 XLM')
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('approved (this page)')
  })

  it('hides the amount section when no approved transactions appear on the page', () => {
    const items = [tx({ id: 'r', status: 'rejected', rejection_reason: 'kill_switch_active' })]
    render(<FilterSummaryBar page={page({ items, total: 1 })} />)
    expect(screen.queryByText(/approved/)).not.toBeInTheDocument()
  })

  it('updates when the page changes', () => {
    const pageA = page({ items: [tx({ id: 'a', amount: 100_000_000, status: 'approved' })], total: 2 })
    const pageB = page({ items: [tx({ id: 'b', amount: 300_000_000, status: 'approved' })], total: 2 })
    const { rerender } = render(<FilterSummaryBar page={pageA} />)
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('10 XLM')
    rerender(<FilterSummaryBar page={pageB} />)
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('30 XLM')
  })
})
