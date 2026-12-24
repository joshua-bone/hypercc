import { expect, test } from '@playwright/test'

test('the disk uses independent vector layers without any image draws', async ({ page }, info) => {
  const requests: string[] = []
  page.on('request', req => { if (req.url().includes('/artwork/')) requests.push(req.url()) })
  await page.addInitScript(() => {
    const scale = CanvasRenderingContext2D.prototype.scale
    CanvasRenderingContext2D.prototype.scale = function (x, y) {
      if (Math.abs(x) !== Math.abs(y)) document.body.dataset.stretch = 'used'
      scale.call(this, x, y)
    }
    CanvasRenderingContext2D.prototype.drawImage = () => { document.body.dataset.sprite = 'used' }
  })
  await page.goto('./')
  await expect(page.locator('.grid45NavBrand img')).toBeVisible()
  expect(requests).toEqual([])
  await expect(page.locator('.grid45Terrain')).toBeVisible()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByText('Maze generator').click()
  await page.locator('.grid45SeedInput').fill('42')
  await page.getByRole('button', { name: 'Generate Maze' }).click()
  await expect(page.locator('[title="Chips Remaining"] .grid45InventoryCount').first()).toHaveText('12')
  await page.screenshot({ path: info.outputPath('seed-42.png') })
  await page.keyboard.press('ArrowRight')
  await page.screenshot({ path: info.outputPath('move.png') })
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Workshop' }).click()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  await expect(page.locator('.grid45PaletteButton img')).toHaveCount(35)
  await expect(page.locator('body')).not.toHaveAttribute('data-sprite', 'used')
  await expect(page.locator('body')).not.toHaveAttribute('data-stretch', 'used')
  expect(requests).toEqual([])
})

for (const [width, height] of [[390, 844], [768, 1024]]) {
  test('fits the game and editor at ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    const drawer = page.getByRole('button', { name: 'Levels' })
    await expect(drawer).toBeVisible()
    await drawer.click()
    await page.getByLabel('Step Mode').check()
    await drawer.click()
    await page.getByRole('button', { name: 'Move east' }).click()
    await drawer.click()
    await expect(page.locator('.grid45StatValue').first()).toHaveText('2')
    await drawer.click()
    await page.screenshot({ path: info.outputPath('compact.png') })
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('button', { name: 'Editor', exact: true }).click()
    await page.getByRole('button', { name: 'Tools' }).click()
    await expect(page.getByRole('button', { name: 'Playtest' })).toBeVisible()
    await page.getByRole('button', { name: 'Tools' }).click()
    await expect(page.locator('.grid45EditorPanel')).toBeHidden()
  })
}

test('idle motion changes the robot while the terrain stays fixed until a move', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install()
  await page.goto('./')
  await expect(page.locator('.grid45NavBrand img')).toBeVisible()
  await page.clock.pauseAt(await page.evaluate(() => new Date(Date.now() + 1000).toISOString()))
  const sample = () => page.evaluate(() => {
    const read = (layer: string) => {
      const canvas = document.querySelector<HTMLCanvasElement>(layer)!
      const ctx = canvas.getContext('2d')!
      // Sample a band through the robot, not the animated pickups.
      const pixels = ctx.getImageData(876, 444, 100, 116).data
      return pixels.reduce((sum, v, i) => (sum + (i + 1) * v) >>> 0, 0)
    }
    return { actor: read('.grid45Canvas'), ground: read('.grid45Terrain') }
  })
  const initial = await sample()
  expect(initial.actor).toBeGreaterThan(0)
  await page.clock.runFor(420)
  const idle = await sample()
  expect(idle.actor).not.toBe(initial.actor)
  expect(idle.ground).toBe(initial.ground)
  await page.keyboard.press('ArrowRight')
  await page.clock.runFor(400)
  expect((await sample()).ground).not.toBe(initial.ground)
})
