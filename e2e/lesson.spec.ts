import { expect, test } from '@playwright/test'

// Camera-relative moves to the nearest accessible uncollected object, then the exit.
const lesson = 'ENSSNWWNSSSSSNNNNNNNNEWWESSSSSEEEEWWWNNWNNNSSSSSSSSEWWENNNNNEEEENSSNWWWWSSEEEEWWWNNEEEWWWSEE'
const arrows = { E: 'ArrowRight', W: 'ArrowLeft', N: 'ArrowUp', S: 'ArrowDown' }

test('play the authored lesson through the editor, undo and replay', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  await page.locator('input[type=file]').setInputFiles('levels/lesson_1.json')
  await expect(page.getByText('Loaded lesson_1.json')).toBeVisible()
  await page.getByLabel('Step', { exact: true }).check()
  await page.getByRole('button', { name: 'Playtest' }).click()
  const chips = page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()
  for (const key of ['ArrowLeft', 'ArrowRight']) {
    await page.keyboard.press(key)
    await expect(chips).toHaveText('9')
    await page.keyboard.press('z')
    await expect(chips).toHaveText('10')
  }
  for (const direction of lesson) await page.keyboard.press(arrows[direction as keyof typeof arrows])
  await expect(page.locator('.grid45EndTitle')).toHaveText('You Win!')
  await expect(page.locator('.grid45StatValue').first()).toHaveText('183')
  await page.keyboard.press('Enter')
  await expect(chips).toHaveText('10')
  await expect(page.locator('.grid45StatValue').first()).toHaveText('0')
})

test('Home opens and restarts the lesson independently of the editor', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Lesson 1', exact: true }).click()
  const chips = page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()
  await expect(chips).toHaveText('10')
  await page.keyboard.press('ArrowRight')
  await expect(chips).toHaveText('9')
  await page.getByRole('button', { name: 'Restart Map' }).click()
  await expect(chips).toHaveText('10')
})
