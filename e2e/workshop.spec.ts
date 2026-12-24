import { test, expect } from '@playwright/test'

test('Workshop teaches fire, equipment, filling water and opening the exit', async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('Step Mode').check()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Workshop' }).click()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.grid45EndTitle')).toHaveText('You Died!')
  await page.keyboard.press('Enter')
  for (const key of 'WWEESSNNESNEEEWWWWNNN') {
    await page.keyboard.press(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']['NESW'.indexOf(key)])
  }
  await expect(page.locator('.grid45EndTitle')).toHaveText('You Win!')
  await expect(page.locator('.grid45StatValue').first()).toHaveText('41')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  await expect(page.locator('.grid45PaletteButton img')).toHaveCount(35)
  const icons = await page.locator('.grid45PaletteButton img').evaluateAll(images =>
    images.map(image => (image as HTMLImageElement).src))
  expect(new Set(icons).size).toBe(35)
})
