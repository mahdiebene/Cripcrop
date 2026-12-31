import { animationView } from './animation-view.mjs'
import assert from 'node:assert/strict'
await animationView(
  async ({ page, frame, capture, press, read, errors, p }) => {
    await frame(50)
    await capture('tree', true)
    console.log('open', errors)
    await page.keyboard.down('ArrowUp')
    for (let i = 0; i < 29; i++) {
      await frame(100)
      if ([5, 9, 14, 22, 28].includes(i)) {
        await capture('tree' + i, true)
        assert.deepEqual(errors, [])
        console.log('Mowing frame', i)
      }
    }
    await page.keyboard.up('ArrowUp')
    await press('home')
    const saved = await read()
    assert(saved.cut > 0)
    assert(
      Math.abs(saved.slots.career.x) > 0.2,
      'should slide around the trunk',
    )
    assert.deepEqual(errors, [])
  },
  { z: Number(process.env.Z ?? -0.75) },
)
