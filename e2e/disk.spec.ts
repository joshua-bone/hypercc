import { expect, test } from '@playwright/test'

test('seed 42 loads artwork and shows 12 chips', async ({ page }, info) => {
  const art = page.waitForResponse(r => r.url().includes('/artwork/tilesets/') && r.status() === 200)
  await page.goto('./')
  await art
  await page.getByText('Maze generator').click()
  await page.locator('.grid45SeedInput').fill('42')
  await page.getByRole('button', { name: 'Generate Maze' }).click()
  await expect(page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()).toHaveText('12')
  await page.screenshot({ path: info.outputPath('seed-42.png') })
  await page.keyboard.press('ArrowRight')
  await page.screenshot({ path: info.outputPath('move.png') })
})

for (const [width, height] of [[390, 844], [768, 1024]]) {
  test('fits the game and editor at ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    const drawer = page.getByRole('button', { name: 'Options' })
    await expect(drawer).toBeVisible()
    await drawer.click()
    await page.getByLabel('Step Mode').check()
    await drawer.click()
    await page.getByRole('button', { name: 'Move east' }).click()
    await drawer.click()
    await expect(page.locator('.grid45StatValue').first()).toHaveText('2')
    await drawer.click()
    await page.screenshot({ path: info.outputPath('compact.png') })
    await page.getByRole('button', { name: 'Editor', exact: true }).click()
    await page.getByRole('button', { name: 'Tools' }).click()
    await expect(page.getByRole('button', { name: 'Playtest' })).toBeVisible()
    await page.getByRole('button', { name: 'Tools' }).click()
    await expect(page.locator('.grid45EditorPanel')).toBeHidden()
  })
}
