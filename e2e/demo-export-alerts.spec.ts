import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

// CSV export and in-app alerts, against the production demo build.

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open demo dashboard' }).click()
})

test('exports the filtered transaction list as CSV', async ({ page }) => {
  await page.getByRole('link', { name: 'Transactions' }).click()
  await page.getByRole('combobox', { name: /status/i }).selectOption('rejected')
  await expect(page.getByText('1–5 of 5')).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^bridle-transactions-\d{4}-\d{2}-\d{2}\.csv$/)
  await expect(page.getByRole('status').filter({ hasText: 'Exported 5 transactions.' })).toBeVisible()

  const csv = (await readFile((await download.path())!, 'utf8')).replace(/^﻿/, '')
  const lines = csv.trimEnd().split('\r\n')
  expect(lines[0]).toBe(
    'created_at_utc,id,status,amount,token,amount_raw_units,destination,agent,rejection_reason,reason,detail,payment_tx_hash,contract_tx_hash,source',
  )
  expect(lines).toHaveLength(6)
  for (const line of lines.slice(1)) {
    expect(line).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z,demo-tx-\d{3},rejected,/)
  }
  // The demo's 30 XLM payment over the 25 XLM per-call max, as an exact decimal and raw units.
  expect(csv).toContain(',rejected,30,native,300000000,')
})

test('alerts when spend crosses the chosen threshold, and when the emergency stop changes', async ({ page }) => {
  // Demo spend today is 55% of the cap: under the default 80% threshold.
  await expect(page.getByRole('heading', { name: "Today's spending" })).toBeVisible()
  await expect(page.getByText(/of today's daily cap is used/)).toHaveCount(0)

  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('combobox', { name: "Warn me when today's spend reaches" }).selectOption('50')
  await expect(page.getByText("55% of today's daily cap is used")).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss spend alert' }).click()
  await expect(page.getByText("55% of today's daily cap is used")).toHaveCount(0)

  await page.getByRole('link', { name: 'Policy' }).click()
  await page.getByRole('button', { name: 'Stop all spending' }).click()
  await page.getByRole('button', { name: 'Sign & stop spending' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'The emergency stop was turned on' })).toBeVisible()
})
