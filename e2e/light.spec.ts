import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test('a pink ball keeps its lit side when it faces in each direction', async ({ page }) => {
  const level = JSON.parse(readFileSync('levels/workshop.json', 'utf8'))
  await page.goto('./')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  for (const facing of ['north', 'south', 'west', 'east']) {
    level.cells[1][4] = { mob: ['pink-ball', facing] }
    const name = facing + '.json'
    await page.locator('input[type=file]').setInputFiles({
      name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(level)),
    })
    await expect(page.getByText('Loaded ' + name)).toBeVisible()
    const contrast = await page.locator('.grid45Canvas').evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d')!
      const { width, height } = canvas
      const { data } = ctx.getImageData(0, 0, width, height)
      // Find the pink silhouette, then sample away from the white arrow.
      let left = width, top = height, right = 0, bottom = 0
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4
        const r = data[i], g = data[i + 1], b = data[i + 2]
        if (r < 120 || b < 85 || r < g * 1.6 || b < g * 1.36 || r < b * .85) continue
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x)
        bottom = Math.max(bottom, y)
      }
      if (right - left < 30) throw new Error('Could not find the pink ball')
      const brightness = (t: number) => {
        const x = Math.round(left + (right - left) * t)
        const y = Math.round(top + (bottom - top) * t)
        const i = 4 * (y * width + x)
        return data[i] + data[i + 1] + data[i + 2]
      }
      return brightness(.27) - brightness(.73)
    })
    expect(contrast, facing).toBeGreaterThan(60)
  }
})
