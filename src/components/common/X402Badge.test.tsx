import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { X402Badge } from './X402Badge'

describe('X402Badge', () => {
  it('renders default badge without resource_url', () => {
    const { container } = render(<X402Badge />)
    const span = container.querySelector('span')
    expect(span).toBeTruthy()
    expect(span?.getAttribute('title')).toBe(
      "Paid to an x402 API. Bridle authorized and recorded the spend on-chain; the API's facilitator settled the transfer, so there is no payment hash here.",
    )
    expect(span?.textContent).toContain('x402 · authorized, settled by the API')
  })

  it('renders badge with resource_url and shows sanitized host and path in tooltip', () => {
    const { container } = render(
      <X402Badge resource_url="https://api.example.com/v1/resources/abc123def456" />,
    )
    const span = container.querySelector('span')
    expect(span).toBeTruthy()
    // Tooltip should show host + truncated path
    const title = span?.getAttribute('title')
    expect(title).toBeTruthy()
    expect(title).toContain('api.example.com')
    expect(title).toContain('v1/resources')
    // Path should be truncated if long (this path is short, so it should appear fully)
    expect(title).toContain('abc123def456')
    expect(span?.textContent).toContain('x402 · authorized, settled by the API')
  })

  it('truncates long paths accessibly in the tooltip', () => {
    const longPath = '/a/very/long/path/with/many/segments/that/goes/on/and/on'
    const url = `https://example.com${longPath}`
    const { container } = render(<X402Badge resource_url={url} />)
    const span = container.querySelector('span')
    expect(span).toBeTruthy()
    const title = span?.getAttribute('title')
    expect(title).toBeTruthy()
    // Should show first 20 and last 20 chars with ellipsis in middle
    expect(title).toMatch(/example\.com\/a\/very\/long\/path\/wi….*and\/on/)
    expect(span?.textContent).toContain('x402 · authorized, settled by the API')
  })

  it('does not open a link automatically (no <a> tag)', () => {
    const { container } = render(
      <X402Badge resource_url="https://api.example.com/resource" />,
    )
    const link = container.querySelector('a')
    expect(link).toBeNull()
  })

  it('handles relative paths gracefully', () => {
    const { container } = render(
      <X402Badge resource_url="/relative/path" />,
    )
    const span = container.querySelector('span')
    expect(span).toBeTruthy()
    // Should not crash; tooltip may show the path or fallback
    const title = span?.getAttribute('title')
    expect(title).toBeTruthy()
    expect(span?.textContent).toContain('x402 · authorized, settled by the API')
  })

  it('falls back to raw URL in tooltip when URL parsing fails', () => {
    const { container } = render(
      <X402Badge resource_url="not-a-valid-url" />,
    )
    const span = container.querySelector('span')
    expect(span).toBeTruthy()
    const title = span?.getAttribute('title')
    expect(title).toBe('not-a-valid-url')
    expect(span?.textContent).toContain('x402 · authorized, settled by the API')
  })
})
