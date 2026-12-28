import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { PaymentStatus } from '../../api/types'
import { tx } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { StatusPill } from './StatusPill'

/** The pill has no role of its own, so render it in a table cell, as TransactionTable does. */
function renderInCell(status: PaymentStatus) {
  renderWithProviders(
    <table>
      <tbody>
        <tr>
          <td>
            <StatusPill status={status} />
          </td>
        </tr>
      </tbody>
    </table>,
  )
  const pill = screen.getByRole('cell').firstElementChild as HTMLElement
  return { pill, dot: pill.firstElementChild as HTMLElement }
}

describe('StatusPill', () => {
  it.each([
    { status: 'approved', text: 'Approved', classes: ['bg-healthy-soft', 'text-healthy'], dotClass: 'bg-healthy' },
    { status: 'rejected', text: 'Rejected', classes: ['bg-blocked-soft', 'text-blocked'], dotClass: 'bg-blocked' },
  ] as const)('shows $text with its own colors for a $status payment', ({ status, text, classes, dotClass }) => {
    const { pill, dot } = renderInCell(tx({ status }).status)

    expect(screen.getByRole('cell', { name: text })).toBeInTheDocument()
    expect(pill).toHaveTextContent(text)
    expect(pill).toHaveClass(...classes)
    expect(dot).toHaveClass(dotClass)
  })
})
