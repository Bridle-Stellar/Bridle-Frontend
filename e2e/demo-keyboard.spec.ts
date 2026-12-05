import { expect, test, type Locator } from '@playwright/test'

// Keyboard-only use of the confirm dialog that guards every signature,
// against the production demo build.

async function outlineOf(locator: Locator) {
  return locator.evaluate((el) => {
    const style = getComputedStyle(el)
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) }
  })
}

test('confirm dialog: focus trap, Escape closes, focus returns, visible focus ring', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open demo dashboard' }).click()
  await page.getByRole('link', { name: 'Policy' }).click()

  // Reach the emergency-stop button by keyboard only.
  const stopButton = page.getByRole('button', { name: 'Stop all spending' })
  await expect(stopButton).toBeVisible()
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    if (await stopButton.evaluate((el) => el === document.activeElement)) break
  }
  await expect(stopButton).toBeFocused()
  const ring = await outlineOf(stopButton)
  expect(ring.style).not.toBe('none')
  expect(ring.width).toBeGreaterThanOrEqual(2)

  // Open with Enter: focus moves into the dialog, onto the safe choice.
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  const confirm = dialog.getByRole('button', { name: 'Sign & stop spending' })
  await expect(cancel).toBeFocused()

  // Tab and Shift+Tab cycle inside the dialog only.
  await page.keyboard.press('Tab')
  await expect(confirm).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(confirm).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(cancel).toBeFocused()

  // Escape closes without signing, and focus goes back to the opener.
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(stopButton).toBeFocused()
  await expect(page.getByRole('button', { name: 'Stop all spending' })).toBeVisible()

  // Text inputs also get a visible ring on focus.
  const dailyCap = page.getByRole('textbox', { name: 'Daily cap' })
  await dailyCap.focus()
  const inputRing = await outlineOf(dailyCap)
  expect(inputRing.style).not.toBe('none')
})
