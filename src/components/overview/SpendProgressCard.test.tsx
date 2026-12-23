import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { summary } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { SpendProgressCard } from './SpendProgressCard'

describe('SpendProgressCard', () => {
  it("shows today's spend, daily cap, remaining amount, and progress", () => {
    renderWithProviders(<SpendProgressCard summary={summary()} />)

    const card = screen.getByRole('heading', { name: "Today's spending" }).closest('section')!
    expect(card).toHaveTextContent('55 XLM')
    expect(card).toHaveTextContent('of 100 XLM daily cap')
    expect(card).toHaveTextContent('45 XLM remaining today')
    expect(screen.getByRole('progressbar', { name: 'Share of daily cap spent' })).toHaveAttribute('aria-valuenow', '55')
  })

  it('shows zero values when there is no spending or configured cap', () => {
    renderWithProviders(<SpendProgressCard summary={summary({ total_spent: 0, cap: 0, remaining: 0 })} />)

    const card = screen.getByRole('heading', { name: "Today's spending" }).closest('section')!
    expect(card).toHaveTextContent('0 XLM')
    expect(card).toHaveTextContent('of 0 XLM daily cap')
    expect(card).toHaveTextContent('0 XLM remaining today')
    expect(screen.getByRole('progressbar', { name: 'Share of daily cap spent' })).toHaveAttribute('aria-valuenow', '0')
  })
})
