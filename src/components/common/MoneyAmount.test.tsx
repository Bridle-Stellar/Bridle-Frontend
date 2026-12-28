import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MoneyAmount } from './MoneyAmount'

describe('MoneyAmount', () => {
  it('renders a known token scaled, with its symbol and no warning badge', () => {
    render(<MoneyAmount amount={125_000_000} token="native" />)
    expect(screen.getByText('12.5 XLM')).toBeInTheDocument()
    expect(screen.queryByText('Unknown token, decimals unverified')).not.toBeInTheDocument()
  })

  it('renders an unknown token in raw units with a visible badge', () => {
    render(<MoneyAmount amount={125_000_000} token="CAUNKNOWNTOKENAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" />)
    expect(screen.getByText('125000000 raw units of CAUN…AAAA')).toBeInTheDocument()
    expect(screen.getByText('Unknown token, decimals unverified')).toBeInTheDocument()
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument()
  })
})
