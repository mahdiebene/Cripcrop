import assert from 'node:assert/strict'
import * as T from 'three'
import { Field } from '../src/field.ts'
import { Game } from '../src/game.ts'
import { machines } from '../src/data.ts'
import { mower } from '../src/models.ts'
import { pondFish, songbirds } from '../src/wildlife.ts'

function pose(mesh) {
  assert(mesh instanceof T.InstancedMesh)
  assert(mesh.count > 0 && mesh.count <= mesh.instanceMatrix.count)
  assert(mesh.count <= mesh.instanceColor.count)
  const a = mesh.instanceMatrix.array.slice(0, 16 * mesh.count)
  assert(a.every(Number.isFinite))
  for (let i = 0; i < mesh.count; i++)
    assert(new T.Matrix4().fromArray(a, i * 16).determinant() > 0)
  return a
}

function near(a, b) {
  assert(Math.abs(a - b) < 1e-6, a + ' != ' + b)
}

const g = new Game()
g.p.owned = machines.map((_, i) => i)
for (const index of g.p.owned) {
  assert(g.equip(index))
  for (const maxWidth of [false, true]) {
    g.p.levels[g.key(0)] = maxWidth ? g.cap(0) : 0
    for (const attachment of [19, 20, 23, 25])
      g.p.levels[g.key(attachment)] = Number(maxWidth)
    g.rot = 0
    const model = mower(g)
    const { deck, wheels, parts, blades } = model
    assert.equal(wheels.length, 4)
    assert(blades.length > 0)
    assert(blades.every((blade) => blade.parent === deck))
    if (!index) {
      assert.equal(parts, null)
      assert(model.roller.children.length > 0)
    } else {
      const initial = pose(parts.mesh)
      // Steer under load across several revolutions without replacing
      // the GPU buffers or changing the size of the instanced batch.
      const matrices = parts.mesh.instanceMatrix.array
      const paint = parts.mesh.instanceColor.array
      const colors = paint.slice()
      for (let frame = 0; frame < 600; frame++) {
        const t = frame / 60
        parts.pose(
          (t * 26) % (2 * Math.PI),
          9 * Math.sin(t),
          0.5 + 0.5 * Math.cos(t),
          t,
        )
        assert.equal(parts.mesh.count * 16, initial.length)
      }
      assert.equal(parts.mesh.instanceMatrix.array, matrices)
      assert.equal(parts.mesh.instanceColor.array, paint)
      parts.pose(1.42, 3, 0.85, 1.8)
      assert.notDeepEqual(pose(parts.mesh), initial, machines[index][0])
      assert.deepEqual(colors, parts.mesh.instanceColor.array)
      // The power train wraps every full turn without a jump.
      parts.pose(Math.PI * 2, 0, 0, 0)
      pose(parts.mesh).forEach((x, i) => near(x, initial[i]))
      parts.pose(0, 0, 0, 0)
      assert.deepEqual(pose(parts.mesh), initial)
      assert.equal(parts.mesh.parent, index === 11 ? deck : model.chassis)
    }
    model.group.updateMatrixWorld()
    const resting = wheels.map((w) => w.matrixWorld.clone())
    for (const direction of [1, -1]) {
      g.rot = (direction * Math.PI) / 0.7
      model.drive(0, 0, 0, g.width)
      model.group.updateMatrixWorld()
      near(deck.scale.x * model.width, g.width)
      for (const [i, wheel] of wheels.entries())
        assert(wheel.matrixWorld.equals(resting[i]))
    }
    model.drive(0.79, 0.46, 3, g.width)
    near(model.roller.rotation.x, -0.79 / 0.098)
    for (const w of wheels) {
      near(-w.rotation.x * w.userData.radius, 0.79 + w.position.x * 0.46)
      near(w.rotation.y, w.userData.front ? 0.144 : 0)
    }
  }
}

const scene = new T.Scene()
const garden = new Game()
const birds = songbirds(scene, garden)
const flock = scene.children[0]
const side = garden.field.seed % 2 === 0 ? 1 : -1
const fence = garden.field.half
garden.r.x = side * 2
garden.r.z = fence - 1.5
const view = (time, on = true) => birds(time, 0, fence, 15, 12, on)
view(0)
const perched = pose(flock)
assert(flock.visible)
garden.pace = 2
view(1)
view(1.5)
const airborne = pose(flock)
assert((airborne[12] - perched[12]) * side > 0.5)
assert(airborne[13] > perched[13] + 0.5)
view(10)
assert(!flock.visible)
view(33)
assert(!flock.visible, 'do not land beside the running mower')
garden.pace = 0
garden.r.z = 0
view(40)
view(46.5)
const landing = pose(flock)
assert(landing[13] > perched[13] + 0.5)
view(47)
assert(Math.abs(pose(flock)[13] - perched[13]) < 0.2)
view(48.2)
assert.equal(pose(flock).length, perched.length)
garden.enter(true)
view(49)
assert(flock.visible)
view(49.5, false)
assert(!flock.visible)
birds(50, 0, 0, 40, 40, true)
assert(pose(flock).length === 2 * perched.length)

// The second body segment is centered within 2 cm of its fence post.
for (const size of [18, 21, 36, 47, 77, 110]) {
  garden.field = new Field(0, 96, size)
  for (const edge of [1, -1]) {
    birds(55, 0, (edge * size) / 2, size * 2, 10, true)
    const x = pose(flock)[16 + 12] + size / 2
    assert(
      Math.abs(Math.round(x) - x) < 0.02,
      'perch on the fence at size ' + size,
    )
  }
}

const koi = pondFish(scene)
const fish = scene.children[1]
const swim = (t) => {
  koi.reset()
  assert(!fish.visible)
  for (let i = 0; i < 100; i++) koi.swim(t, i, 0, 1.4)
  koi.finish()
  assert(fish.visible)
  assert.equal(fish.count, 72)
  return pose(fish)
}
assert.notDeepEqual(swim(0), swim(0.3))
koi.reset()
koi.finish()
assert(!fish.visible)
console.log(
  'All 12 mowers at stock and upgraded width, rolling distance, steering, deck pulses, bird takeoff, landing, perches, pond motion and instance budgets passed',
)
