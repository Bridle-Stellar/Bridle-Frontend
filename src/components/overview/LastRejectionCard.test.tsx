import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import type { RejectionReason } from '../../api/types'
import { LastRejectionCard } from './LastRejectionCard'
import { describeRejection } from '../../lib/rejectionReasons'
import { DEST_B, tx } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'

describe('LastRejectionCard', () => {
  it('renders the empty state when transaction is null', () => {
    renderWithProviders(<LastRejectionCard transaction={null} />)

    expect(screen.getByRole('heading', { name: 'Most recent blocked payment' })).toBeInTheDocument()
    expect(
      screen.getByText('No blocked payments — everything the agent has tried has gone through.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('renders the reason text and daily-cap fix link for a daily_cap_exceeded rejection', () => {
    const rejected = tx({
      status: 'rejected',
      rejection_reason: 'daily_cap_exceeded',
      amount: 500_000_000,
    })

    renderWithProviders(<LastRejectionCard transaction={rejected} />)

    expect(screen.getByText(describeRejection('daily_cap_exceeded'))).toBeInTheDocument()

    const fixLink = screen.getByRole('link', { name: 'Raise daily cap' })
    expect(fixLink).toHaveAttribute('href', '/policy?fix=daily-cap&amount=500000000')
  })

  it('renders the reason text and per-call-max fix link for a per_call_max_exceeded rejection', () => {
    const rejected = tx({
      status: 'rejected',
      rejection_reason: 'per_call_max_exceeded',
      amount: 300_000_000,
    })

    renderWithProviders(<LastRejectionCard transaction={rejected} />)

    expect(screen.getByText(describeRejection('per_call_max_exceeded'))).toBeInTheDocument()

    const fixLink = screen.getByRole('link', { name: 'Raise per-call max' })
    expect(fixLink).toHaveAttribute('href', '/policy?fix=per-call-max&amount=300000000')
  })

  it('renders the reason text and encoded destination fix link for destination_not_allowlisted', () => {
    const rejected = tx({
      status: 'rejected',
      rejection_reason: 'destination_not_allowlisted',
      destination: DEST_B,
    })

    renderWithProviders(<LastRejectionCard transaction={rejected} />)

    expect(screen.getByText(describeRejection('destination_not_allowlisted'))).toBeInTheDocument()

    const fixLink = screen.getByRole('link', { name: 'Approve this destination' })
    expect(fixLink).toHaveAttribute(
      'href',
      `/policy?fix=allowlist&destination=${encodeURIComponent(DEST_B)}`,
    )
  })

  it('renders the reason text and emergency-stop link for kill_switch_active', () => {
    const rejected = tx({
      status: 'rejected',
      rejection_reason: 'kill_switch_active',
    })

    renderWithProviders(<LastRejectionCard transaction={rejected} />)

    expect(screen.getByText(describeRejection('kill_switch_active'))).toBeInTheDocument()

    const fixLink = screen.getByRole('link', { name: 'Review emergency stop' })
    expect(fixLink).toHaveAttribute('href', '/policy?fix=kill-switch')
  })

  it('renders the reason text without a fix link when no policy shortcut applies', () => {
    const fallbackReason = 'other_unmapped_reason' as RejectionReason
    const rejected = tx({
      status: 'rejected',
      rejection_reason: fallbackReason,
    })

    renderWithProviders(<LastRejectionCard transaction={rejected} />)

    expect(screen.getByText(describeRejection(fallbackReason))).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
