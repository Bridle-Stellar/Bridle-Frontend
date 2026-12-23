import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CardSkeleton, ListSkeleton, Skeleton, TransactionTableSkeleton } from './Skeleton'

describe('Skeleton', () => {
  it('is hidden from screen readers and only animates when motion is allowed', () => {
    const { container } = render(<Skeleton />)
    const block = container.firstElementChild
    expect(block).toHaveAttribute('aria-hidden', 'true')
    expect(block).toHaveClass('motion-safe:animate-pulse')
    expect(block).not.toHaveClass('animate-pulse')
  })

  it('keeps the card title and announces what is loading', () => {
    render(<CardSkeleton title="Emergency stop" label="Loading policy…" />)
    expect(screen.getByRole('heading', { name: 'Emergency stop' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loading policy…')
  })

  it('announces nothing without a label', () => {
    render(<ListSkeleton title="Recent activity" rows={3} />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('announces a loading table without exposing an empty one', () => {
    render(<TransactionTableSkeleton label="Loading transactions…" />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading transactions…')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
