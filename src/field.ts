import { rng, worlds, clamp } from './data.ts'
export const step = 0.25
export type Obstacle = { x: number; z: number; r: number; type: string }
export type Patch = { x: number; z: number; t: number; i: number; loot: number }
export class Field {
  dirty = false
  n: number
  half: number
  total = 0
  left = 0
  seed: number
  world: number
  cells: (Patch | undefined)[] = []
  obstacles: Obstacle[] = []
  bins = new Map<number, Obstacle[]>()
  cut: Uint8Array
  start: number
  offsetX = 0
  offsetZ = 0
  constructor(
    w: number,
    seed: number,
    size: number,
    trial = -1,
    density = 1,
    saved = '',
    rain = false,
  ) {
    this.world = w
    this.seed = seed
    this.n = size * 4
    this.half = size / 2
    this.start = this.half - 2
    const h = this.half,
      R = rng(seed),
      layout = worlds[w][5],
      types = worlds[w][4]
    const add = (x: number, z: number, r: number, type: string) => {
      if (type === 'hedge') {
        if (Math.hypot(x, z - this.start) < r + 0.98) return
      } else if (
        (w === 0 && Math.abs(x) < r + 1.4 && z > -3) ||
        Math.hypot(x, z - this.start) < r + 2 ||
        Math.max(Math.abs(x), Math.abs(z)) + r > h - 1.3 ||
        this.obstacles.some(
          (o) => Math.hypot(x - o.x, z - o.z) < r + o.r + 1.35,
        )
      )
        return
      let o = { x, z, r, type }
      this.obstacles.push(o)
      for (
        let i = Math.floor((x - r - 1) / 4);
        i <= Math.floor((x + r + 1) / 4);
        i++
      )
        for (
          let j = Math.floor((z - r - 1) / 4);
          j <= Math.floor((z + r + 1) / 4);
          j++
        ) {
          const k = i * 1024 + j
          if (!this.bins.has(k)) this.bins.set(k, [])
          this.bins.get(k)!.push(o)
        }
    }
    if (trial === 7) {
      for (let j = -h + 4; j < h - 3; j += 4)
        for (let x = -h + 0.6; x < h; x += 0.98) {
          if ((j + h) % 8 === 0 ? x < -h + 5 : x > h - 5) continue
          // hedge rows use stepping stones with a shared exclusion margin
          add(x, j, 0.79, 'hedge')
        }
    } else {
      if (w === 0) {
        add(-4, h - 5, 0.8, 'tree')
        add(4, h - 7, 0.66, 'rock')
        add(0, -4, 1, 'tree')
      }
      if ([3, 7].includes(w))
        for (let j = -h + 4; j < h - 2; j += 5)
          add(Math.sin(j * 0.28) * h * 0.46, j, 1.72, 'pool')
      if ([2, 5, 6, 12].includes(w))
        for (let j = 0; j < 10; j++) {
          let a = j * 0.6283
          add(
            Math.sin(a) * h * 0.53,
            Math.cos(a) * h * 0.53,
            1,
            w === 6 ? 'pool' : w === 12 ? 'gem' : 'tree',
          )
        }
      if ([1, 4, 9, 10].includes(w))
        for (let i = -h + 3; i < h - 2; i += 6)
          for (let j = -h + 3; j < h - 2; j += 7)
            add(
              i,
              j,
              0.9,
              ['tree', 'bale', 'pine', 'pillar'][[1, 4, 9, 10].indexOf(w)],
            )
      for (let i = 0; i < (w ? (size * size) / 65 : 2); i++)
        add(
          (R() * 2 - 1) * h,
          (R() * 2 - 1) * h,
          0.55 + R() * 0.7,
          R() < 0.3
            ? 'rock'
            : layout === 'shards'
              ? 'gem'
              : layout === 'snow'
                ? 'pine'
                : R() < 0.18
                  ? 'pool'
                  : 'tree',
        )
    }
    this.cut = new Uint8Array(this.n * this.n)
    if (saved) {
      let remaining = this.cut.length
      if (saved.length > remaining) throw Error('Field data')
      let bytes = atob(
        saved.replace(/~([A-Za-z0-9+/])([0-9a-z]{3})/g, (_, c, n) => {
          const count = parseInt(n, 36)
          if ((remaining -= count) < 0) throw Error('Oversized field')
          return c.repeat(count)
        }),
      )
      if (bytes.length !== this.cut.length / 4) throw Error('Field size')
      for (let i = 0; i < this.cut.length; i++)
        this.cut[i] = (bytes.charCodeAt(i >> 2) >> (2 * (i % 4))) & 3
    }
    let spots: Patch[] = []
    const phase = R() * 50
    for (let i = 0; i < this.cut.length; i++) {
      let x = ((i % this.n) + 0.14 + R() * 0.72) * step - h,
        z = (Math.floor(i / this.n) + 0.14 + R() * 0.72) * step - h
      if (
        this.near(x, z).some(
          (o) =>
            Math.hypot(x - o.x, z - o.z) <
            o.r + (o.type === 'hedge' ? 0.235 : 0.1),
        ) ||
        R() > density
      )
        continue
      let v =
        Math.sin(x * 0.88 + phase) +
        Math.cos(z * 1.1 - phase) +
        0.45 * Math.sin(x * 2 + z) +
        R() * 0.47
      let t =
        v < 0.43
          ? 0
          : types[
              Math.floor(
                Math.abs(Math.sin(x * 0.22 + z * 0.17 + phase)) * types.length,
              ) % types.length
            ]
      if (rain && v < -0.98) t = 6
      if (R() < 0.002) t = 4
      if (trial === 4 && t === 5) t = 1
      if (trial === 4 && Math.hypot(x + h * 0.52, z + h * 0.52) < 1.6) t = 5
      const p = { x, z, t, i, loot: -1 }
      this.cells[i] = p
      this.total++
      if (!saved && Math.hypot(x, z - this.start) < 0.73) this.cut[i] = 1
      if (!this.cut[i]) this.left++
      if (Math.hypot(x, z - this.start) > 2) spots.push(p)
    }
    for (let i = 0; i < Math.max(7, (size * size) / 58); i++) {
      const k = Math.floor(R() * spots.length)
      spots[k].loot = Math.floor(R() * 9)
      spots[k] = spots.pop()!
    }
  }
  near(x: number, z: number) {
    return this.bins.get(Math.floor(x / 4) * 1024 + Math.floor(z / 4)) || []
  }
  // Distance available to a telescoping wing along the axle. The normal
  // collision bins extend one metre beyond each object, so sample the
  // segment at short intervals, even with all width attachments installed.
  wing(
    x: number,
    z: number,
    ux: number,
    uz: number,
    span: number,
    bound: boolean,
  ) {
    if (span <= 0.74) return span
    let limit = span
    if (bound) {
      const h = this.half - 0.045
      if (Math.abs(ux) > 0.001)
        limit = Math.min(limit, (h - Math.sign(ux) * x) / Math.abs(ux))
      if (Math.abs(uz) > 0.001)
        limit = Math.min(limit, (h - Math.sign(uz) * z) / Math.abs(uz))
    }
    for (let d = 0.53; d < limit + 0.61; d += 1.14) {
      for (const o of this.near(x + ux * d, z + uz * d)) {
        const dx = o.x - x,
          dz = o.z - z,
          along = dx * ux + dz * uz,
          across = dx * uz - dz * ux
        const clearance =
          o.r + (o.type === 'tree' || o.type === 'pine' ? -0.11 : 0.09)
        const overlap = clearance * clearance - across * across
        // Ease the wing in before its outside lip reaches the obstacle.
        // A hard ray intersection alone would snap it in at the tangent.
        if (along > 0 && Math.abs(across) < clearance + 0.53) {
          const blend = clamp(
            (clearance + 0.53 - Math.abs(across)) / 0.53,
            0,
            1,
          )
          const depth = Math.sqrt(Math.max(0, overlap))
          limit = Math.min(
            limit,
            span + (along - depth - span) * blend * blend * (3 - 2 * blend),
          )
        }
      }
    }
    return Math.max(0.7, limit)
  }
  slide(x: number, z: number, bound = true, vx = 0, vz = 0) {
    const h = this.half - 0.398
    if (bound) {
      x = clamp(x, -h, h)
      z = clamp(z, -h, h)
    }
    for (const o of this.near(x, z)) {
      const dx = x - o.x,
        dz = z - o.z,
        d = Math.hypot(dx, dz)
      if (d < o.r + 0.535) {
        // Project onto the obstacle and keep sliding even for a head-on
        // approach. Hedges stay solid so the maze still needs steering.
        const radius = o.r + 0.535
        const tangent = (dz * vx - dx * vz) / (d || 1)
        const boost =
          o.type === 'hedge'
            ? 0
            : Math.max(0, 0.42 * Math.hypot(vx, vz) - Math.abs(tangent))
        const angle =
          Math.atan2(dx, dz) + (tangent < 0 ? -boost : boost) / radius
        x = o.x + radius * Math.sin(angle)
        z = o.z + radius * Math.cos(angle)
      }
    }
    return { x, z }
  }
  visit(x: number, z: number, r: number, fn: (p: Patch, d: number) => void) {
    const n = this.n,
      a = Math.max(0, Math.floor((x - r + this.half) * 4)),
      b = Math.min(n - 1, Math.floor((x + r + this.half) * 4))
    for (
      let j = Math.max(0, Math.floor((z - r + this.half) * 4));
      j <= Math.min(n - 1, Math.floor((z + r + this.half) * 4));
      j++
    )
      for (let i = j * n + a; i <= j * n + b; i++) {
        const p = this.cells[i]
        if (!p || this.cut[i]) continue
        let d = (x - p.x) ** 2 + (z - p.z) ** 2
        if (d <= r * r) fn(p, d)
      }
  }
  pack() {
    let s = ''
    for (let i = 0; i < this.cut.length; i += 4)
      s += String.fromCharCode(
        this.cut[i] |
          (this.cut[i + 1] << 2) |
          (this.cut[i + 2] << 4) |
          (this.cut[i + 3] << 6),
      )
    return btoa(s).replace(
      /(.)\1{6,40000}/g,
      (run) => '~' + run[0] + run.length.toString(36).padStart(3, '0'),
    )
  }
}
