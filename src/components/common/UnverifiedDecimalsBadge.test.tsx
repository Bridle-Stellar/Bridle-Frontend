import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders'
import { UnverifiedDecimalsBadge } from './UnverifiedDecimalsBadge'

describe('UnverifiedDecimalsBadge', () => {
  it('shows the warning when decimals are unverified', () => {
    renderWithProviders(<UnverifiedDecimalsBadge />)

    expect(screen.getByText('Unknown token, decimals unverified')).toBeInTheDocument()
  })

  it('explains in its title that the amount is shown in raw on-chain units', () => {
    renderWithProviders(<UnverifiedDecimalsBadge />)

    const badge = screen.getByText('Unknown token, decimals unverified')
    expect(badge).toHaveAttribute(
      'title',
      expect.stringContaining('raw on-chain units'),
    )
  })

  it('is a plain warning label, not an interactive control', () => {
    renderWithProviders(<UnverifiedDecimalsBadge />)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
