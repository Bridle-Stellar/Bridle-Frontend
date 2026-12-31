import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEST_A } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { DiffRow } from './DiffRow'

describe('DiffRow', () => {
  it('shows the label with the old value, changed marker and new value in order', () => {
    const { container } = renderWithProviders(<DiffRow label="Daily cap" from="50 XLM" to="75 XLM" />)

    expect(screen.getByText('Daily cap')).toBeInTheDocument()
    expect(screen.getByText('→')).toBeInTheDocument()
    // The owner reads this before signing, so old must come before new.
    expect(container.textContent).toContain('Daily cap50 XLM → 75 XLM')
  })

  it('shows a newly approved destination as a change from not approved', () => {
    renderWithProviders(<DiffRow label="OpenAI API" from="Not approved" to={DEST_A} />)

    expect(screen.getByText('OpenAI API')).toBeInTheDocument()
    expect(screen.getByText('→')).toBeInTheDocument()
    expect(screen.getByText(/Not approved/)).toBeInTheDocument()
    expect(screen.getByText(new RegExp(DEST_A))).toBeInTheDocument()
  })

  it('still shows both values when the new value matches the old one', () => {
    const { container } = renderWithProviders(<DiffRow label="Per-call max" from="5 XLM" to="5 XLM" />)

    expect(container.textContent).toContain('Per-call max5 XLM → 5 XLM')
  })
})
