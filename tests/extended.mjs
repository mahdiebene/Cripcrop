import assert from 'node:assert/strict'
import { Game, defaults } from '../src/game.ts'
import { rng } from '../src/data.ts'
import { encode, decode } from '../src/save.ts'
Math.random = rng(182)
const g = new Game()
g.p.cash = 1e9
g.equip(11)
for (let t = 0; t < 8; t++) {
  g.leave(3, 0, t, true)
  let r = g.r
  // Place the mower on parallel lanes. Each movement and objective uses the play code.
  for (let x = -9.7; x < 10 && !r.done; x += t === 5 ? 0.76 : 1.8) {
    for (let z = -9.7; z < 10 && !r.done; z += 0.32) {
      if (t === 4 && Math.hypot(x + 5.2, z + 5.2) < 4.35) continue
      Object.assign(r, { x, z, a: Math.PI })
      g.speed = 3
      g.update(0.04, 0, 1)
    }
  }
  assert(r.done, 'challenge ' + t + ' ' + g.objective + ' ' + g.progress)
  console.log('trial', t, 'OK')
}
g.leave(3, 0, 0, true)
g.r.sec = 160
g.update(0.016, 1, 0)
assert(g.failed && !g.r.done)
g.leave(3, 0, 4, true)
Object.assign(g.r, { x: -5.2, z: -5.2 })
g.update(0.07, 0, -1)
assert(g.failed && !g.r.done)
g.leave(2, 0)
const cash = g.p.cash
for (let n = 0; n < 300; n++) g.update(0.05, 0, -1)
assert.equal(cash, g.p.cash)
g.leave(1, 2)
for (let i = 0; i < 500; i++) g.update(1 / 30, 1, 0)
g.sync()
const restored = new Game(decode(encode(g.p)))
assert.equal(restored.r.cx, g.r.cx)
assert.deepEqual(restored.field.cut, g.field.cut)
assert.equal(restored.adjacent.size, 9)
g.leave(0, 0)
g.equip(0)
for (let j = 0; j < 20; j++) g.update(0.04, 0, -1)
g.sync()
const snapshot = g.r.map
g.leave(4, 0)
assert(!g.r.done)
g.leave(0, 0)
assert.equal(snapshot, g.r.map)
console.log('Failure conditions, relaxation, endless reload, mode isolation OK')
const a = new Game()
let firstUpgrade = 0
for (let i = 0; i < 14400; i++) {
  const n = i % 840
  const section = (i / 840) | 0
  a.update(
    1 / 60,
    n < 770 ? 0 : section < 7 ? 1 : -1,
    n < 770 ? (section % 2 ? 1 : -1) : 0,
  )
  if (!firstUpgrade && a.p.cash >= 55) firstUpgrade = a.p.time
}
assert(firstUpgrade)
console.log(
  'Full price first upgrade available after',
  firstUpgrade.toFixed(1),
  'simulated seconds on a simple zigzag',
)
const soak = new Game()
for (let pass = 0; pass < 6; pass++) {
  const t = performance.now()
  for (let i = 0; i < 36000; i++) {
    if (i % 3600 === 0) soak.enter(true)
    soak.update(1 / 60, Math.sin(i / 480), Math.cos(i / 230))
  }
  global.gc?.()
  console.log(
    '10 simulated min, simulation only',
    Math.round(performance.now() - t),
    'ms, heap MB',
    (process.memoryUsage().heapUsed / 1e6).toFixed(2),
  )
}
