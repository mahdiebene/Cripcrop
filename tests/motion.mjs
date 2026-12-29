import assert from 'node:assert/strict'
import { FollowCamera, Suspension } from '../src/motion.ts'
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
