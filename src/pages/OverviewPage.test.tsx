import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, mockBackend, mockBackendDown } from '../test/mockFetch'
import { policy, summary, tx } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { OverviewPage } from './OverviewPage'

function happyRoutes(overrides: Record<string, () => Response> = {}) {
  return {
    '/transactions/summary': () => json(summary()),
    '/transactions': (url: URL) =>
      url.searchParams.get('status') === 'rejected'
        ? json({ items: [tx({ id: 'r1', status: 'rejected', rejection_reason: 'daily_cap_exceeded' })], total: 1, limit: 1, offset: 0 })
        : json({ items: [tx()], total: 1, limit: 8, offset: 0 }),
    '/policy': () => json(policy()),
    ...overrides,
  }
}

describe('OverviewPage', () => {
  it('shows a loading state first, then today’s spend against the cap', async () => {
    mockBackend(happyRoutes())
    renderWithProviders(<OverviewPage />)
    expect(screen.getByText('Loading overview…')).toBeInTheDocument()
    expect(await screen.findByText('55 XLM')).toBeInTheDocument()
    expect(screen.getByText(/of/)).toHaveTextContent('of 100 XLM daily cap')
    expect(screen.getByRole('progressbar', { name: 'Share of daily cap spent' })).toHaveAttribute('aria-valuenow', '55')
  })

  it('shows the most recent blocked payment in plain language', async () => {
    mockBackend(happyRoutes())
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText("This would put today's spending over the daily limit.")).toBeInTheDocument()
  })

  it('shows a plain-language error with a retry when the backend is unreachable', async () => {
    mockBackendDown()
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText("Can't reach Bridle right now")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.queryByText(/TypeError|Failed to fetch/)).not.toBeInTheDocument()
  })

  it('shows the emergency-stop banner when the kill switch is on', async () => {
    mockBackend(happyRoutes({ '/policy': () => json(policy({ kill_switch_active: true })) }))
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText('Emergency stop is ON — no payments can go through')).toBeInTheDocument()
  })

  it('says it can’t confirm policy (never assumes "off") when GET /policy is missing', async () => {
    mockBackend(happyRoutes({ '/policy': () => json({ detail: 'Not Found' }, 404) }))
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText("Can't confirm current policy details")).toBeInTheDocument()
  })

  it('offers guided setup when no policy has been configured yet', async () => {
    mockBackend(happyRoutes({ '/policy': () => json(policy({ daily_cap: '0', allowlist: [] })) }))
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByRole('link', { name: 'Set up policy →' })).toHaveAttribute('href', '/onboarding')
  })
})

describe('OverviewPage backend errors (Bridle Backend v0.2 auth and rate limits)', () => {
  it('explains a 401 without showing the raw status', async () => {
    mockBackend({ '/transactions/summary': () => json({ detail: 'Not authenticated' }, 401) })
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText(/Disconnect and reconnect your wallet/)).toBeInTheDocument()
    expect(screen.queryByText(/failed with 401/)).not.toBeInTheDocument()
  })

  it('explains a 429 with the Retry-After wait, and does not hammer the backend', async () => {
    const spy = mockBackend({ '/transactions/summary': () => json({ detail: 'Too Many Requests' }, 429, { 'Retry-After': '30' }) })
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText('Bridle Backend is receiving too many requests right now. Wait 30 seconds, then try again.')).toBeInTheDocument()
    expect(spy.mock.calls.filter(([u]) => String(u).includes('/transactions/summary'))).toHaveLength(1)
  })
})
