import { test, expect } from '@playwright/test'

test('cancel and worker failures preserve the current game', async ({ page }) => {
  await page.route('**/*world.worker*.js', route => route.abort())
  await page.goto('./')
  await page.getByText('Maze generator').click()
  await page.getByRole('button', { name: 'Generate Maze' }).click()
  await expect(page.getByRole('alert')).toContainText('kept')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()).toHaveText('9')
  await page.unrouteAll()
  await page.locator('.grid45Select').first().selectOption('huge')
  await page.locator('.grid45SeedInput').fill('8')
  await page.getByRole('button', { name: 'Generate Maze' }).click()
  await page.getByRole('button', { name: 'Cancel generation' }).click({ timeout: 2000 })
  await expect(page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()).toHaveText('9')
})
