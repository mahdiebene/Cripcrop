import { machines } from '../src/data.ts'
import { animationView } from './animation-view.mjs'
import assert from 'node:assert/strict'
await animationView(
  async ({ page, frame, capture, press, read, errors, p }) => {
    const indices = process.env.FLEET
      ? process.env.FLEET.split(',').map(Number)
      : p.owned
    for (const i of indices) {
      if (i !== 0) {
        await press(
          'home',
          'garage',
          'inspect:' + i,
          'equip:' + i,
          'home',
          'worlds',
          'replay',
          'retry',
        )
      }
      const before = await read()
      assert.equal(before.machine, i)
      assert.equal(before.slots.career.dist, 0)
      await frame(64)
      await capture(i + '-idle', i === 0)
      await page.keyboard.down('ArrowUp')
      await page.keyboard.down('ArrowRight')
      for (let k = 0; k < 5; k++) await frame(90)
      await capture(i + '-cut', i === 0)
      await page.keyboard.up('ArrowRight')
      await page.keyboard.up('ArrowUp')
      await press('home')
      const after = await read()
      const travel = after.slots.career.dist
      assert(travel > 0.5 && after.cut > before.cut, 'no fresh cut')
      await press('close')
      console.log(
        machines[i][0],
        travel.toFixed(2) + ' m',
        after.cut - before.cut,
        'clumps',
      )
      assert.deepEqual(errors, [])
    }
  },
  { zoom: 1.55 },
)
