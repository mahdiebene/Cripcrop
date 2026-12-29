import assert from 'node:assert/strict'
import { Game, defaults, income, offline } from '../src/game.ts'
import { Field } from '../src/field.ts'
import { encode, decode, load, persist } from '../src/save.ts'
import { rng, route } from '../src/data.ts'
Math.random = rng(2142)
const g = new Game(),
  f = g.field
for (let i = 0; i < 240; i++) g.update(1 / 60, 0, -1)
assert(g.progress > 0.02 && g.p.cut > 90)
for (const c of f.cells)
  if (c && c.z > g.r.z && c.z < 6 && Math.abs(c.x) < 0.58)
    assert(f.cut[c.i], 'missed grass')
const initial = g.p.cut
g.r.z = 7
for (let i = 0; i < 120; i++) g.update(1 / 60, 0, -1)
assert.equal(g.p.cut, initial)
g.sync()
const restored = new Game(decode(encode(g.p)))
assert.deepEqual(restored.field.cut, f.cut)
assert.throws(() => decode(encode(g.p).slice(1)))
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => store.get(k),
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
}
persist(g)
persist(g)
store.set('cripcrop:v1', 'bad')
assert.equal(load().cut, initial)
let p = defaults()
p.staff[0] = 1
p.stamp = 0
assert(Math.abs(offline(p) - 1958.4) < 0.01)
income(p, 1e101)
assert.equal(p.cash, 1e100)
let shop = new Game(p)
for (let i = 0; i < 12; i++) {
  assert(shop.equip(i))
  for (let j = 0; j < 26; j++) {
    for (let k = 0; k < 18; k++) shop.buy(j)
    assert.equal(shop.lv(j), shop.cap(j))
    assert.equal(shop.buy(j), false)
  }
  shop.enter(true)
  for (let j = 0; j < 20; j++) shop.update(0.075, 0, -1)
  assert(shop.r.dist > 3)
}
shop.leave(1, 0)
for (let i = 0; i < 16; i++) {
  shop.r.cx = i
  shop.stream()
  assert.equal(shop.adjacent.size, 9)
}
shop.r.cx = 0
shop.stream()
console.log(
  'Movement, packed save, backup, idle cap, purchases, sector streaming OK',
)
function check(f) {
  const n = f.n,
    N = n * n
  const open = new Uint8Array(N),
    seen = new Uint8Array(N),
    q = new Uint32Array(N)
  for (let i = 0; i < N; i++) {
    const x = (i % n) / 4 + 0.125 - f.half,
      z = Math.floor(i / n) / 4 + 0.125 - f.half
    if (Math.max(Math.abs(x), Math.abs(z)) > f.half - 0.27) continue
    if (
      !f
        .near(x, z)
        .some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + 0.32) ** 2)
    )
      open[i] = 1
  }
  const start = (n - 8) * n + n / 2
  assert(open[start])
  let tail = 1
  q[0] = start
  seen[start] = 1
  for (let h = 0; h < tail; h++)
    for (let j of [q[h] + 1, q[h] - 1, q[h] - n, q[h] + n])
      if (open[j] && !seen[j]) {
        seen[j] = 1
        q[tail++] = j
      }
  let misses = 0
  for (let c of f.cells)
    if (c && !seen[c.i]) {
      let reachable = false
      for (let x = -2; x <= 2; x++)
        for (let z = -2; z <= 2; z++) {
          const i = c.i + x + z * n
          if (
            seen[i] &&
            Math.hypot(
              (i % n) / 4 + 0.125 - f.half - c.x,
              Math.floor(i / n) / 4 + 0.125 - f.half - c.z,
            ) < 0.59
          )
            reachable = true
        }
      if (!reachable) misses++
    }
  assert(
    misses === 0,
    'unreachable ' + misses + ' in ' + f.world + ' seed ' + f.seed,
  )
}
const career = new Game()
let seconds = 0
for (let i = 0; i < route; i++) {
  const f = career.field
  check(f)
  // Sweep individual lanes with path placement between rows, including every edge.
  const h = f.half
  let j = 0
  for (
    let x = -h + 0.28;
    x < h + 0.3 && !career.r.done;
    x += Math.min(1.5, career.width * 0.65)
  ) {
    const dir = j++ % 2 ? -1 : 1
    for (let z = -h + 0.28; z < h + 0.28 && !career.r.done; z += 0.48) {
      Object.assign(career.r, {
        x: Math.min(x, h - 0.28),
        z: z * dir,
        a: dir === 1 ? Math.PI : 0,
      })
      career.speed = 2
      career.update(0.05, 0, dir)
    }
  }
  assert(
    career.r.done,
    'career ' + i + ' ' + career.progress + ' ' + career.objective,
  )
  seconds +=
    (f.total /
      16 /
      (career.width *
        [2.35, 2.8, 3.35, 3.1, 3.5, 4, 4.45, 4.2, 4.65, 4.8, 5.35, 6.2][
          career.m
        ])) *
    1.5
  if (career.m < 11) career.equip(career.m + 1)
  if (i % 4 === 3)
    console.log(
      'Job',
      i + 1,
      'cash',
      Math.round(career.p.cash),
      'machine',
      career.m + 1,
      'estimated min',
      Math.round(seconds / 60),
    )
  career.next()
}
for (let w = 0; w < 15; w++)
  for (let t = 0; t < 8; t++) check(new Field(w, w * 1105 + t, 20, t))
console.log(route + ' career transitions and 120 challenge maps OK')
