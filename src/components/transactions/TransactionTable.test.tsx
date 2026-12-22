import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { TransactionPage } from '../../api/types'
import { formatMoney } from '../../lib/decimal'
import { formatTimestamp, shortenAddress } from '../../lib/format'
import { describeRejection } from '../../lib/rejectionReasons'
import { DEST_A, DEST_B, tx } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { TransactionTable } from './TransactionTable'

function makePage(overrides: Partial<TransactionPage> = {}): TransactionPage {
  return {
    items: [],
    total: 0,
    limit: 20,
    offset: 0,
    ...overrides,
  }
}

describe('TransactionTable', () => {
  it('renders all expected column headers', () => {
    renderWithProviders(<TransactionTable page={makePage()} onPageChange={vi.fn()} />)

    const table = screen.getByRole('table')
    for (const heading of ['Status', 'Amount', 'Destination', 'Reason', 'When']) {
      expect(within(table).getByRole('columnheader', { name: heading })).toBeInTheDocument()
    }
  })

  it('renders the empty state and disables pagination controls when there are no transactions', () => {
    renderWithProviders(<TransactionTable page={makePage()} onPageChange={vi.fn()} />)

    expect(screen.getByText('No transactions match these filters.')).toBeInTheDocument()
    expect(screen.getByText('No results')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('renders populated rows with status pills, formatted amounts, shortened destinations, reasons, and timestamps', () => {
    const approvedTx = tx({
      id: 'tx-approved',
      status: 'approved',
      amount: 125_000_000,
      token: 'native',
      destination: DEST_A,
      source: 'relay',
      created_at: '2026-12-01T10:00:00.000Z',
    })
    const rejectedTx = tx({
      id: 'tx-rejected',
      status: 'rejected',
      amount: 350_000_000,
      token: 'native',
      destination: DEST_B,
      rejection_reason: 'daily_cap_exceeded',
      source: 'relay',
      created_at: '2026-12-01T11:30:00.000Z',
    })
    const x402Tx = tx({
      id: 'tx-x402',
      status: 'approved',
      amount: 50_000_000,
      token: 'native',
      destination: DEST_A,
      detail: 'x402:facilitator',
      source: 'relay',
      created_at: '2026-12-01T12:00:00.000Z',
    })

    renderWithProviders(
      <TransactionTable
        page={makePage({ items: [approvedTx, rejectedTx, x402Tx], total: 3, limit: 20, offset: 0 })}
        onPageChange={vi.fn()}
      />,
    )

    const rows = screen.getAllByRole('row')
    // 1 header row + 3 data rows
    expect(rows).toHaveLength(4)

    // Approved relay row
    const approvedCells = within(rows[1]).getAllByRole('cell')
    expect(approvedCells[0]).toHaveTextContent('Approved')
    expect(within(approvedCells[0]).queryByText(/x402/i)).not.toBeInTheDocument()
    expect(approvedCells[1]).toHaveTextContent(formatMoney(approvedTx.amount, approvedTx.token))
    expect(approvedCells[2]).toHaveTextContent(shortenAddress(DEST_A, 6, 6))
    expect(approvedCells[2]).toHaveAttribute('title', DEST_A)
    expect(approvedCells[3]).toHaveTextContent('—')
    expect(approvedCells[4]).toHaveTextContent(formatTimestamp(approvedTx.created_at))

    // Rejected row with reason and fix shortcut link
    const rejectedCells = within(rows[2]).getAllByRole('cell')
    expect(rejectedCells[0]).toHaveTextContent('Rejected')
    expect(rejectedCells[1]).toHaveTextContent(formatMoney(rejectedTx.amount, rejectedTx.token))
    expect(rejectedCells[2]).toHaveTextContent(shortenAddress(DEST_B, 6, 6))
    expect(rejectedCells[2]).toHaveAttribute('title', DEST_B)
    expect(rejectedCells[3]).toHaveTextContent(describeRejection('daily_cap_exceeded'))
    expect(within(rejectedCells[3]).getByRole('link', { name: /raise daily cap/i })).toBeInTheDocument()
    expect(rejectedCells[4]).toHaveTextContent(formatTimestamp(rejectedTx.created_at))

    // Approved x402 row with badge and merchant tooltip
    const x402Cells = within(rows[3]).getAllByRole('cell')
    expect(x402Cells[0]).toHaveTextContent('Approved')
    expect(x402Cells[0]).toHaveTextContent('x402 · authorized, settled by the API')
    expect(x402Cells[1]).toHaveTextContent(formatMoney(x402Tx.amount, x402Tx.token))
    expect(x402Cells[2]).toHaveAttribute('title', `x402 merchant ${DEST_A}`)
    expect(x402Cells[3]).toHaveTextContent('—')
  })

  it('handles pagination range display and Previous/Next callbacks', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    const items = [tx({ id: 'tx-3' }), tx({ id: 'tx-4' })]

    const { rerender } = renderWithProviders(
      <TransactionTable page={makePage({ items, total: 5, limit: 2, offset: 2 })} onPageChange={onPageChange} />,
    )

    expect(screen.getByText('3–4 of 5')).toBeInTheDocument()
    const prevBtn = screen.getByRole('button', { name: 'Previous' })
    const nextBtn = screen.getByRole('button', { name: 'Next' })
    expect(prevBtn).toBeEnabled()
    expect(nextBtn).toBeEnabled()

    await user.click(prevBtn)
    expect(onPageChange).toHaveBeenCalledWith(0)

    await user.click(nextBtn)
    expect(onPageChange).toHaveBeenCalledWith(4)

    // Last page disables Next
    rerender(
      <TransactionTable page={makePage({ items: [tx({ id: 'tx-5' })], total: 5, limit: 2, offset: 4 })} onPageChange={onPageChange} />,
    )
    expect(screen.getByText('5–5 of 5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })
})
