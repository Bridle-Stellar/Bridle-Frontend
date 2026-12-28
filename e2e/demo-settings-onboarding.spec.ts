import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function openDemo(page: Page) {
  await expect(page.getByRole('button', { name: 'Open demo dashboard' })).toBeVisible()
  await page.getByRole('button', { name: 'Open demo dashboard' }).click()
}

async function expectAxeClean(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(results.violations, 'axe violations').toEqual([])
}

test('Settings demo flow shows session, alerts, and agents with no axe violations', async ({ page }) => {
  await page.goto('/')
  await openDemo(page)
  await page.getByRole('link', { name: 'Settings' }).click()

  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(page.getByText('Connected wallet')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Disconnect' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: "Warn me when today's spend reaches" })).toBeVisible()
  await expect(page.getByText('Registered agents', { exact: true })).toBeVisible()
  await expectAxeClean(page)
})

test('Onboarding demo flow shows policy setup fields with no axe violations', async ({ page }) => {
  await page.goto('/onboarding')
  await openDemo(page)

  await expect(page.getByRole('heading', { name: "Set up your agent's spending policy" })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Daily cap in XLM' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Per-call max in XLM' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Destination label' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Destination Stellar address' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Start with spending halted' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign & set up policy' })).toBeDisabled()
  await expectAxeClean(page)
})