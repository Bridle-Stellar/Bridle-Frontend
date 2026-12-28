import { expect, test } from '@playwright/test'

test('demo simulator previews allowed and blocked payments', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open demo dashboard' }).click()
  await page.getByRole('link', { name: 'Simulator' }).click()
  await expect(page.getByRole('heading', { name: 'Payment simulator' })).toBeVisible()

  const destination = page.getByRole('combobox', { name: 'Destination' })
  const amount = page.getByRole('textbox', { name: 'Amount in XLM' })
  const result = page.getByRole('status')

  await destination.fill('GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO')
  await amount.fill('1')
  await page.getByRole('button', { name: 'Check payment' }).click()
  await expect(result).toContainText('This payment would be allowed')

  await destination.fill('GBIUNIILM7UWHF6UAJIOSKTNDFQAGLXAPBQJ37N5TPJKPX5FH675OYKE')
  await page.getByRole('button', { name: 'Check payment' }).click()
  await expect(result).toContainText('This payment would be blocked')
  await expect(result).toContainText("This destination hasn't been approved yet, so the payment was blocked.")
})