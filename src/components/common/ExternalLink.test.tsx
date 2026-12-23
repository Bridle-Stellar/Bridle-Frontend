import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ExternalLink } from './ExternalLink'

describe('ExternalLink', () => {
  it('opens in a new tab without leaking referrer or opener access', () => {
    render(<ExternalLink href="https://example.com/">Example</ExternalLink>)
    const link = screen.getByRole('link', { name: 'Example' })
    expect(link).toHaveAttribute('href', 'https://example.com/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveAttribute('referrerpolicy', 'no-referrer')
  })

  it('preserves extra attributes such as className', () => {
    render(<ExternalLink href="https://example.com/" className="foo">Example</ExternalLink>)
    expect(screen.getByRole('link', { name: 'Example' })).toHaveClass('foo')
  })
})
