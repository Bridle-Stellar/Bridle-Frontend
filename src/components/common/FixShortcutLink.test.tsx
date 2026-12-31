import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { RejectionReason } from '../../api/types'
import { DEST_A, tx } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { FixShortcutLink } from './FixShortcutLink'

function rejected(reason: RejectionReason | null) {
  return tx({ status: 'rejected', rejection_reason: reason, amount: 300_000_000 })
}

describe('FixShortcutLink', () => {
  it('renders nothing for an approved transaction', () => {
    const { container } = renderWithProviders(<FixShortcutLink transaction={tx({ status: 'approved' })} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when no policy change would help', () => {
    const { container } = renderWithProviders(<FixShortcutLink transaction={rejected('chain_authorization_denied')} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing for an upstream_error rejection', () => {
    const { container } = renderWithProviders(<FixShortcutLink transaction={rejected('upstream_error')} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing for a rejected transaction with no reason', () => {
    const { container } = renderWithProviders(<FixShortcutLink transaction={rejected(null)} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('links to the daily-cap fix for daily_cap_exceeded', () => {
    renderWithProviders(<FixShortcutLink transaction={rejected('daily_cap_exceeded')} />)
    const link = screen.getByRole('link', { name: /Raise daily cap/i })
    expect(link).toHaveAttribute('href', '/policy?fix=daily-cap&amount=300000000')
  })

  it('links to the per-call-max fix for per_call_max_exceeded', () => {
    renderWithProviders(<FixShortcutLink transaction={rejected('per_call_max_exceeded')} />)
    const link = screen.getByRole('link', { name: /Raise per-call max/i })
    expect(link).toHaveAttribute('href', '/policy?fix=per-call-max&amount=300000000')
  })

  it('links to the allowlist fix for destination_not_allowlisted', () => {
    renderWithProviders(<FixShortcutLink transaction={rejected('destination_not_allowlisted')} />)
    const link = screen.getByRole('link', { name: /Approve this destination/i })
    expect(link).toHaveAttribute('href', `/policy?fix=allowlist&destination=${encodeURIComponent(DEST_A)}`)
  })

  it('links to the kill-switch review for kill_switch_active', () => {
    renderWithProviders(<FixShortcutLink transaction={rejected('kill_switch_active')} />)
    const link = screen.getByRole('link', { name: /Review emergency stop/i })
    expect(link).toHaveAttribute('href', '/policy?fix=kill-switch')
  })

  it('appends a custom className to the link element', () => {
    renderWithProviders(<FixShortcutLink transaction={rejected('kill_switch_active')} className="extra-class" />)
    expect(screen.getByRole('link', { name: /Review emergency stop/i })).toHaveClass('extra-class')
  })
})
