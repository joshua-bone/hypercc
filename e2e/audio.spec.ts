import { test, expect } from '@playwright/test'

test('a gesture starts one song, Help pauses and volume persists', async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      document.body.dataset[this.loop ? 'songs' : 'effects'] =
        String(Number(document.body.dataset[this.loop ? 'songs' : 'effects'] || 0) + 1)
      original.apply(this, args)
    }
  })
  await page.goto('./')
  const body = page.locator('body')
  await expect(body).not.toHaveAttribute('data-songs')
  await page.keyboard.press('ArrowRight')
  await expect(body).toHaveAttribute('data-songs', '1')
  await expect(body).toHaveAttribute('data-effects', '1')
  await page.getByRole('button', { name: 'Open help' }).click()
  await page.keyboard.press('Escape')
  await expect(body).toHaveAttribute('data-songs', '2')
  await page.getByRole('button', { name: 'Sound settings' }).click()
  await page.getByLabel('Music volume').fill('17')
  await page.getByLabel('Mute all').check()
  await page.reload()
  await page.getByRole('button', { name: 'Sound settings' }).click()
  await expect(page.getByLabel('Music volume')).toHaveValue('17')
  await expect(page.getByLabel('Mute all')).toBeChecked()
  await page.getByRole('button', { name: 'Sound settings' }).click()
  await page.keyboard.press('ArrowRight')
  await expect(body).not.toHaveAttribute('data-songs')
})

test('two-tick step requests one effect, no music, and tolerates a missing file', async ({ page }) => {
  let pickups = 0
  let songs = 0
  await page.route('**/audio/**', route => {
    if (route.request().url().includes('pickup')) pickups++
    if (route.request().url().includes('music')) songs++
    return route.abort()
  })
  await page.goto('./')
  await page.getByLabel('Step Mode').check()
  await page.locator('canvas').first().click()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => pickups).toEqual(1)
  await expect(page.locator('.grid45StatValue').first()).toHaveText('2')
  expect(songs).toBe(0)
})
