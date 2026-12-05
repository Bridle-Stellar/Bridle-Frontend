import { expect, test } from '@playwright/test'

// Blocked-payment shortcuts and per-agent spend, against the production
// demo build (seeded demo data: a 30 XLM payment blocked by the 25 XLM
// per-call max, and a payment to an unapproved destination, both today).

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open demo dashboard' }).click()
})

test('a blocked payment links to a filled-in confirm step that still waits for the owner', async ({ page }) => {
  await page.getByRole('link', { name: 'Transactions' }).click()
  await page.getByRole('link', { name: 'Raise per-call max →' }).first().click()

  await expect(page).toHaveURL(/\/policy$/)
  const dialog = page.getByRole('dialog', { name: 'Update per-call max?' })
  await expect(dialog).toContainText('25 XLM')
  await expect(dialog).toContainText('30 XLM')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()

  // Cancelling changes nothing.
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Current: 25 XLM')).toBeVisible()
})

test('an unapproved destination opens the allowlist form with the address filled in', async ({ page }) => {
  await page.getByRole('link', { name: 'Transactions' }).click()
  await page.getByRole('link', { name: 'Approve this destination →' }).first().click()
  await expect(page.getByRole('textbox', { name: 'Destination label' })).toBeFocused()
  await expect(page.getByRole('textbox', { name: 'Destination Stellar address' })).not.toHaveValue('')
})

test('overview shows spend today by agent', async ({ page }) => {
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'Spent today, by agent' }) })
  // Seeded approved spend today: 12.5 + 20 + 15 + 7.5 = 55 XLM, all from one agent.
  await expect(card).toContainText('55 XLM')
  await expect(card).toContainText('4 payments')
  await expect(card).toContainText('55% of cap')
})
