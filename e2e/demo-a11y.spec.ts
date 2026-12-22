import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type TestInfo } from '@playwright/test'

// Accessibility checks (axe-core) for every screen of the production demo
// build, in both colour schemes (contrast differs between them). Fails on
// any serious or critical violation. Set A11Y_REPORT_ONLY=1 to log counts
// without failing (used to record the before/after numbers in PRs).

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const BLOCKING = new Set(['serious', 'critical'])

async function scan(page: Page, testInfo: TestInfo, label: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    nodes: v.nodes.length,
    targets: v.nodes.slice(0, 5).map((n) => `${n.target.join(' ')} :: ${(n.any[0]?.message ?? '').slice(0, 140)}`),
  }))
  const blocking = summary.filter((v) => v.impact && BLOCKING.has(v.impact))
  const scheme = (await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)) ? 'dark' : 'light'
  console.log(
    `[a11y] ${scheme} ${label}: ${results.violations.length} violation rule(s), ${blocking.length} serious/critical` +
      (summary.length ? `\n${JSON.stringify(summary, null, 2)}` : ''),
  )
  await testInfo.attach(`axe-${label}`, { body: JSON.stringify(results.violations, null, 2), contentType: 'application/json' })
  if (!process.env.A11Y_REPORT_ONLY) {
    expect(blocking, `serious/critical axe violations on "${label}"`).toEqual([])
  }
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme })

    test('every demo screen has no serious or critical axe violations', async ({ page }, testInfo) => {
      await page.goto('/')
      await expect(page.getByRole('button', { name: 'Open demo dashboard' })).toBeVisible()
      await scan(page, testInfo, 'connect')

      await page.getByRole('button', { name: 'Open demo dashboard' }).click()
      await expect(page.getByRole('heading', { name: "Today's spending" })).toBeVisible()
      await expect(page.getByText('Recent activity')).toBeVisible()
      await scan(page, testInfo, 'overview')

      await page.getByRole('link', { name: 'Transactions' }).click()
      await expect(page.getByRole('table')).toBeVisible()
      await scan(page, testInfo, 'transactions')

      await page.getByLabel('Destination').fill('no-match')
      await expect(page.getByText('No transactions match these filters.')).toBeVisible()
      await scan(page, testInfo, 'transactions-filtered-empty')
      await testInfo.attach('filtered-empty', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })
      await page.getByRole('button', { name: 'Clear transaction filters' }).click()
      await expect(page.getByLabel('Destination')).toHaveValue('')
      await expect(page.getByText('No transactions match these filters.')).not.toBeVisible()

      await page.getByRole('link', { name: 'Policy' }).click()
      await expect(page.getByRole('heading', { name: 'Policy' })).toBeVisible()
      await scan(page, testInfo, 'policy')

      const dailyCap = page.getByRole('textbox', { name: 'Daily cap' })
      await dailyCap.fill('150')
      await dailyCap.locator('xpath=..').getByRole('button', { name: 'Save' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await scan(page, testInfo, 'policy-confirm-dialog')
      await page.getByRole('button', { name: 'Cancel' }).click()

      await page.getByRole('button', { name: 'Stop all spending' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await scan(page, testInfo, 'kill-switch-dialog')
      await page.getByRole('button', { name: 'Sign & stop spending' }).click()
      await expect(page.getByRole('button', { name: 'Resume spending' })).toBeVisible()

      await page.getByRole('link', { name: 'Overview' }).click()
      await expect(page.getByText('Emergency stop is ON')).toBeVisible()
      await scan(page, testInfo, 'overview-emergency-stop')

      await page.getByRole('link', { name: 'Settings' }).click()
      await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
      await scan(page, testInfo, 'settings')

      // Both in-app alerts on screen: the emergency stop just changed, and
      // a 50% spend threshold is below the demo's 55% spent.
      await page.getByRole('combobox', { name: "Warn me when today's spend reaches" }).selectOption('50')
      await expect(page.getByText("55% of today's daily cap is used")).toBeVisible()
      await expect(page.getByText('The emergency stop was turned on')).toBeVisible()
      await scan(page, testInfo, 'alerts')

      // A full page load resets the demo session, so reconnect on the onboarding URL.
      await page.goto('/onboarding')
      await page.getByRole('button', { name: 'Open demo dashboard' }).click()
      await expect(page.getByRole('heading', { name: "Set up your agent's spending policy" })).toBeVisible()
      await scan(page, testInfo, 'onboarding')
    })
  })
}
