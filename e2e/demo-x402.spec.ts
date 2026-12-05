import { expect, test } from '@playwright/test'

// The demo data includes one x402 payment (yesterday), shaped exactly as
// Bridle Backend 0.2.0 records it: approved, no payment hash, detail "x402: ...".

test('an x402 payment is labelled as authorized and settled by the API', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open demo dashboard' }).click()
  await page.getByRole('link', { name: 'Transactions' }).click()
  const badge = page.getByRole('table').getByText('x402 · authorized, settled by the API')
  await expect(badge).toHaveCount(1)
  await expect(badge).toHaveAttribute('title', /facilitator settled the transfer/)
})
