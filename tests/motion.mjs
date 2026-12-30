import assert from 'node:assert/strict'
import {
  FollowCamera,
  Suspension,
  Linkage,
  FramePacer,
  GrassWake,
} from '../src/motion.ts'
import { Game } from '../src/game.ts'
const path = (hz) => {
  const cam = new FollowCamera()
  const drive = new Game()
  cam.reset(drive.r.x, drive.r.z)
  const points = []
  let peakSpeed = 0
  for (const [x, z, time] of [
    [0, -1, 1.5],
    [1, 0, 1],
    [-1, 0, 1],
    [0, 0, 2],
  ]) {
    for (let i = 0; i < hz * time; i++) {
      const prevX = cam.x,
        prevZ = cam.z
      drive.advance(1 / hz, x, z)
      cam.step(drive.r.x, drive.r.z, 1 / hz, true)
      const drift = Math.hypot(cam.x - drive.r.x, cam.z - drive.r.z)
      peakSpeed = Math.max(
        peakSpeed,
        Math.hypot(cam.x - prevX, cam.z - prevZ) * hz,
      )
      assert(drift < 0.59, 'lookahead too far ' + drift)
      if ((i + 1) % (hz / 10) === 0) points.push([cam.x, cam.z])
    }
  }
  assert(peakSpeed < 3.3, 'view jerked away from deck')
  assert(Math.abs(drive.r.x - cam.x) < 0.001)
  assert(Math.abs(drive.r.z - cam.z) < 0.001)
  cam.step(12, -21, 1 / hz, true)
  assert.deepEqual([cam.x, cam.z], [12, -21])
  cam.step(13, -22, 1 / hz, false)
  assert.deepEqual([cam.x, cam.z], [13, -22])
  return points
}
const ref = path(60)
let error = 0
for (const fps of [30, 90, 120]) {
  path(fps).forEach(([x, z], j) => {
    error = Math.max(error, Math.hypot(x - ref[j][0], z - ref[j][1]))
  })
}
assert(error < 0.08, 'camera inconsistent across frame rates ' + error)
for (const hz of [10, 30, 60, 90, 120]) {
  const s = new Suspension()
  for (let i = 0; i < hz; i++) {
    const before = s.value
    const now = s.step(0.08, 1 / hz, 19)
    assert(now >= before && now <= 0.080001)
  }
  assert(Math.abs(0.08 - s.value) < 1e-6)
  s.reset()
  assert.equal(s.value, 0)
}
console.log(
  'Camera and suspension OK, peak path deviation',
  (error * 100).toFixed(1),
  'cm',
)

for (const hz of [30, 60, 75, 90, 120, 144, 165]) {
  const clock = new FramePacer()
  const wake = new GrassWake()
  const parts = new Linkage()
  let frames = 0
  let peakStep = 0
  let previous = 0
  for (let i = 0; i < hz * 10; i++) {
    const now = 1000 + (i * 1000) / hz + Math.sin(i * 0.433) * 0.54
    if (clock.ready(now, true)) {
      if (previous) peakStep = Math.max(peakStep, now - previous)
      previous = now
      frames++
    }
  }
  assert(Math.abs(frames - 300) <= 1, 'fractional frame drift at ' + hz + 'Hz')
  assert(peakStep < 49)
  assert(clock.ready(previous + 1, false), 'input should cancel idle cap')
  assert(clock.ready(previous + 8000, true), 'resume')
  assert(!clock.ready(previous + 8001, true), 'no catch-up burst')
  wake.reset(4, -1)
  parts.reset(0.83)
  for (let i = 0; i < hz; i++) {
    wake.step(4, -1 - (2 * (i + 1)) / hz, 1 / hz, true)
    parts.step(1 / hz, 2, 1, 3, 0.7, 0.91, 1, true)
  }
  assert(Math.abs(wake.z + 3 - 2 * 0.19 * (1 - Math.exp(-1 / 0.19))) < 0.000001)
  assert(wake.strength > 0.99 && wake.x === 4)
  assert(parts.yaw.value < -0.03 && parts.pitch.value > 0.01)
  assert(parts.cutterSpeed.value > 15 && parts.contents.value > 0.9)
  parts.step(1 / hz, 0, 0, 0, 0, 0, 1, true)
  assert(parts.contents.value > 0.65 && parts.contents.value < 0.91)
  assert(parts.cutterSpeed.value > 13, 'cutter stopped instantly')
  for (let i = 0; i < hz * 2; i++) {
    parts.step(1 / hz, 0, 0, 0, 0, 0, 1, true)
    wake.step(4, -3, 1 / hz, true)
  }
  assert(
    parts.contents.value < 1e-5 &&
      Math.abs(parts.cutterSpeed.value - 2.1) < 0.01,
  )
  assert(wake.strength < 0.001)
  wake.step(31, 2, 1 / hz, true)
  assert(wake.strength === 0 && wake.x === 31)
  wake.step(32, 2, 1 / hz, false)
  parts.step(1 / hz, 3, 7, 0.5, 0.9, 0.35, 1.2, false)
  assert(!wake.strength && !parts.phase && parts.contents.value === 0.35)
}
console.log('Wake, handle, fan inertia, hopper and frame pacing 30–165 Hz OK')
