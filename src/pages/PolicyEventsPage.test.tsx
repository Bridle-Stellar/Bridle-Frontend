import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { PolicyEventOut } from '../api/types'
import { DEST_A } from '../test/fixtures'
import { json, mockBackend } from '../test/mockFetch'
import { renderWithProviders } from '../test/renderWithProviders'
import { PolicyEventsPage } from './PolicyEventsPage'

function makeEvent(overrides: Partial<PolicyEventOut> = {}): PolicyEventOut {
  return {
    id: 'evt_1',
    event_type: 'daily_cap_updated',
    actor: DEST_A,
    token: 'native',
    old_value: '10000000',
    new_value: '25000000',
    tx_hash: 'abc123',
    created_at: '2026-04-01T12:00:00Z',
    ...overrides,
  }
}

describe('PolicyEventsPage', () => {
  it('renders decimal diffs for amount changes using DiffRow', async () => {
    mockBackend({
      '/policy/events': () =>
        json({
          items: [
            makeEvent({
              id: 'evt_1',
              event_type: 'daily_cap_updated',
              old_value: '10000000',
              new_value: '25000000',
            }),
            makeEvent({
              id: 'evt_2',
              event_type: 'per_call_max_updated',
              old_value: null,
              new_value: '5000000',
            }),
          ],
          total: 2,
          limit: 20,
          offset: 0,
        }),
    })

    renderWithProviders(<PolicyEventsPage />)

    expect(await screen.findByText('Policy history')).toBeInTheDocument()
    expect(screen.getByText('Daily cap')).toBeInTheDocument()
    expect(screen.getByText(/1 XLM/)).toBeInTheDocument()
    expect(screen.getByText(/2\.5 XLM/)).toBeInTheDocument()

    expect(screen.getByText('Per-call max')).toBeInTheDocument()
    expect(screen.getByText(/0\.5 XLM/)).toBeInTheDocument()
  })

  it('renders kill switch and allowlist diffs', async () => {
    mockBackend({
      '/policy/events': () =>
        json({
          items: [
            makeEvent({
              id: 'evt_ks',
              event_type: 'kill_switch_toggled',
              old_value: 'false',
              new_value: 'true',
            }),
            makeEvent({
              id: 'evt_al',
              event_type: 'allowlist_added',
              old_value: null,
              new_value: DEST_A,
            }),
          ],
          total: 2,
          limit: 20,
          offset: 0,
        }),
    })

    renderWithProviders(<PolicyEventsPage />)

    expect(await screen.findByText('Kill switch')).toBeInTheDocument()
    expect(screen.getByText(/Inactive/)).toBeInTheDocument()
    expect(screen.getByText(/Active/)).toBeInTheDocument()
    expect(screen.getByText('Allowlist added')).toBeInTheDocument()
  })

  it('renders empty state when no policy events exist', async () => {
    mockBackend({
      '/policy/events': () => json({ items: [], total: 0, limit: 20, offset: 0 }),
    })

    renderWithProviders(<PolicyEventsPage />)

    expect(await screen.findByText('No policy changes recorded yet.')).toBeInTheDocument()
  })

  it('shows error state and retries on failure', async () => {
    let calls = 0
    mockBackend({
      '/policy/events': () => {
        calls += 1
        if (calls === 1) return json({ detail: 'Server error' }, 500)
        return json({ items: [], total: 0, limit: 20, offset: 0 })
      },
    })

    const user = userEvent.setup()
    renderWithProviders(<PolicyEventsPage />)

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No policy changes recorded yet.')).toBeInTheDocument()
  })

  it('paginates when total exceeds page size', async () => {
    const user = userEvent.setup()
    mockBackend({
      '/policy/events': (url) => {
        const offset = Number(url.searchParams.get('offset') ?? 0)
        const count = offset === 0 ? 20 : 5
        const items = Array.from({ length: count }, (_, i) => makeEvent({ id: `evt_${offset + i}` }))
        return json({ items, total: 25, limit: 20, offset })
      },
    })

    renderWithProviders(<PolicyEventsPage />)

    expect(await screen.findByText('Showing 1–20 of 25')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Showing 21–25 of 25')).toBeInTheDocument()
  })
})
