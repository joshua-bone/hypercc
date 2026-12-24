import { test, expect } from '@playwright/test'

test('stays playable if an atlas is corrupt and Web Audio is unavailable', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => Object.defineProperty(window, 'AudioContext', { value: undefined }))
  await page.route('**/hyper/tiles.png*', route => route.fulfill({ body: 'broken', contentType: 'image/png' }))
  await page.goto('./')
  await expect(page.locator('.grid45InventoryFallback').first()).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()).toHaveText('9')
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  await expect(page.locator('.grid45PaletteButton').first()).toContainText('Floor')
  expect(errors).toEqual([])
})

test('reduced motion settles, focus stays in the mixer and editor visits leave one audio loop', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    const count = (delta: number) => {
      document.body.dataset.loops = String(Number(document.body.dataset.loops || 0) + delta)
    }
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) count(1)
      start.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.loop) count(-1)
      stop.apply(this, args)
    }
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Sound settings' }).click()
  await page.getByLabel('Music volume').press('ArrowRight')
  const body = page.locator('body')
  await expect(body).toHaveAttribute('data-loops', '1')
  await expect(page.locator('.grid45StatValue').first()).toHaveText('0')
  const hidden = (value: boolean) => page.evaluate(hide => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hide })
    document.dispatchEvent(new Event('visibilitychange'))
  }, value)
  await hidden(true)
  await expect(body).toHaveAttribute('data-loops', '0')
  await hidden(false)
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Editor', exact: true }).click()
    await expect(body).toHaveAttribute('data-loops', '0')
    await page.getByRole('button', { name: 'Playtest', exact: true }).click()
    await expect(body).toHaveAttribute('data-loops', '1')
    await page.keyboard.press('Escape')
    await expect(body).toHaveAttribute('data-loops', '0')
    await page.getByRole('button', { name: 'Home', exact: true }).click()
    await expect(body).toHaveAttribute('data-loops', '1')
  }
  await expect(page.locator('.grid45NavBrand img')).toBeVisible()
  const canvas = page.locator('canvas').first()
  const a = await canvas.screenshot()
  await page.waitForTimeout(350)
  expect(a.equals(await canvas.screenshot())).toBe(true)
})

test.describe('motion and touch at double pixel density', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: 'no-preference' })
  test('cancelling a held pointer releases movement, manual wait and undo work', async ({ page }) => {
    await page.goto('./')
    const chips = page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()
    await expect(page.locator('canvas').first()).toHaveJSProperty('width', 780)
    const options = page.getByRole('button', { name: 'Options' })
    await options.click()
    await page.getByLabel('Step Mode').check()
    await options.click()
    await page.getByRole('button', { name: 'Move east' }).tap()
    await expect(chips).toHaveText('9')
    await page.getByRole('button', { name: 'Undo step' }).tap({ timeout: 2000 })
    await expect(chips).toHaveText('10')
    await page.getByRole('button', { name: 'Wait one tick' }).tap()
    await options.click()
    await expect(page.locator('.grid45StatValue').first()).toHaveText('1')
    await page.getByLabel('Step Mode').uncheck()
    await page.getByRole('button', { name: 'Workshop' }).click()
    const up = page.getByRole('button', { name: 'Move west' })
    await up.hover()
    await page.mouse.down()
    await up.dispatchEvent('pointercancel', { pointerId: 1 })
    await page.waitForTimeout(550)
    await page.mouse.up()
    await expect(page.locator('[title="Fire Boots"]')).not.toHaveClass(/Inactive/)
    await expect(page.locator('[title="Flippers"]')).toHaveClass(/Inactive/)
  })
})
