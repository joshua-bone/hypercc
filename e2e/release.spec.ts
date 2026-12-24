import { test, expect } from '@playwright/test'

test('stays playable without artwork downloads or Web Audio', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => Object.defineProperty(window, 'AudioContext', { value: undefined }))
  await page.route('**/artwork/**', route => route.abort())
  await page.goto('./')
  await expect(page.locator('.grid45InventoryIcon').first()).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()).toHaveText('5')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  await expect(page.locator('.grid45PaletteButton img')).toHaveCount(35)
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
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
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
    await page.clock.install()
    await page.goto('./')
    const chips = page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()
    await expect(page.locator('canvas').first()).toHaveJSProperty('width', 780)
    const options = page.getByRole('button', { name: 'Levels' })
    await options.click()
    await page.getByLabel('Step Mode').check()
    await options.click()
    await page.getByRole('button', { name: 'Move east' }).tap()
    await expect(chips).toHaveText('5')
    await page.getByRole('button', { name: 'Undo step' }).tap({ timeout: 2000 })
    await expect(chips).toHaveText('6')
    await page.getByRole('button', { name: 'Wait one tick' }).tap()
    await options.click()
    await expect(page.locator('.grid45StatValue').first()).toHaveText('1')
    await page.getByLabel('Step Mode').uncheck()
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('button', { name: 'Workshop' }).click()
    const up = page.getByRole('button', { name: 'Move west' })
    await up.hover()
    await page.clock.pauseAt(await page.evaluate(() => new Date(Date.now() + 1000).toISOString()))
    await page.mouse.down()
    await up.dispatchEvent('pointercancel', { pointerId: 1 })
    await page.clock.runFor(550)
    await page.mouse.up()
    await expect(page.locator('[title="Fire Boots"]')).not.toHaveClass(/Inactive/)
    await expect(page.locator('[title="Flippers"]')).toHaveClass(/Inactive/)
  })
})

for (const editor of [false, true]) {
  test('native controls keep Space and Enter after losing in ' + (editor ? 'playtest' : 'Home'), async ({ page }) => {
    await page.goto('./')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    if (editor) {
      await page.getByRole('button', { name: 'Menu', exact: true }).click()
      await button('Editor').click()
      await page.locator('input[type=file]').setInputFiles('levels/workshop.json')
      await expect(page.getByText('Loaded workshop.json')).toBeVisible()
      await button('Playtest').click()
    } else {
      await page.getByRole('button', { name: 'Menu', exact: true }).click()
      await button('Workshop').click()
    }
    await page.keyboard.press('ArrowDown')
    const title = page.locator('.grid45EndTitle')
    await expect(title).toBeVisible()
    await button('Sound settings').click()
    await page.getByLabel('Mute all').press('Space')
    await expect(page.getByLabel('Mute all')).toBeChecked()
    await expect(title).toBeVisible()
    await button('Open help').press('Enter')
    await expect(page.locator('.grid45HelpTitle')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(title).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(title).toBeHidden()
  })
}

test('two short touch taps cross two cells even with no tick between press and release', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  try {
    await page.clock.install()
    await page.goto('./')
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('button', { name: 'Workshop' }).click()
    const west = page.getByRole('button', { name: 'Move west' })
    await page.clock.pauseAt(await page.evaluate(() => new Date(Date.now() + 1000).toISOString()))
    await west.tap()
    await page.clock.runFor(210)
    await west.tap()
    await page.clock.runFor(600)
    await expect(page.locator('[title="Flippers"]')).not.toHaveClass(/Inactive/)
  } finally {
    await page.close()
  }
})

test('the robot keeps its scale when starting a step and crossing back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install()
  await page.addInitScript(() => {
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (...args) {
      // The footprint is tied to the robot's size, regardless of the pose.
      if (this.canvas.isConnected && Math.abs(args[2] / args[3] - 34 / 7) < 0.001) {
        this.canvas.dataset.footprint = String(args[2])
      }
      ellipse.apply(this, args)
    }
  })
  await page.goto('./')
  await page.getByLabel('Step Mode').check()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Lesson 1' }).click()
  await expect(page.locator('.grid45NavBrand img')).toBeVisible()
  await page.clock.pauseAt(await page.evaluate(() => new Date(Date.now() + 1000).toISOString()))
  const size = async () => Number(await page.locator('.grid45Canvas').getAttribute('data-footprint'))
  const original = await size()
  expect(original).toBeGreaterThan(0)
  for (const key of ['ArrowRight', 'ArrowLeft']) {
    await page.keyboard.press(key)
    expect(await size()).toBeCloseTo(original, 1)
    await page.clock.runFor(400)
    expect(await size()).toBeCloseTo(original, 1)
  }
})
