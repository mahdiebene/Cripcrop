import assert from 'node:assert/strict'
import * as T from 'three'
import { Game } from '../src/game.ts'
import { Field } from '../src/field.ts'
import { meter } from '../src/hud.ts'
import { mowingEffects } from '../src/effects.ts'
import { turf } from '../src/turf.ts'
import { nature } from '../src/nature.ts'
import { rng } from '../src/data.ts'
Math.random = rng(129)

// Cross every partial chunk, including the large endgame layouts.
for (const size of [18, 20, 32, 47, 74, 110]) {
  const f = new Field(0, 96, size)
  const t = turf(f)
  const indices = [4, 6, 7]
  for (const n of indices) {
    t.detail(n)
    for (const { geometry } of t.meshes) {
      assert.equal(geometry.drawRange.count, 6 + 3 * n)
      assert(geometry.drawRange.count <= geometry.attributes.position.count)
    }
  }
  let n = 0
  for (const p of f.cells)
    if (p) {
      f.cut[p.i] = 1 + (p.i % 3)
      t.changed(p.i, p.i)
      n++
    }
  let checked = 0
  for (const mesh of t.meshes) {
    const { spot, cutInfo } = mesh.geometry.attributes
    assert.equal(cutInfo.updateRanges.length, 1)
    assert.equal(cutInfo.updateRanges[0].count, cutInfo.count * 2)
    for (let i = 0; i < cutInfo.count; i++) {
      const id = cutInfo.getY(i)
      const p = f.cells[id]
      assert.equal(cutInfo.getX(i), f.cut[id])
      assert(Math.abs(spot.getX(i) - p.x) < 0.00001)
      assert(Math.abs(spot.getY(i) - p.z) < 0.00001)
      checked++
    }
    mesh.geometry.dispose()
  }
  assert.equal(n, checked)
}
console.log(
  'Grass buffers, low to high detail and partial chunks up to 110 m passed',
)

const scene = new T.Scene()
const g = new Game()
const effects = mowingEffects(scene, g)
const [chips, tracks] = scene.children
for (let j = 0; j < 400; j++) {
  g.fx(g.r.x, g.r.z, j % 12, j % 7 === 1)
  g.advance(1 / 60, Math.sin(j / 70), -Math.cos(j / 70))
  effects.update(1 / 60, 0.55, 0.37)
  assert(chips.count > 0 && chips.count <= 180)
  assert(tracks.count <= 176)
}
assert(tracks.count > 40)
for (const mesh of scene.children)
  assert(mesh.instanceMatrix.array.every(Number.isFinite))
for (let i = 0; i < 60; i++) effects.update(1 / 60, 0.55, 0.37)
assert.equal(chips.count, 0)
g.p.settings.particles = false
effects.update(1 / 60, 0.55, 0.37)
assert.equal(tracks.count, 0)
g.p.settings.particles = true
g.p.settings.motion = false
g.fx(1, 1, 1, true)
effects.update(1 / 60, 0.55, 0.37)
assert.equal(chips.count, 0)
g.p.settings.motion = true
const sprayer = new Game()
sprayer.pace = 6
sprayer.p.machine = 11
const sprayScene = new T.Scene()
const spray = mowingEffects(sprayScene, sprayer)
const [leaves, paths] = sprayScene.children
let maximum = 0
for (let frame = 0; frame < 240; frame++) {
  sprayer.p.time += 1 / 60
  for (let i = 0; i < 18; i++) sprayer.fx(0, 7, i % 12)
  spray.update(1 / 60, 0.6, 0.4)
  maximum = Math.max(maximum, leaves.count)
  assert(leaves.count <= 164, 'keep room for rare finds')
  assert(leaves.instanceMatrix.updateRanges.length === 1)
  assert(leaves.instanceMatrix.updateRanges[0].count === leaves.count * 16)
}
assert(maximum > 60)
const previous = leaves.count
sprayer.fx(0, 7, 4, true)
spray.update(0, 0.6, 0.4)
assert.equal(
  leaves.count,
  previous + 8,
  'find is visible even at peak cutting load',
)
sprayer.r.a = Math.PI / 4
spray.update(1 / 60, 0.6, 0.4)
assert.equal(paths.count, 2, 'the wheels must leave tracks on a pivot')
for (let frame = 0; frame < 60; frame++) spray.update(1 / 60, 0.6, 0.4)
assert.equal(leaves.count, 0)
console.log(
  'Sustained clipping spray, finds under load and pivot tracks passed',
)
const air = new T.Scene()
const cam = new T.OrthographicCamera(-5, 5, 10, -10)
const draw = nature(air, g)
g.field = new Field(3, 96, 36)
draw(0, 0, 0, cam, true)
const [motes, wings, ripples] = air.children
assert(ripples.visible && wings.visible && motes.visible)
const pos = motes.instanceMatrix.array.slice(12, 15)
draw(0, 0.1, 0.15, cam, true)
assert.deepEqual(
  motes.instanceMatrix.array.slice(12, 15),
  pos,
  'pollen must not follow camera',
)
g.p.settings.low = true
draw(2, 0.2, 0.2, cam, true)
assert(!ripples.visible)
draw(4, 0, 0, cam, false)
assert(air.children.every((o) => !o.visible))
console.log(
  'Particle limits, tyre marks, camera-independent weather and motion toggles passed',
)

const job = new Game()
const events = []
job.cue = (kind) => events.push(kind)
const f = job.field
const lane = f.cells.filter(
  (c) => c && Math.abs(c.x) < 0.4 && c.z < 6 && c.z > 3,
)
f.cut.fill(1)
f.left = lane.length
assert(job.progress > 0.95 && f.left > 10)
for (const c of lane) f.cut[c.i] = 0
job.advance(0.1, 0, -1)
assert.equal(job.p.complete, 1)
assert(
  Math.abs(job.p.time - 0.1) < 0.0001,
  'payment must not drop steering substeps',
)
assert.equal(meter(job).mark, 'check')
const fee = job.p.cash
for (let i = 0; i < 180; i++) job.advance(1 / 60, 0, -1)
assert.equal(job.p.complete, 1)
assert.equal(meter(job).mark, 'star')
assert(job.p.cash >= fee + 0.5 * job.payout)
assert.deepEqual(
  events.filter((k) => k === 'complete' || k === 'perfect'),
  ['complete', 'perfect'],
)
job.r.bank = 12
const cash = job.p.cash
job.next()
assert.equal(job.p.cash, cash + 12)
assert.equal(job.p.jobs, 1)
for (let i = 0; i < 8; i++) {
  job.leave(3, 0, i, true)
  const status = meter(job)
  assert.equal(
    status.mark,
    ['clock', 'lines', 'fuel', 'chest', 'flower', 'leaf', 'streak', 'leaf'][i],
  )
  assert(status.value && status.fill < 0.05)
}
job.leave(1, 0)
job.p.trail = 1234
assert.equal(meter(job).value, '1.2 km')
job.p.levels[24] = 1
job.r.x = 15.4
job.r.z = 0
job.advance(0.1, 0, -1)
const neighbor = job.adjacent.get('1,0')
assert(
  neighbor.dirty,
  'The helper should keep cutting over an endless sector boundary',
)
console.log(
  'Uninterrupted payout, perfect bonus, hopper settlement, challenge meters and drone passed',
)
