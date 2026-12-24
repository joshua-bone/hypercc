import { expect, test } from '@playwright/test'

test('seed 42 loads artwork and shows 12 chips', async ({ page }, info) => {
  const art = page.waitForResponse(r => r.url().includes('/artwork/tilesets/') && r.status() === 200)
  await page.goto('./')
  await art
  await page.locator('.grid45SeedInput').fill('42')
  await page.getByRole('button', { name: 'Generate Maze' }).click()
  await expect(page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()).toHaveText('12')
  await page.screenshot({ path: info.outputPath('seed-42.png') })
  await page.keyboard.press('ArrowRight')
  await page.screenshot({ path: info.outputPath('move.png') })
})
