import { Field } from './field.ts'
import {
  machines,
  base,
  clamp,
  first,
  route,
  region,
  value,
  resistance,
} from './data.ts'
export const defaults = () => ({
  version: 1,
  cash: 0,
  earned: 0,
  jobs: 0,
  rank: 0,
  stars: 0,
  talents: [0, 0, 0],
  levels: {} as Record<string, number>,
  owned: [0],
  machine: 0,
  xp: Array(12).fill(0),
  items: Array(9).fill(0),
  staff: [0, 0, 0, 0],
  hq: 0,
  decor: Array(15).fill(0),
  records: {} as Record<string, number>,
  time: 0,
  cut: 0,
  high: 0,
  complete: 0,
  trail: 0,
  paint: 0,
  tutorial: true,
  mode: 0,
  world: 0,
  trial: 0,
  stamp: Date.now(),
  slots: {} as Record<string, any>,
  settings: {
    music: false,
    zoom: 1.18,
    sensitivity: 1,
    assist: true,
    quality: 0,
    shadow: true,
    wind: true,
    particles: true,
    low: false,
    motion: true,
    left: false,
    contrast: false,
    fps: false,
    sound: true,
    ambient: true,
    haptic: true,
    regrow: false,
    density: 1,
    hint: true,
    focus: false,
  },
})
export type State = ReturnType<typeof defaults>
export const newRun = (seed: number) => ({
  seed,
  gold: 0,
  wild: 0,
  horizontal: 0,
  vertical: 0,
  unique: 0,
  fast: 0,
  wet: 0,
  x: 0,
  z: 0,
  a: 0,
  sec: 0,
  dist: 0,
  found: 0,
  lines: 0,
  combo: 0,
  peak: 0,
  broken: false,
  done: false,
  perfect: false,
  bag: 0,
  bank: 0,
  map: '',
  maps: {} as Record<string, string>,
  cx: 0,
  cz: 0,
})
export type Run = ReturnType<typeof newRun>
export const costCrew = (i: number, l: number) =>
  Math.round([7500, 25000, 110000, 360000][i] * 2 ** l)
