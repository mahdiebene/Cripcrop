import * as T from 'three'
import { rng } from './data.ts'
import type { Game } from './game.ts'
import { motionEnabled } from './motion.ts'
import { petal } from './shapes.ts'

// Contact events come from the same collision projection as the wheels.
// Radial spray, falling leaves and the hull deflection use its normal.
export function impacts(scene: T.Scene, g: Game) {
  const rng01 = rng(3027)
  const flecks = new T.InstancedMesh(
    petal,
    new T.MeshStandardMaterial({ flatShading: true }),
    56,
  )
  const ripples = new T.InstancedMesh(
    new T.RingGeometry(0.94, 1, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.77,
      color: 0xecffff,
      depthWrite: false,
    }),
    4,
  )
  for (const batch of [flecks, ripples]) {
    batch.count = 0
    batch.frustumCulled = false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(batch)
  }
  const pool = Array.from({ length: 56 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0,
    tint: 0,
    life: 0,
    time: 0,
    leaf: false,
  }))
  const wave = Array.from({ length: 4 }, () => ({ x: 0, z: 0, life: 0 }))
  const tmp = new T.Object3D(),
    color = new T.Color()
  let cursor = 0,
    ring = 0,
    elapsed = 1,
    strength = 0,
    ax = 0,
    az = 0
  const kick = { pitch: 0, roll: 0, lift: 0, yaw: 0 }
  function hit(
    x: number,
    z: number,
    nx: number,
    nz: number,
    kind: string,
    force: number,
    palette?: number[],
  ) {
    const s = g.p.settings
    if (!motionEnabled(s.motion)) return
    strength = Math.min(1, force * 0.36)
    elapsed = 0
    ax = nx * Math.cos(g.r.a) - nz * Math.sin(g.r.a)
    az = nx * Math.sin(g.r.a) + nz * Math.cos(g.r.a)
    if (!s.particles) return
    const water = kind === 'pool',
      leaves = !!palette || kind === 'hedge'
    const ox = g.r.x - nx * (water ? 0.82 : 0.59),
      oz = g.r.z - nz * (water ? 0.82 : 0.59)
    if (water)
      Object.assign(wave[ring++ % wave.length], {
        x: ox - nx * 0.23,
        z: oz - nz * 0.23,
        life: 0.68,
      })
    const n = s.low ? 5 : leaves ? 16 : water ? 19 : 8
    for (let j = 0; j < n; j++) {
      const d = pool[cursor++ % pool.length]
      const a = rng01() * Math.PI * 2,
        k = rng01(),
        v = palette ? 0.916 + 0.791 * k : 0.5 + k
      d.leaf = leaves
      d.x = leaves ? x + Math.sin(a) * v : ox
      d.z = leaves ? z + Math.cos(a) * v : oz
      d.y = palette ? 3.16 + rng01() * 0.963 : leaves ? 0.86 : 0.24
      d.vx = Math.sin(a) * v * 0.83
      d.vz = Math.cos(a) * v * 0.88
      d.vy = leaves ? 0.327 + rng01() : 1.3 + k * (water ? 2.13 : 1.048)
      d.life = leaves ? 2.14 : 1
      d.time = 0
      d.size =
        (leaves ? 0.236 : water ? 0.112 : 0.098) * (0.68 + 0.81 * rng01())
      d.tint = palette
        ? palette[1 + (j % 4)]
        : water
          ? j % 2
            ? 0x8ef7ff
            : 0xeafffc
          : leaves
            ? 0xc6ef41
            : j % 2
              ? 0xe4c48d
              : 0xffdfaf
    }
  }
  function clear() {
    for (const d of pool) d.life = 0
    for (const d of wave) d.life = 0
    flecks.count = ripples.count = 0
    elapsed = 1
  }
  function step(dt: number) {
    elapsed += dt
    const amount =
      elapsed < 0.47
        ? strength * Math.exp(-elapsed * 8) * Math.sin(elapsed * 23)
        : 0
    kick.pitch = az * amount * 0.287
    kick.roll = -ax * amount * 0.31
    kick.yaw = ax * amount * 0.225
    kick.lift = Math.abs(amount) * 0.14
    if (!(g.p.settings.particles && motionEnabled(g.p.settings.motion))) {
      clear()
      return kick
    }
    flecks.count = ripples.count = 0
    for (const d of pool) {
      if (d.life <= 0) continue
      d.life -= dt
      d.time += dt
      if (d.life <= 0) continue
      const phase = d.time * 7 + d.x * 2.7
      d.x += dt * (d.vx + (d.leaf ? 0.726 * Math.sin(phase) : 0))
      d.z += dt * d.vz
      d.vy = d.leaf ? Math.max(-2.32, d.vy - 5.11 * dt) : d.vy - 11.4 * dt
      d.y += dt * d.vy
      if (d.y < 0.11) {
        d.life = 0
        continue
      }
      const dim = d.size * Math.min(1, d.life * 3.7)
      tmp.position.set(d.x, d.y, d.z)
      tmp.scale.set(dim * 1.43, d.leaf ? dim * 0.23 : dim * 0.81, dim * 0.76)
      tmp.rotation.set(phase, phase * 1.236, 0.91 * Math.cos(phase))
      tmp.updateMatrix()
      flecks.setMatrixAt(flecks.count, tmp.matrix)
      flecks.setColorAt(flecks.count++, color.set(d.tint))
    }
    for (const w of wave) {
      if (w.life <= 0) continue
      w.life -= dt
      if (w.life <= 0) continue
      tmp.position.set(w.x, 0.117, w.z)
      tmp.rotation.set(0, 0, 0)
      tmp.scale.setScalar(0.1 + (0.68 - w.life) * 0.925)
      tmp.updateMatrix()
      ripples.setMatrixAt(ripples.count++, tmp.matrix)
    }
    if (flecks.count) {
      flecks.instanceMatrix.needsUpdate = true
      flecks.instanceColor!.needsUpdate = true
    }
    if (ripples.count) ripples.instanceMatrix.needsUpdate = true
    return kick
  }
  return { hit, step, clear }
}
