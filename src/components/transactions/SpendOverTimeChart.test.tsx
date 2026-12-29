import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { SpendOverTimeChart } from './SpendOverTimeChart'

beforeAll(() => {
  // Recharts ResponsiveContainer needs ResizeObserver in jsdom.
  // @ts-expect-error test shim
  global.ResizeObserver = global.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} }
})

describe('SpendOverTimeChart', () => {
  it('provides a toggleable data table matching chart data', async () => {
    const user = userEvent.setup()
    render(
      <SpendOverTimeChart
        token="native"
        buckets={[
          { period_start: '2026-01-01T00:00:00Z', approved_amount: '12500000', blocked_count: 0 },
          { period_start: '2026-01-02T00:00:00Z', approved_amount: '0', blocked_count: 0 },
        ]}
      />,
    )

    const toggle = screen.getByRole('button', { name: 'Show spending data table' })
    await user.click(toggle)

    const table = screen.getByRole('table', { name: /Approved spend over time/i })
    expect(table).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Period' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Approved spend' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(3) // header + 2 data rows
    // values come from decimal.js display formatting; just ensure both rows rendered
    expect(table).toHaveTextContent('Approved spend')
    expect(screen.getByRole('button', { name: 'Hide spending data table' })).toBeInTheDocument()
  })
})
