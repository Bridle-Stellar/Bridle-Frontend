import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { tx } from '../../test/fixtures'
import { LastRejectionCard } from './LastRejectionCard'

describe('LastRejectionCard', () => {
  it('shows contract reason title and help with a valid policy link', () => {
    render(
      <MemoryRouter>
        <LastRejectionCard transaction={tx({ status: 'rejected', rejection_reason: 'unknown_agent' })} />
      </MemoryRouter>,
    )

    expect(screen.getByText('Agent is not registered')).toBeInTheDocument()
    expect(screen.getByText(/not registered under this policy/)).toBeInTheDocument()
    const policyLink = screen.getByRole('link', { name: 'Review policy →' })
    expect(policyLink).toHaveAttribute('href', '/policy')
  })
})
