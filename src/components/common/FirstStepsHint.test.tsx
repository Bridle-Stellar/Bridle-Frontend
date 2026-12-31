import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

async function renderHint(demoMode: boolean) {
  vi.resetModules()
  vi.doMock('../../demo/demoMode', () => ({ DEMO_MODE: demoMode }))
  const { FirstStepsHint } = await import('./FirstStepsHint')
  render(<FirstStepsHint />, { wrapper: MemoryRouter })
}

describe('FirstStepsHint', () => {
  afterEach(() => {
    vi.doUnmock('../../demo/demoMode')
    vi.resetModules()
  })

  it('links to agent setup, spending limits and the live demo', async () => {
    await renderHint(false)
    expect(screen.getByRole('link', { name: 'Register your agent' })).toHaveAttribute('href', '/settings')
    expect(screen.getByRole('link', { name: 'set its spending limits' })).toHaveAttribute('href', '/policy')
    const demo = screen.getByRole('link', { name: 'demo (opens in a new tab)' })
    expect(demo).toHaveAttribute('href', 'https://bridle-stellar.github.io/Bridle-Frontend/')
    expect(demo).toHaveAttribute('target', '_blank')
  })

  it('does not point to the demo from inside the demo', async () => {
    await renderHint(true)
    expect(screen.getByRole('link', { name: 'Register your agent' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /demo/ })).not.toBeInTheDocument()
  })
})