export function rate(p: State) {
  return (
    p.staff.reduce((n, l, i) => n + l * [0.17, 0.49, 1.8, 4.3][i], 0) *
    (1 + p.hq * 0.25) *
    (1 + (p.levels[14] || 0) * 0.2)
  )
}
export function income(p: State, n: number) {
  p.cash = Math.min(1e100, p.cash + n)
  p.earned = Math.min(1e100, p.earned + n)
}
export function offline(p: State) {
  const n =
    clamp((Date.now() - p.stamp) / 1000, 0, 28800) *
    rate(p) *
    (0.4 + 0.08 * (p.levels[15] || 0))
  income(p, n)
  p.stamp = Date.now()
  return n
}
export function slot(p: State) {
  return p.mode === 0 && p.world === region(p.jobs)
    ? 'career'
    : p.mode + '-' + p.world + (p.mode === 3 ? '-' + p.trial : '')
}
export class Game {
  p: State
  r!: Run
  field!: Field
  adjacent = new Map<string, Field>()
  lastSave = -1
  speed = 0
  turnRate = 0
  private reversing = false
  pace = 0
  leftWing = 0
  rightWing = 0
  contact = (
    x: number,
    z: number,
    nx: number,
    nz: number,
    kind: string,
    force: number,
  ) => {}
  private lastBump = -10
  private touching = false
  updateWings() {
    const { field: f, r } = this
    const span = this.width / 2
    const ux = Math.cos(r.a),
      uz = -Math.sin(r.a)
    this.rightWing = f.wing(
      r.x - f.offsetX,
      r.z - f.offsetZ,
      ux,
      uz,
      span,
      !this.endless,
    )
    this.leftWing = f.wing(
      r.x - f.offsetX,
      r.z - f.offsetZ,
      -ux,
      -uz,
      span,
      !this.endless,
    )
  }
  drag = 1
  idle = 0
  line = 0
  heading = 0
  turbo = 0
  since = 0
  load = 0
  kind = 0
  rot = 0
  lastBoost = 0
  cue = (event: 'find' | 'complete' | 'perfect' | 'mile') => {}
  save = () => {}
  fx = (x: number, z: number, t: number, find = false) => {}
  changed = (f: Field, i: number) => {}
  rebuild = () => {}
  constructor(p = defaults()) {
    this.p = p
    this.enter()
  }
  get m() {
    return this.p.mode === 3 && this.p.trial === 5 ? 0 : this.p.machine
  }
  get endless() {
    return this.p.mode === 1
  }
  get relax() {
    return this.p.mode === 2
  }
  get career() {
    return slot(this.p) === 'career'
  }
  get unlocked() {
    return region(this.p.jobs)
  }
  get job() {
    return this.career ? (this.p.jobs - first(this.unlocked)) % 12 : 0
  }
  get sky() {
    return this.r.seed % 6
  }
  get season() {
    return this.p.world === 9 ? 3 : Math.floor(this.r.seed / 6) % 4
  }
  get progress() {
    return 1 - this.field.left / this.field.total
  }
  get mastery() {
    return Math.min(10, Math.floor(Math.sqrt(this.p.xp[this.m] / 12000)))
  }
  key(i: number, machine = this.m) {
    return i < 10 ? machine + '-' + i : '' + i
  }
  lv(i: number, machine = this.m) {
    return this.p.levels[this.key(i, machine)] || 0
  }
  cap(i: number) {
    return i === 9 ? 5 : i < 10 ? 4 + Math.floor(this.m / 2) : i < 17 ? 5 : 1
  }
  price(i: number) {
    return Math.round(
      base[i] * 1.85 ** this.lv(i) * (i < 10 ? 1.56 ** this.m : 1),
    )
  }
  buy(i: number) {
    let n = this.price(i)
    if (this.lv(i) >= this.cap(i) || this.p.cash < n) return false
    this.p.cash -= n
    this.p.levels[this.key(i)] = this.lv(i) + 1
    this.save()
    return true
  }
  dealer(i: number) {
    return Math.round(machines[i][4] * (1 - this.lv(16) * 0.05))
  }
  equip(i: number) {
    if (!machines[i]) return false
    if (!this.p.owned.includes(i)) {
      const n = this.dealer(i)
      if (this.p.cash < n) return false
      this.p.cash -= n
      this.p.owned.push(i)
    }
    this.p.machine = i
    this.updateWings()
    this.save()
    return true
  }
  get width() {
    return this.widthAt(this.m, this.rot)
  }
  widthAt(m: number, phase = 0) {
    return (
      machines[m][1] * (1 + 0.08 * this.lv(0, m)) +
      0.4 * this.lv(19) +
      0.65 * this.lv(23) +
      (m === 9 ? 0.36 : 0) +
      (m === 11 ? 0.3 * Math.sin(phase * 0.35) : 0)
    )
  }
  get power() {
    return (machines[this.m][3] + this.lv(2)) * (1 + this.lv(20))
  }
  get capacity() {
    return 480 + this.lv(6) * 250 + (this.m === 5 ? 800 : 0)
  }
  get drone() {
    return this.lv(24) || this.m === 10 || this.p.talents[2]
  }
  get payout() {
    return Math.round(
      (80 + this.p.world * 50) *
        1.55 ** this.p.world *
        (1 + this.lv(11) * 0.12) *
        (this.p.mode === 3 ? 1.6 : 1) *
        (1 + this.p.rank * 0.25),
    )
  }
  get size() {
    return this.p.mode === 3
      ? 20
      : this.endless
        ? 32
        : 18 +
          this.p.world * 4 +
          (this.career
            ? Math.min(30, Math.floor(Math.max(0, this.p.jobs - route) / 4) * 2)
            : 0) +
          (this.career ? (this.job % 4) * 2 + Math.floor(this.job / 4) * 3 : 0)
  }
  enter(fresh = false) {
    const p = this.p,
      key = slot(p)
    let r = p.slots[key] as Run
    if (fresh || !r) {
      let seed = 1 + Math.floor(Math.random() * 1e8)
      if (this.job === 8) seed = seed - (seed % 6) + 2
      if (this.job === 7) seed = seed - (seed % 96)
      if (!p.jobs && key === 'career') seed = 96 + this.p.rank * 24
      r = newRun(seed)
      r.z = this.size / 2 - 2
      p.slots[key] = r
    }
    this.r = r
    this.reversing = false
    this.since = this.load = this.kind = 0
    this.touching = false
    this.adjacent.clear()
    this.pace =
      this.turnRate =
      this.speed =
      this.turbo =
      this.line =
      this.idle =
      this.lastBoost =
        0
    this.drag = 1
    if (this.endless) this.stream()
    else
      this.field = new Field(
        p.world,
        r.seed,
        this.size,
        p.mode === 3 ? p.trial : -1,
        this.relax ? p.settings.density : 1,
        r.map,
        this.sky === 2,
      )
    this.updateWings()
    this.rebuild()
  }
  stream() {
    const { r, adjacent } = this
    for (const [key, f] of adjacent)
      if (
        Math.max(
          Math.abs(f.offsetX / 32 - r.cx),
          Math.abs(f.offsetZ / 32 - r.cz),
        ) > 1
      ) {
        if (f.dirty) r.maps[key] = f.pack()
        adjacent.delete(key)
      }
    for (let i = r.cx - 1; i <= r.cx + 1; i++)
      for (let j = r.cz - 1; j <= r.cz + 1; j++) {
        let key = i + ',' + j
        if (!adjacent.has(key)) {
          let f = new Field(
            (this.p.world + Math.abs(i) + Math.abs(j)) % 15,
            (r.seed + i * 15731 + j * 87491) >>> 0,
            32,
            -1,
            1,
            r.maps[key],
          )
          f.offsetX = i * 32
          f.offsetZ = j * 32
          adjacent.set(key, f)
        }
      }
    this.field = adjacent.get(r.cx + ',' + r.cz)!
  }
  sync() {
    if (this.endless) {
      for (let [k, f] of this.adjacent) if (f.dirty) this.r.maps[k] = f.pack()
    } else this.r.map = this.field.pack()
  }
  leave(mode: number, w: number, trial = 0, fresh = false) {
    this.sync()
    Object.assign(this.p, { mode, world: w, trial })
    this.enter(fresh)
    this.save()
  }
  next() {
    // A player can continue cutting after payment without a forced stop.
    this.sell()
    if (this.career) {
      this.p.jobs++
      delete this.p.slots.career
      this.p.world = this.unlocked
    }
    this.enter(true)
    this.save()
  }
  recover() {
    this.r.x = this.r.cx * 32
    this.r.z = this.r.cz * 32 + this.field.start
    this.pace = this.speed = 0
    this.rebuild()
  }
  get failed() {
    const r = this.r
    return (
      this.p.mode === 3 &&
      !r.done &&
      (r.broken ||
        (this.p.trial === 0 && r.sec > 150) ||
        (this.p.trial === 2 && r.dist > 420))
    )
  }
  get qualifies() {
    let { r, p, progress: q } = this
    if (p.mode === 3)
      return [
        q >= 0.95,
        r.lines >= 5,
        q >= 0.85,
        r.found >= 4,
        q >= 0.75,
        q >= 0.95,
        r.peak >= 220,
        q >= 0.95,
      ][p.trial]
    return q >= 0.95 && (this.goal[0] >= this.goal[1] || q >= 0.999)
  }
  get goal(): [number, number, string] {
    const r = this.r,
      w = this.p.world
    const goals: [number, number, string][] = [
      [0, 0, ''],
      [r.found, 2 + Math.floor(w / 3), 'finds'],
      [r.lines, 2 + Math.floor(w / 4), 'lines'],
      [r.peak, 140 + 30 * w, 'combo'],
      [r.gold, 3 + w, 'gold'],
      [r.wild, 250 + w * 90, 'wild'],
      [Math.min(r.horizontal, r.vertical), 2, 'line pairs'],
      [r.fast, 500 + w * 140, 'at speed'],
      [r.wet, 180 + 24 * w, 'rushes'],
      [r.unique.toString(2).replace(/0/g, '').length, 5, 'relics'],
      [r.peak, 1200 + w * 60, 'combo'],
      [Math.min(r.found, r.lines), 6, 'lines + finds'],
    ]
    return goals[this.job]
  }
  get objective() {
    const { r, p } = this
    if (this.endless)
      return (
        Math.floor(p.trail / 100) / 10 + ' km · Sector ' + r.cx + ', ' + r.cz
      )
    if (r.done) return r.perfect ? 'Perfect cut' : 'Complete'
    if (this.failed) return 'Retry challenge'
    if (p.mode === 3)
      return [
        Math.ceil(150 - r.sec) + 's · 95%',
        r.lines + '/5 lines',
        Math.ceil(420 - r.dist) + ' m · 85%',
        r.found + '/4 finds',
        'Protect flowers · 75%',
        'Reel · 95%',
        r.peak + '/220 combo',
        'Maze · 95%',
      ][p.trial]
    const [n, t, name] = this.goal
    return t && n < t ? n + '/' + t + ' ' + name + ' · 95%' : 'Mow 95%'
  }
  sell() {
    income(this.p, this.r.bank)
    this.r.bag = this.r.bank = 0
  }
  // Bounded substeps give sharp turns and grass resistance the same response
  // on a 30 Hz handset as on a faster display.
  advance(dt: number, x: number, z: number) {
    const steps = Math.ceil(dt * 60)
    for (let i = 0; i < steps; i++) {
      this.update(dt / steps, x, z)
    }
  }
  update(dt: number, dx: number, dz: number) {
    if (dt <= 0) return
    let { r, p, m, field: f } = this
    p.time += dt
    income(p, rate(p) * dt)
    this.since += dt
    this.load *= Math.exp(-dt * 9)
    if (this.failed) {
      this.pace = this.turnRate = this.speed = 0
      return
    }
    let push = Math.min(1, Math.hypot(dx, dz))
    const target = Math.atan2(-dx, -dz)
    const delta = push
      ? Math.atan2(Math.sin(target - r.a), Math.cos(target - r.a))
      : 0
    // Bound angular speed independently of drive speed. Ease into the
    // requested heading so small thumb corrections don't snap the chassis.
    const steering = (m === 6 ? 1.52 : 1 + m * 0.018) * (1 + 0.15 * this.lv(4))
    const maxYaw = dt * 6.6 * steering
    const yaw = clamp(
      delta * (1 - Math.exp(-dt * 9 * steering)),
      -maxYaw,
      maxYaw,
    )
    r.a += yaw
    this.turnRate +=
      (clamp(yaw / dt, -9, 9) - this.turnRate) * (1 - Math.exp(-dt * 13))
    // Brake into an about-face instead of drawing a wide loop into obstacles.
    this.reversing = Math.abs(delta) > (this.reversing ? 0.8 : 2.35)
    const pivot = this.reversing ? 1 : Math.max(0, -Math.cos(delta))
    push *= 1 - 0.92 * pivot
    if (push || r.dist) r.sec += dt
    let max =
      machines[m][2] *
      (1 + 0.07 * this.lv(3) + 0.015 * this.mastery) *
      (this.turbo > 0 ? 1.45 : 1) *
      (this.kind === 7 && m === 2 ? 1.32 : 1)
    this.turbo -= dt
    const response = push ? 10.5 + 0.2 * m + this.lv(5) * 1.7 + pivot * 31 : 20
    this.speed +=
      ((max * push) / this.drag - this.speed) * (1 - Math.exp(-dt * response))
    this.drag = 1
    this.rot += dt * (3 + this.speed * 6) * (1 + this.lv(1) * 0.08)
    if (this.speed < 0.025) {
      this.pace = this.speed = 0
      this.idle += dt
      if (this.idle > 0.45 && r.bag) this.sell()
    }
    if (this.since > (m === 1 ? 4 : 2.2) + p.talents[1]) {
      r.combo = 0
      this.lastBoost = 0
    }
    if (!this.speed) return
    this.idle = 0
    const startDistance = r.dist,
      d = this.speed * dt,
      steps = Math.ceil(d / 0.13),
      sx = -Math.sin(r.a),
      sz = -Math.cos(r.a)
    // Store the lay of the grass. Use the dominant axis so tiny steering
    // corrections on a southbound or westbound pass can't flip its color.
    const lay = (Math.abs(sz) >= Math.abs(sx) ? sz : sx) < 0 ? 1 : 3
    let hits = 0,
      drag = 1,
      rare = false
    for (let n = 0; n < steps; n++) {
      let x = r.x + (sx * d) / steps,
        z = r.z + (sz * d) / steps
      if (this.endless) {
        let a = Math.floor((x + 16) / 32),
          b = Math.floor((z + 16) / 32)
        if (a !== r.cx || b !== r.cz) {
          r.cx = a
          r.cz = b
          this.stream()
          f = this.field
          this.rebuild()
        }
      }
      let dest = f.slide(
        x - f.offsetX,
        z - f.offsetZ,
        !this.endless,
        (sx * d) / steps,
        (sz * d) / steps,
      )
      const sxWall = dest.x + f.offsetX - x,
        szWall = dest.z + f.offsetZ - z
      const hit = Math.hypot(sxWall, szWall)
      if (
        hit > 0.00001 &&
        !this.touching &&
        p.time - this.lastBump > 0.275 &&
        this.speed > 0.32
      ) {
        const near = f
          .near(dest.x, dest.z)
          .find((o) => Math.hypot(o.x - dest.x, o.z - dest.z) < o.r + 0.543)
        const nx = near ? (dest.x - near.x) / (near.r + 0.535) : sxWall / hit
        const nz = near ? (dest.z - near.z) / (near.r + 0.535) : szWall / hit
        const force = Math.max(0, -(sx * nx + sz * nz)) * this.speed
        if (force > 0.39) {
          this.lastBump = p.time
          this.contact(
            near ? near.x + f.offsetX : x - nx * 0.48,
            near ? near.z + f.offsetZ : z - nz * 0.48,
            nx,
            nz,
            near?.type ?? 'fence',
            force,
          )
        }
      }
      this.touching = hit > 0.00001
      x = dest.x + f.offsetX
      z = dest.z + f.offsetZ
      let moved = Math.hypot(x - r.x, z - r.z)
      r.dist += moved
      if (this.endless) {
        const km = Math.floor(p.trail / 1000)
        p.trail += moved
        if (Math.floor(p.trail / 1000) > km) {
          income(p, 500 * (km + 1))
          this.cue('mile')
          rare = true
        }
      }
      r.x = x
      r.z = z
      this.updateWings()
      const radius = this.width * 0.5,
        pick =
          0.18 * this.lv(7) + this.lv(17) + Math.min(0.35, r.combo * 0.00025)
      const mow = (
        field: Field,
        X: number,
        Z: number,
        rad: number,
        drone = false,
      ) => {
        let ox = X - field.offsetX,
          oz = Z - field.offsetZ
        if (Math.max(Math.abs(ox), Math.abs(oz)) > field.half + rad + pick)
          return
        field.visit(ox, oz, rad + pick, (cell, ds) => {
          const { t, i } = cell
          if (cell.loot < 0) {
            if (ds > rad * rad) return
            // Sweep the physical deck, including retracted side sections.
            // A wider mower extends sideways, never metres ahead of its nose.
            if (!drone && rad > 0.69) {
              const across = (cell.x - ox) * -sz + (cell.z - oz) * sx
              const along = (cell.x - ox) * sx + (cell.z - oz) * sz
              const reach = across < 0 ? this.leftWing : this.rightWing
              const depth = Math.min(0.78, rad, reach)
              const edge = Math.max(
                0,
                Math.abs(across) - Math.max(0, reach - depth),
              )
              if (edge * edge + along * along > depth * depth) return
            }
          }
          field.cut[i] = lay
          field.left--
          field.dirty = true
          this.changed(field, i)
          if (!drone) {
            let force = resistance[t]
            if ((m === 3 && t === 3) || (t === 6 && m === 7) || m === 11)
              force = 1
            drag = Math.max(
              drag,
              1 +
                Math.min(
                  2.7,
                  Math.max(0, force / this.power - 1) /
                    (1 + 0.08 * (this.lv(1) + this.lv(8))) +
                    (t === 6 && m !== 7 && m !== 11 ? 0.32 : 0),
                ),
            )
          }
          if (p.mode === 3 && p.trial === 4 && t === 5) r.broken = true
          hits++
          this.kind = t
          this.since = 0
          if (hits < 8 || t === 4)
            this.fx(cell.x + field.offsetX, cell.z + field.offsetZ, t)
          if (this.relax) return
          if (t === 4) r.gold++
          if (t > 0) r.wild++
          if (t === 6) r.wet++
          if (this.speed > max * 0.74) r.fast++
          p.cut++
          p.xp[m]++
          r.combo++
          r.peak = Math.max(r.peak, r.combo)
          p.high = Math.max(p.high, r.combo)
          const mult =
            (1 + 0.1 * this.lv(10)) *
            (1 + 0.06 * this.lv(13) + 0.1 * p.talents[0]) *
            (1 + 0.25 * this.lv(25)) *
            (p.items.every(Boolean) ? 1.25 : 1)
          const cash =
            0.026 *
            1.39 **
              (this.endless
                ? Math.min(
                    20,
                    (Math.abs(r.cx) + Math.abs(r.cz)) * 0.4 + p.world,
                  )
                : p.world) *
            mult
          const v =
            cash *
            value[t] *
            ((t === 5 && m === 4) || (t === 9 && m === 8) ? 2 : 1) *
            (t === 5 && this.speed < 2 ? 1.5 : 1) *
            (t === 7 && this.speed > 3 ? 1.35 : 1) *
            (1 + Math.min(0.6, r.combo / 1800)) *
            (this.sky === 2 ? 1.12 : 1)
          income(p, v * 0.8)
          r.bank += v * 0.2
          r.bag++
          if (r.bag >= this.capacity || this.lv(21)) {
            this.sell()
            if (!this.lv(21))
              this.speed *= 0.68 + Math.min(0.32, 0.064 * this.lv(9))
          }
          if (
            cell.loot >= 0 ||
            Math.random() < 0.00012 * (1 + 0.15 * this.lv(12))
          ) {
            let id = cell.loot >= 0 ? cell.loot : Math.floor(Math.random() * 9)
            r.unique |= 1 << id
            p.items[id]++
            r.found++
            income(p, cash * (id === 1 ? 550 : 125))
            if (id === 8) this.turbo = 9
            this.fx(cell.x + field.offsetX, cell.z + field.offsetZ, t, true)
            this.cue('find')
            rare = true
          }
          if (this.lv(18) && r.combo >= this.lastBoost + 500) {
            this.lastBoost = r.combo
            this.turbo = 5
          }
        })
      }
      if (this.endless) {
        for (let g of this.adjacent.values()) mow(g, x, z, radius)
      } else mow(f, x, z, radius)
      if (this.drone && !(p.mode === 3 && p.trial === 4)) {
        const [u, v] = this.dronePos()
        if (this.endless)
          for (const sector of this.adjacent.values())
            mow(sector, u, v, 0.49, true)
        else mow(f, u, v, 0.49, true)
      }
    }
    this.pace = Math.min(this.speed, (r.dist - startDistance) / dt)
    if (hits) {
      if (Math.abs(Math.sin((this.heading - r.a) / 2)) > 0.08) {
        this.heading = r.a
        this.line = 0
      }
      this.line += Math.min(d, r.dist - startDistance)
      if (this.line >= 6) {
        this.line = 0
        r.lines++
        if (Math.abs(sx) > 0.85) r.horizontal++
        if (Math.abs(sz) > 0.85) r.vertical++
        if (!this.relax) {
          income(p, (m === 0 ? 3 : 1.5) * 1.39 ** p.world)
        }
      }
      this.load = Math.min(1, this.load + hits * 0.06)
      this.drag = drag
      if (rare && p.time - this.lastSave > 1) {
        this.lastSave = p.time
        this.save()
      }
    }
    if (this.relax || this.endless || this.failed) return
    if (!r.done && this.qualifies) {
      r.done = true
      this.sell()
      income(p, this.payout)
      p.complete++
      const k = slot(p) === 'career' ? 'Job ' + (p.jobs + 1) : slot(p)
      p.records[k] = Math.min(p.records[k] || Infinity, r.sec)
      this.save()
      if (f.left) this.cue('complete')
    }
    if (!f.left && !r.perfect && r.done) {
      r.perfect = true
      income(p, this.payout * 0.5)
      this.cue('perfect')
      this.save()
    }
  }
  dronePos(): [number, number] {
    let r = this.r,
      d = this.width / 2 + 0.5
    return [r.x + Math.cos(r.a) * d, r.z - Math.sin(r.a) * d]
  }
}
