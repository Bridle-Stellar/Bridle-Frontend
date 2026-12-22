import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { json, mockBackend } from './test/mockFetch'
import { policy, summary } from './test/fixtures'
import { App } from './App'

vi.mock('./lib/freighter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./lib/freighter')>()),
  getConnectedWallet: vi.fn(async () => ({
    address: 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ',
    network: 'TESTNET',
    networkPassphrase: 'Test SDF Network ; September 2015',
  })),
  watchWallet: vi.fn(() => () => {}),
}))

vi.mock('./pages/OverviewPage', () => ({ OverviewPage: () => <h1>Overview stub</h1> }))
vi.mock('./pages/TransactionsPage', () => ({ TransactionsPage: () => <h1>Transactions stub</h1> }))
vi.mock('./pages/PolicyPage', () => ({ PolicyPage: () => <h1>Policy stub</h1> }))
vi.mock('./pages/SettingsPage', () => ({ SettingsPage: () => <h1>Settings stub</h1> }))
vi.mock('./pages/OnboardingPage', () => ({ OnboardingPage: () => <h1>Onboarding stub</h1> }))

function setupRoutes() {
  mockBackend({
    '/transactions/summary': () => json(summary()),
    '/policy': () => json(policy()),
  })
}

afterEach(() => {
  window.history.replaceState({}, '', '/')
})

describe('App routing', () => {
  it.each([
    ['/', 'Overview stub'],
    ['/transactions', 'Transactions stub'],
    ['/policy', 'Policy stub'],
    ['/settings', 'Settings stub'],
    ['/onboarding', 'Onboarding stub'],
  ])('lazy-loads %s', async (path, heading) => {
    window.history.replaceState({}, '', path)
    setupRoutes()
    render(<App />)
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
  })

  it('redirects an unknown path to the overview', async () => {
    window.history.replaceState({}, '', '/no-such-page')
    setupRoutes()
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Overview stub' })).toBeInTheDocument()
  })
})
