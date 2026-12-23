import { expect, test, type Page } from '@playwright/test'

const CORE_PAGES = [
  { label: 'Overview', heading: "Today's spending" },
  { label: 'Transactions', heading: 'Transaction history' },
  { label: 'Policy', heading: 'Policy' },
  { label: 'Settings', heading: 'Settings' },
]

async function expectNoHorizontalScroll(page: Page) {
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }))

  expect(Math.max(widths.document, widths.body), 'page width should fit the viewport').toBeLessThanOrEqual(widths.viewport)
}

async function expectNavigationAccessible(page: Page) {
  const navigation = page.getByRole('navigation')
  await expect(navigation).toBeVisible()

  for (const { label } of CORE_PAGES) {
    await expect(navigation.getByRole('link', { name: label })).toBeInViewport({ ratio: 1 })
  }
}

test('375px demo viewport has no horizontal scroll and core navigation remains reachable', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Open demo dashboard' })).toBeVisible()
  await page.getByRole('button', { name: 'Open demo dashboard' }).click()

  for (const { label, heading } of CORE_PAGES) {
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    await expectNoHorizontalScroll(page)
    await expectNavigationAccessible(page)
    await page.getByRole('navigation').getByRole('link', { name: label }).click()
  }
})