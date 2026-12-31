import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { json, mockBackend, mockBackendDown } from '../test/mockFetch'
import { AGENT, policy, summary, tx } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { OverviewPage } from './OverviewPage'

function happyRoutes(overrides: Record<string, (url: URL) => Response> = {}) {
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
    expect(screen.getByText(/daily cap$/)).toHaveTextContent('of 100 XLM daily cap')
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

  it('tells a new owner what to do next when there is no activity', async () => {
    mockBackend(happyRoutes({ '/transactions': () => json({ items: [], total: 0, limit: 8, offset: 0 }) }))
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText('No activity yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Register your agent' })).toHaveAttribute('href', '/settings')
  })
})

describe('OverviewPage backend errors (Bridle Backend v0.2 auth and rate limits)', () => {
  it('explains a 401 as a missing API key, with the request ID, without showing the raw status', async () => {
    mockBackend({
      '/transactions/summary': () =>
        json(
          { detail: { error: 'unauthorized', message: 'Missing or invalid API key. Send it in the X-API-Key header.' } },
          401,
          { 'WWW-Authenticate': 'X-API-Key', 'X-Request-ID': 'req-401' },
        ),
    })
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText(/needs an API key .* VITE_BRIDLE_API_KEY.* Request ID: req-401/)).toBeInTheDocument()
    expect(screen.queryByText(/failed with 401/)).not.toBeInTheDocument()
  })

  it('explains a 429 with the Retry-After wait, and does not hammer the backend', async () => {
    const spy = mockBackend({ '/transactions/summary': () => json({ detail: 'Too Many Requests' }, 429, { 'Retry-After': '30' }) })
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText('Bridle Backend is receiving too many requests right now. Wait 30 seconds, then try again.')).toBeInTheDocument()
    expect(spy.mock.calls.filter(([u]) => String(u).includes('/transactions/summary'))).toHaveLength(1)
  })
})

describe('OverviewPage: blocked-payment shortcut and spend by agent', () => {
  it('links the most recent blocked payment to the policy change that would fix it', async () => {
    mockBackend(happyRoutes())
    renderWithProviders(<OverviewPage />)
    const link = await screen.findByRole('link', { name: 'Raise daily cap →' })
    expect(link).toHaveAttribute('href', '/policy?fix=daily-cap&amount=125000000')
  })

  it("shows each agent's approved spend today against the shared cap, asking only for today's approved payments", async () => {
    const fetchSpy = mockBackend(
      happyRoutes({
        '/transactions': (url: URL) =>
          url.searchParams.get('status') === 'approved'
            ? json({ items: [tx({ amount: 300_000_000 }), tx({ id: 'tx-2', amount: 100_000_000 })], total: 2, limit: 200, offset: 0 })
            : json({ items: [], total: 0, limit: 8, offset: 0 }),
      }),
    )
    renderWithProviders(<OverviewPage />)
    // The loading placeholder has the same heading, so wait for the data itself.
    const card = (await screen.findByText('2 payments')).closest('section')!
    expect(card).toHaveTextContent('Spent today, by agent')
    expect(card).toHaveTextContent('GBIKNG…NNPUIX')
    expect(card).toHaveTextContent('2 payments')
    expect(card).toHaveTextContent('40 XLM')
    expect(card).toHaveTextContent('40% of cap')
    expect(card).not.toHaveTextContent('may be low')

    const agentQuery = fetchSpy.mock.calls
      .map(([input]) => new URL(String(input)))
      .find((url) => url.pathname === '/transactions' && url.searchParams.get('status') === 'approved')!
    expect(agentQuery.searchParams.get('limit')).toBe('200')
    expect(agentQuery.searchParams.get('start_date')).toMatch(/T00:00:00\.000Z$/)
  })

  it('says the totals may be low when today has more approved payments than one page holds', async () => {
    mockBackend(
      happyRoutes({
        '/transactions': (url: URL) =>
          url.searchParams.get('status') === 'approved'
            ? json({ items: [tx()], total: 250, limit: 200, offset: 0 })
            : json({ items: [], total: 0, limit: 8, offset: 0 }),
      }),
    )
    renderWithProviders(<OverviewPage />)
    expect(await screen.findByText(/Counted from the 1 most recent of 250 approved payments today, so these totals may be low/)).toBeInTheDocument()
  })

  it('loads per-agent totals for a chosen range from the backend summary endpoint', async () => {
    const user = userEvent.setup()
    const fetchSpy = mockBackend(
      happyRoutes({
        '/transactions/summary': (url: URL) => {
          if (url.searchParams.has('start_date')) {
            return json(
              summary({
                total_spent: 800_000_000,
                by_agent: [{ agent: AGENT, total_spent: '800000000', payment_count: 5 }],
              }),
            )
          }
          return json(summary())
        },
      }),
    )

    renderWithProviders(<OverviewPage />)
    await screen.findByRole('heading', { name: 'Spent today, by agent' })

    await user.click(screen.getByRole('button', { name: '7 days' }))

    const card = (await screen.findByRole('heading', { name: 'Spent in last 7 days, by agent' })).closest('section')!
    expect(await screen.findByText('5 payments')).toBeInTheDocument()
    expect(card).toHaveTextContent('80 XLM')
    expect(card).toHaveTextContent('100% of total')

    const rangeCall = fetchSpy.mock.calls
      .map(([input]) => new URL(String(input)))
      .find((url) => url.pathname === '/transactions/summary' && url.searchParams.has('start_date'))
    expect(rangeCall).toBeDefined()
    expect(rangeCall?.searchParams.get('end_date')).toMatch(/T00:00:00\.000Z$/)
  })

  it('shows an error state with retry when the range summary endpoint fails', async () => {
    const user = userEvent.setup()
    mockBackend(
      happyRoutes({
        '/transactions/summary': (url: URL) =>
          url.searchParams.has('start_date') ? json({ detail: 'Internal Server Error' }, 500) : json(summary()),
      }),
    )

    renderWithProviders(<OverviewPage />)
    await screen.findByRole('heading', { name: 'Spent today, by agent' })

    await user.click(screen.getByRole('button', { name: '30 days' }))

    expect(await screen.findByText(/Bridle Backend ran into a problem/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
