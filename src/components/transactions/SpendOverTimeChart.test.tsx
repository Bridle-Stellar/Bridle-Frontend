import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { tx } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { SpendOverTimeChart } from './SpendOverTimeChart'

describe('SpendOverTimeChart', () => {
  it('shows an accessible title and empty-state message when there are no buckets', () => {
    renderWithProviders(<SpendOverTimeChart buckets={[]} token="native" />)

    expect(screen.getByRole('heading', { name: 'Spend over time (approved)' })).toBeInTheDocument()
    expect(screen.getByText('Not enough data yet.')).toBeInTheDocument()
  })

  it('shows the labelled chart instead of the empty state when data is available', () => {
    const transaction = tx()
    renderWithProviders(
      <SpendOverTimeChart
        buckets={[
          {
            period_start: transaction.created_at,
            approved_count: 1,
            rejected_count: 0,
            approved_amount: transaction.amount,
          },
        ]}
        token={transaction.token}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Spend over time (approved)' })).toBeInTheDocument()
    expect(screen.queryByText('Not enough data yet.')).not.toBeInTheDocument()
  })
})
