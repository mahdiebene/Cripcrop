import { animationView } from './animation-view.mjs'
import assert from 'node:assert/strict'
await animationView(
  async ({ page, frame, capture, press, read, errors, p }) => {
    await frame(55)
    await press('home', 'garage')
    for (let i = 0; i < 16; i++) await frame(64)
    await capture('studio', true)
    assert.equal(await page.locator('.rack canvas').count(), 12)
    assert(await page.locator('.mount').isDisabled())
    const first = await page.screenshot()
    console.log('Garage and 12 thumbnails loaded')
    const studio = page.locator('#studio canvas')
    const bounds = await studio.boundingBox()
    await page.mouse.move(bounds.x + 110, bounds.y + 70)
    await page.mouse.down()
    await page.mouse.move(bounds.x + 288, bounds.y + 112)
    await frame(64)
    await page.mouse.up()
    await capture('rotate', true)
    assert(!first.equals(await page.screenshot()))
    console.log('Drag rotates the preview')
    for (const i of [5, 7, 9, 11, 2, 10]) {
      await press('inspect:' + i)
      await frame(64)
      assert.equal((await read()).machine, 0)
      await capture('show-' + i, true)
      assert(await page.locator('.mount').isDisabled())
      console.log('Inspected locked model', i)
    }
    await page.setViewportSize({ width: 800, height: 360 })
    await frame(64)
    await capture('wide', true)
    assert.deepEqual(errors, [])
  },
  { allOwned: false },
)
