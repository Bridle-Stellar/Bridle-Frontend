import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { spentFraction } from '../../lib/decimal'
import { summary } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { SpendProgressBar } from './SpendProgressBar'

/** The fill has no role of its own, so reach it through the progress bar. */
function renderBar(fraction: number) {
  renderWithProviders(<SpendProgressBar fraction={fraction} />)
  const bar = screen.getByRole('progressbar', { name: 'Share of daily cap spent' })
  return { bar, fill: bar.firstElementChild as HTMLElement }
}

describe('SpendProgressBar', () => {
  it.each([
    { spent: 0, percent: 0, color: 'bg-healthy' },
    { spent: 500_000_000, percent: 50, color: 'bg-healthy' },
    { spent: 1_000_000_000, percent: 100, color: 'bg-blocked' },
  ])('is $percent percent wide when $spent of the daily cap is spent', ({ spent, percent, color }) => {
    const { cap } = summary()
    const { bar, fill } = renderBar(spentFraction(spent, cap))

    expect(fill.style.width).toBe(`${percent}%`)
    expect(fill).toHaveClass(color)
    expect(bar).toHaveAttribute('aria-valuenow', String(percent))
    expect(bar).toHaveAttribute('aria-valuetext', `${percent}% of the daily cap spent`)
  })

  // spentFraction clamps at 1, so pass the raw fraction to reach the component's own clamp.
  it('stops at 100 percent wide when the fraction is over 1', () => {
    const { bar, fill } = renderBar(1.5)

    expect(fill.style.width).toBe('100%')
    expect(fill).toHaveClass('bg-blocked')
    expect(bar).toHaveAttribute('aria-valuenow', '100')
  })
})
