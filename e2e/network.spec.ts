import { expect, test } from '@playwright/test'

// Real (non-demo) build with the test-only wallet seam (see
// src/lib/freighter.ts). The dashboard is configured for testnet.

const BACKEND = 'http://localhost:8000'
const OWNER = 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ'
// Shaped exactly like Bridle Backend 0.2.0's GET /policy: integer amounts,
// and native XLM reported as its testnet Stellar Asset Contract ID.
const POLICY = {
  owner: OWNER,
  agents: ['GBIKNGCKV37DYFTXGEPCNWEKBYH5ZWYA5K2WB62BJGR4M5YKSENNPUIX'],
  token: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
  daily_cap: 1000000000,
  per_call_max: 250000000,
  kill_switch_active: false,
  allowlist: [],
  spent_today: 0,
  remaining_today: 1000000000,
  period_start: '2026-12-05T00:00:00Z',
  fetched_at: '2026-12-05T10:00:00Z',
}

async function setUp(page: import('@playwright/test').Page, networkPassphrase: string, network: string) {
  await page.addInitScript((wallet) => {
    ;(window as unknown as { __BRIDLE_TEST_WALLET__: unknown }).__BRIDLE_TEST_WALLET__ = wallet
  }, { address: OWNER, network, networkPassphrase })
  // Only intercept Bridle Backend (VITE_BRIDLE_API_URL defaults to :8000);
  // a bare "**/policy/**" glob would also catch Vite's /src/components/policy/* modules.
  await page.route(`${BACKEND}/policy`, (route) => route.fulfill({ json: POLICY }))
  await page.route(`${BACKEND}/policy/**`, (route) => route.abort())
  await page.route(`${BACKEND}/transactions/summary`, (route) =>
    route.fulfill({ json: { period_start: '', period_end: '', token: 'native', total_spent: 0, cap: 1000000000, remaining: 1000000000 } }),
  )
  await page.route(`${BACKEND}/transactions?*`, (route) => route.fulfill({ json: { items: [], total: 0, limit: 8, offset: 0 } }))
}

test('shows the configured network everywhere and names it in every confirm step', async ({ page }) => {
  await setUp(page, 'Test SDF Network ; September 2015', 'TESTNET')
  await page.goto('/')
  await expect(page.getByText('TESTNET')).toBeVisible()
  await page.getByRole('button', { name: 'Connect Freighter' }).click()
  await expect(page.getByRole('banner').getByText('TESTNET')).toBeVisible()

  await page.getByRole('link', { name: 'Policy' }).click()
  await page.getByRole('button', { name: 'Stop all spending' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Signs on network')).toBeVisible()
  await expect(dialog.getByText('TESTNET')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Sign & stop spending' })).toBeEnabled()
})

test('reads a Bridle Backend 0.2.0 policy: XLM by contract ID, exact amounts, editable', async ({ page }) => {
  await setUp(page, 'Test SDF Network ; September 2015', 'TESTNET')
  await page.goto('/')
  await page.getByRole('button', { name: 'Connect Freighter' }).click()
  await page.getByRole('link', { name: 'Policy' }).click()
  await expect(page.getByRole('textbox', { name: 'Daily cap' })).toHaveValue('100')
  await expect(page.getByText('Current: 100 XLM')).toBeVisible()
  await expect(page.getByText('Editing is blocked for this token')).toHaveCount(0)
})

test('blocks signing and explains when Freighter is on mainnet', async ({ page }) => {
  const policyWrites: string[] = []
  page.on('request', (req) => {
    if (req.url().startsWith(`${BACKEND}/policy/`)) policyWrites.push(req.url())
  })
  await setUp(page, 'Public Global Stellar Network ; September 2015', 'PUBLIC')
  await page.goto('/')
  await page.getByRole('button', { name: 'Connect Freighter' }).click()

  await expect(page.getByText('Wrong network: Freighter is on MAINNET, expected TESTNET')).toBeVisible()

  await page.getByRole('link', { name: 'Policy' }).click()
  await page.getByRole('button', { name: 'Stop all spending' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('alert')).toContainText('Freighter is set to MAINNET, but this dashboard is set up for TESTNET.')
  await expect(dialog.getByRole('button', { name: 'Sign & stop spending' })).toBeDisabled()
  expect(policyWrites).toEqual([])
})
