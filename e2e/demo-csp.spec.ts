import { expect, test } from '@playwright/test'

// The demo project serves the production demo build, which carries the
// build-time <meta> CSP from config/csp.ts. Walk every screen and the
// confirm dialog and fail on any CSP violation the browser reports.

test('production demo build runs every screen without a CSP violation', async ({ page }) => {
  await page.addInitScript(() => {
    const violations: string[] = []
    ;(window as unknown as { __cspViolations: string[] }).__cspViolations = violations
    document.addEventListener('securitypolicyviolation', (e) => {
      violations.push(`${e.violatedDirective} blocked ${e.blockedURI || '(inline)'}`)
    })
  })

  await page.goto('/')
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Open demo dashboard' }).click()
  await expect(page.getByRole('heading', { name: "Today's spending" })).toBeVisible()

  await page.getByRole('link', { name: 'Transactions' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('link', { name: 'Policy' }).click()
  await page.getByRole('button', { name: 'Stop all spending' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()

  const violations = await page.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations)
  expect(violations).toEqual([])
})
