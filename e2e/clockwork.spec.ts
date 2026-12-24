import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const routes: string[] = JSON.parse(readFileSync('e2e/clockwork-routes.json', 'utf8'))

test('campaign advances, remembers clears and releases the full-cell socket', async ({ page }) => {
  await page.addInitScript(() => {
    const fill = CanvasRenderingContext2D.prototype.fill
    CanvasRenderingContext2D.prototype.fill = function (...args: Parameters<typeof fill>) {
      // Level one has exactly one foreground gate and no doors.
      if (this.canvas.classList.contains('grid45Canvas') && args[0] instanceof Path2D &&
          this.getTransform().isIdentity) this.canvas.dataset.gate = 'drawn'
      fill.apply(this, args)
    } as typeof fill
  })
  await page.goto('./')
  await expect(page.locator('.levelHeading strong')).toHaveText('First Light')
  await expect(page.locator('.campaignLevels button')).toHaveCount(20)
  for (const name of ['Editor', 'Workshop', 'Lesson 1']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeHidden()
  }
  await expect(page.getByText('Maze generator')).toBeHidden()
  await page.getByLabel('Step Mode').check()
  const canvas = page.locator('.grid45Canvas')
  await expect(canvas).toHaveAttribute('data-gate', 'drawn')
  await canvas.click()
  await page.keyboard.press('Space')
  await expect(page.locator('.grid45StatValue').first()).toHaveText('1')
  await expect(page.locator('.levelGoal')).toContainText('6 more chips')
  for (const direction of routes[0]) {
    await canvas.evaluate(c => c.removeAttribute('data-gate'))
    await page.keyboard.press(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']['NESW'.indexOf(direction)])
  }
  await expect(canvas).not.toHaveAttribute('data-gate', 'drawn')
  await page.getByRole('button', { name: 'Next level' }).click()
  await expect(page.locator('.levelHeading strong')).toHaveText('The Blue Bend')
  await page.reload()
  await expect(page.locator('.campaignLevels [aria-current]')).toHaveText('02')
  await expect(page.locator('.campaignProgress')).toContainText('1 / 20')
  await expect(page.locator('.levelHeading strong')).toHaveText('The Blue Bend')
  await page.getByRole('button', { name: /20 · Midnight/ }).click()
  await expect(page.locator('.levelHeading strong')).toHaveText('Midnight at the Orrery')
  await page.getByRole('button', { name: 'Restart Map' }).click()
  await expect(page.locator('.levelHeading strong')).toHaveText('Midnight at the Orrery')
})

test('the phone drawer closes for play and the next level fits on screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Levels').click()
  await page.getByLabel('Step Mode').check()
  await button('01 · First Light').click()
  await expect(page.locator('.grid45Hud')).toBeHidden()
  for (const code of routes[0]) await button('Move ' + ['north', 'east', 'south', 'west']['NESW'.indexOf(code)]).click()
  await expect(page.locator('.grid45EndOverlay')).toBeInViewport({ ratio: .99 })
  await button('Next level').click()
  await button('Levels').click()
  await expect(page.locator('.campaignLevels [aria-current]')).toHaveText('02')
})

test('an old save does not clear the expanded levels and Menu pauses play', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('hypercc.clockwork.v1', '[1,2]'))
  await page.goto('./')
  await expect(page.locator('.levelHeading strong')).toHaveText('First Light')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Game menu' })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator('.grid45StatValue').first()).toHaveText('0')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Workshop' }).click()
  await expect(page.locator('.levelHeading strong')).toHaveText('Workshop')
  await page.getByRole('button', { name: /03 · Turning Stair/ }).click()
  await expect(page.locator('.levelHeading strong')).toHaveText('Turning Stair')
})

test('the shaft and teeth carry the key color in the editor', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  for (const color of ['Red', 'Blue', 'Green', 'Yellow']) {
    const samples = await page.getByRole('button', { name: color + ' Key' }).locator('img').evaluate(async img => {
      await img.decode()
      const raster = document.createElement('canvas')
      raster.width = raster.height = 112
      const ctx = raster.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      return [[24, 0], [44, 12]].map(([x, y]) => {
        const u = 56 + 1.06 * (x * Math.cos(.62) + y * Math.sin(.62))
        const v = 56 + 1.06 * (-x * Math.sin(.62) + y * Math.cos(.62))
        return Array.from(ctx.getImageData(u, v, 1, 1).data)
      })
    })
    for (const [r, g, b] of samples) {
      expect(color === 'Yellow' ? Math.min(r, g) - b : color === 'Red' ? r - Math.max(g, b)
        : color === 'Green' ? g - Math.max(r, b) : b - Math.max(r, g), color).toBeGreaterThan(20)
    }
  }
})

test('a rolling ball travels through its recovery tick', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install()
  await page.goto('./')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  const level = JSON.parse(readFileSync('levels/workshop.json', 'utf8'))
  level.cells[1][4] = { mob: ['pink-ball', 'east'] }
  level.cells[5].length = level.cells[10].length = 4
  await page.locator('input[type=file]').setInputFiles({
    name: 'roll.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(level)),
  })
  await expect(page.getByText('Loaded roll.json')).toBeVisible()
  await page.getByRole('button', { name: 'Playtest', exact: true }).click()
  const canvas = page.locator('.grid45Canvas')
  await canvas.click()
  await page.clock.pauseAt(await page.evaluate(() => new Date(Date.now() + 1000).toISOString()))
  const centerX = () => canvas.evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
    let count = 0, sum = 0
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2]
      if (r < 120 || b < 85 || r < g * 1.6 || b < g * 1.36 || r < b * .85) continue
      sum += (i / 4) % width
      count++
    }
    return sum / count
  })
  const start = await centerX()
  await page.keyboard.press('Space')
  await page.clock.runFor(164)
  const early = await centerX()
  await page.clock.runFor(60)
  const middle = await centerX()
  await page.clock.runFor(64)
  const late = await centerX()
  expect(early - start).toBeGreaterThan(6)
  expect(middle - early).toBeGreaterThan(6)
  expect(late - middle).toBeGreaterThan(6)
})
