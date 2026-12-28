import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { TransactionFilters, type FilterState } from './TransactionFilters'

function Controlled({ onChange }: { onChange: (next: FilterState) => void }) {
  const [value, setValue] = useState<FilterState>({})
  return (
    <TransactionFilters
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange(next)
      }}
    />
  )
}

describe('TransactionFilters', () => {
  it('filters by status', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    await user.selectOptions(screen.getByLabelText('Status'), 'rejected')
    expect(onChange).toHaveBeenLastCalledWith({ status: 'rejected' })
    await user.selectOptions(screen.getByLabelText('Status'), '')
    expect(onChange).toHaveBeenLastCalledWith({ status: undefined })
  })

  it('turns date inputs into UTC day boundaries', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    await user.type(screen.getByLabelText('From'), '2026-11-02')
    expect(onChange).toHaveBeenLastCalledWith({ start_date: '2026-11-02T00:00:00.000Z' })
  })

  it('shows Clear filters only when something is filtered, and clears everything', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Destination'), 'GABC')
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onChange).toHaveBeenLastCalledWith({})
    expect(screen.getByLabelText('Destination')).toHaveValue('')
  })

  it('toggles the x402 filter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    const box = screen.getByLabelText('x402 payments only')
    await user.click(box)
    expect(onChange).toHaveBeenLastCalledWith({ x402: true })
    await user.click(box)
    expect(onChange).toHaveBeenLastCalledWith({ x402: undefined })
  })

  it('clears the x402 filter along with the rest', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    await user.click(screen.getByLabelText('x402 payments only'))
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onChange).toHaveBeenLastCalledWith({})
    expect(screen.getByLabelText('x402 payments only')).not.toBeChecked()
  })
})
