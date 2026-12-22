import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AGENT } from '../../test/fixtures'
import { AgentSpendCard } from './AgentSpendCard'

const OTHER = 'GCXYNOH5B62Y4LBWCMWZKFJN62NGAIUHMEQTSOKVBR6OTU3GFL7SHJJ7'

describe('AgentSpendCard', () => {
  it('renders range selector and calls onRangeChange when a range is chosen', async () => {
    const user = userEvent.setup()
    const onRangeChange = vi.fn()
    render(
      <AgentSpendCard
        rows={[{ agent: AGENT, total: '400000000', paymentCount: 2 }]}
        token="native"
        cap="1000000000"
        truncated={false}
        countedPayments={2}
        totalPayments={2}
        range="today"
        onRangeChange={onRangeChange}
      />,
    )

    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'false')

    await user.click(screen.getByRole('button', { name: '7 days' }))
    expect(onRangeChange).toHaveBeenCalledWith('7d')
  })

  it('shows range total and share of total for multi-day ranges', () => {
    render(
      <AgentSpendCard
        rows={[
          { agent: AGENT, total: '750000000', paymentCount: 3 },
          { agent: OTHER, total: '250000000', paymentCount: 1 },
        ]}
        token="native"
        cap="1000000000"
        truncated={false}
        countedPayments={0}
        totalPayments={0}
        range="7d"
        rangeTotal="1000000000"
      />,
    )

    expect(screen.getByRole('heading', { name: 'Spent in last 7 days, by agent' })).toBeInTheDocument()
    expect(screen.getByText(/Total spent in this range:/)).toHaveTextContent('Total spent in this range: 100 XLM.')
    expect(screen.getByText('75% of total')).toBeInTheDocument()
    expect(screen.getByText('25% of total')).toBeInTheDocument()
  })

  it('renders loading and error states with retry', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    const { rerender } = render(
      <AgentSpendCard
        rows={[]}
        token="native"
        cap="1000000000"
        truncated={false}
        countedPayments={0}
        totalPayments={0}
        range="30d"
        isLoading
      />,
    )

    expect(screen.getByText('Adding up spend by agent…')).toBeInTheDocument()

    rerender(
      <AgentSpendCard
        rows={[]}
        token="native"
        cap="1000000000"
        truncated={false}
        countedPayments={0}
        totalPayments={0}
        range="30d"
        error={new TypeError('Failed to fetch')}
        onRetry={onRetry}
      />,
    )

    expect(screen.getByText("Can't reach Bridle right now")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
