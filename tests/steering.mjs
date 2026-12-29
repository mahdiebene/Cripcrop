import assert from 'node:assert/strict'
import { Thumbstick } from '../src/controls.ts'
import { Game, defaults } from '../src/game.ts'
import { encode, decode } from '../src/save.ts'
const pad = new Thumbstick()
pad.start(110, 480)
pad.move(112, 483, 1, true)
assert(!pad.x && !pad.z)
pad.move(117, 241, 1, true)
assert.equal(pad.x, 0)
assert(Math.abs(pad.z + 1) < 1e-6)
assert(pad.baseY < 290)
pad.move(117, 321, 1, true)
assert(pad.z > 0.6, 'reverse after a long swipe')
pad.start(110, 480)
pad.move(113, 440, 1, false)
assert(pad.x > 0 && pad.z < 0)
pad.move(113, 440, 1, true)
assert.equal(pad.x, 0)
pad.move(116, 440, 1, true)
assert.equal(pad.x, 0, 'axis stability')
pad.move(125, 440, 1, true)
assert(pad.x > 0.2, 'unlock a curve')
pad.start(0, 0)
pad.move(15, 0, 1, true)
assert(pad.x > 0 && pad.x < 0.25)
pad.move(15, 0, 1.8, true)
assert(pad.x > 0.3)

const previous = defaults()
delete previous.settings.assist
delete previous.settings.focus
previous.cash = 391
const restored = decode(encode(previous))
assert(restored.settings.assist && restored.cash === 391)
assert.equal(restored.settings.focus, false)
const drive = (fps) => {
  const g = new Game()
  for (let i = 0; i < fps * 2; i++) g.advance(1 / fps, 0, -1)
  const z = g.r.z
  assert(Math.abs(z - 2.51) < 0.015, 'unchanged straight travel')
  const corner = new Game()
  for (let i = 0; i < fps * 0.5; i++) {
    const before = corner.r.a
    corner.advance(1 / fps, 1, 0)
    assert(Math.abs(corner.r.a - before) * fps <= 6.601, 'turn rate limit')
    if (i + 1 === fps / 5)
      assert(Math.abs(corner.r.a) < 1.3, 'corner snapped too soon')
  }
  assert(Math.abs(corner.r.a + Math.PI / 2) < 0.05, 'corner still drifting')
  // Allow the longer turn, then require the same return distance.
  for (let i = 0; i < fps * 1.2; i++) g.advance(1 / fps, 0, 1)
  assert(Math.abs(g.r.x) < 0.23, 'wide reversal')
  assert(g.r.z - z > 1.65, 'turn too slow')
  const end = g.r.z
  for (let i = 0; i < fps; i++) g.advance(1 / fps, 0, 0)
  assert(g.r.z - end < 0.135 && g.speed === 0, 'overshoot on release')
  return g.r.z
}
const samples = [30, 60, 90, 120].map(drive)
assert(Math.max(...samples) - Math.min(...samples) < 0.08)
const g = new Game()
for (let i = 0; i < 420; i++) g.advance(1 / 60, 0, -1)
assert(g.r.z < -5, 'blocked by first tree')
console.log(
  'Dead zone, sliding origin, steering, straight assist, save migration and 30–120 Hz paths OK',
)
