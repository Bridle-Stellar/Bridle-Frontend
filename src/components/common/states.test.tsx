import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorState } from './ErrorState'
import { LoadingState } from './LoadingState'
import { StatusPill } from './StatusPill'

describe('LoadingState', () => {
  it('announces what is loading', () => {
    render(<LoadingState label="Loading policy…" />)
    expect(screen.getByText('Loading policy…')).toBeInTheDocument()
  })
})

describe('ErrorState', () => {
  it('explains the problem and offers a retry', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} />)
    expect(screen.getByText("Can't reach Bridle right now")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('has no retry button when there is nothing to retry', () => {
    render(<ErrorState message="Custom" />)
    expect(screen.getByText('Custom')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('StatusPill', () => {
  it('names the status in text, not only colour', () => {
    render(
      <>
        <StatusPill status="approved" />
        <StatusPill status="rejected" />
      </>,
    )
    expect(screen.getByText('Approved')).toBeInTheDocument()
    expect(screen.getByText('Rejected')).toBeInTheDocument()
  })
})
