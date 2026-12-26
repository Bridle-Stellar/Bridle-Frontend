import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { shortenAddress } from '../../lib/format'
import { describeRejection } from '../../lib/rejectionReasons'
import { DEST_A, DEST_B, tx } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { RecentActivityList } from './RecentActivityList'

describe('RecentActivityList', () => {
  it('renders the card title, View all link, and empty state when there are no transactions', () => {
    renderWithProviders(<RecentActivityList transactions={[]} />)

    expect(screen.getByRole('heading', { name: 'Recent activity' })).toBeInTheDocument()
    const viewAllLink = screen.getByRole('link', { name: 'View all' })
    expect(viewAllLink).toHaveAttribute('href', '/transactions')

    expect(screen.getByText('No activity yet.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('renders populated rows with status, amount, destination, rejection reason, and x402 badge', () => {
    const approvedTx = tx({
      id: 'tx-approved',
      amount: 125_000_000,
      destination: DEST_A,
      status: 'approved',
      detail: 'x402:facilitator',
    })
    const rejectedTx = tx({
      id: 'tx-rejected',
      amount: 500_000_000,
      destination: DEST_B,
      status: 'rejected',
      rejection_reason: 'daily_cap_exceeded',
      detail: 'x402:should-not-show-badge',
    })

    renderWithProviders(<RecentActivityList transactions={[approvedTx, rejectedTx]} />)

    expect(screen.queryByText('No activity yet.')).not.toBeInTheDocument()
    const list = screen.getByRole('list')
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)

    const [firstRow, secondRow] = items
    expect(within(firstRow).getByText('Approved')).toBeInTheDocument()
    expect(within(firstRow).getByText('x402 · authorized, settled by the API')).toBeInTheDocument()
    expect(within(firstRow).getByText('12.5 XLM')).toBeInTheDocument()
    expect(within(firstRow).getByText(`to ${shortenAddress(DEST_A)}`)).toBeInTheDocument()

    expect(within(secondRow).getByText('Rejected')).toBeInTheDocument()
    expect(within(secondRow).queryByText('x402 · authorized, settled by the API')).not.toBeInTheDocument()
    expect(within(secondRow).getByText('50 XLM')).toBeInTheDocument()
    expect(
      within(secondRow).getByText(`to ${shortenAddress(DEST_B)} · ${describeRejection('daily_cap_exceeded')}`),
    ).toBeInTheDocument()
  })

  it('preserves the order of transactions passed in', () => {
    const transactions = [
      tx({ id: 'tx-1', amount: 10_000_000, destination: DEST_A }),
      tx({ id: 'tx-2', amount: 20_000_000, destination: DEST_B }),
      tx({ id: 'tx-3', amount: 30_000_000, destination: DEST_A }),
    ]

    renderWithProviders(<RecentActivityList transactions={transactions} />)

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(within(items[0]).getByText('1 XLM')).toBeInTheDocument()
    expect(within(items[1]).getByText('2 XLM')).toBeInTheDocument()
    expect(within(items[2]).getByText('3 XLM')).toBeInTheDocument()
  })
})
