import * as T from 'three'
import type { Game } from './game.ts'

// Two fence posts are home to small garden birds. Their local +X axis points
// along the flight path. Wings fold against the breast when perched.
export function songbirds(scene: T.Scene, g: Game) {
  const flock = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.91, flatShading: true }),
    48,
  )
  flock.frustumCulled = false
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage)
  flock.visible = false
  scene.add(flock)
  const root = new T.Object3D(),
    part = new T.Object3D(),
    transform = new T.Matrix4(),
    color = new T.Color()
  const dark = 0x19293a,
    cream = 0xfff6d7,
    gold = 0xf59728
  const launches = [-1, -1]
  const arrivals = [-1, -1]
  let field = g.field
  function put(
    c: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    roll = 0,
    yaw = 0,
    tilt = 0,
  ) {
    part.position.set(x, y, z)
    part.rotation.set(roll, yaw, tilt, 'YXZ')
    part.scale.set(rx, ry, rz)
    part.updateMatrix()
    transform.multiplyMatrices(root.matrix, part.matrix)
    flock.setMatrixAt(flock.count, transform)
    flock.setColorAt(flock.count++, color.set(c))
  }
  function bird(t: number, flight: number, winter: boolean, reverse: boolean) {
    const feather = winter ? 0xe24d39 : reverse ? 0x2eaa87 : 0x338ac4
    const ink = winter ? 0x892f33 : reverse ? 0x125853 : 0x24568b
    const flying = T.MathUtils.smoothstep(flight, 0.08, 0.34)
    const crouch = Math.sin(Math.PI * Math.min(1, flight / 0.19))
    const peck = (1 - flying) * Math.pow(Math.max(0, Math.sin(t * 2.8)), 10)
    const tail = 0.05 * Math.sin(t * 4.1)
    const bob = 0.014 * Math.sin(4 * t) - crouch * 0.067
    const flap = Math.sin((flight - 0.08) * 30) * flying
    const ax = 0.126 - 0.036 * peck + 0.049 * flying,
      ay = 0.162 + bob - 0.085 * peck - 0.046 * flying
    put(ink, -0.248, bob + 0.036, 0, 0.175, 0.046, 0.099, 0, 0, -0.19 + tail)
    put(feather, -0.018, bob, 0, 0.265, 0.198 - 0.055 * flying, 0.17)
    put(cream, 0.051, bob - 0.063, 0, 0.203, 0.145 - 0.044 * flying, 0.143)
    put(feather, ax, ay, 0, 0.171, 0.166, 0.157)
    put(
      gold,
      ax + 0.158,
      ay - 0.019,
      0,
      0.112,
      0.05,
      0.058,
      0,
      0,
      -0.15 - peck * 0.47,
    )
    for (let s = -1; s <= 1; s += 2) {
      put(cream, ax + 0.041, ay - 0.031, s * 0.122, 0.084, 0.078, 0.043)
      put(dark, ax + 0.083, ay + 0.019, s * 0.128, 0.041, 0.047, 0.032)
      if (flying < 0.82)
        put(gold, 0.042, bob - 0.194, s * 0.062, 0.08, 0.023, 0.025)
      // Shoulder and primary feathers share an elbow. The wrist follows the
      // shoulder with a short delay on the upstroke.
      const angle = 0.98 * flap
      const span = 0.11 + 0.15 * flying
      const wingY = span * Math.sin(angle)
      const wingZ = span * Math.cos(angle) * flying
      put(
        ink,
        -0.069,
        bob + 0.047 + wingY * 0.5,
        s * (0.133 + wingZ * 0.5),
        0.18 - 0.05 * flying,
        0.075 - 0.036 * flying,
        0.059 + 0.106 * flying,
        -s * angle,
        0,
        0.27 * (1 - flying),
      )
      const wrist = angle - 0.45 * Math.cos((flight - 0.08) * 30) * flying
      put(
        feather,
        -0.104 - 0.035 * flying,
        bob + 0.065 + wingY + 0.123 * Math.sin(wrist),
        s * (0.14 + wingZ + 0.122 * flying * Math.cos(wrist)),
        0.128 - 0.061 * flying,
        0.05 - 0.025 * flying,
        0.051 + 0.136 * flying,
        -s * wrist,
        -s * 0.34 * flying,
        0.23 * (1 - flying),
      )
    }
  }
  return (
    t: number,
    cx: number,
    cz: number,
    w: number,
    h: number,
    enabled: boolean,
  ) => {
    flock.count = 0
    flock.visible = false
    if (field !== g.field) {
      field = g.field
      launches.fill(-1)
      arrivals.fill(-1)
    }
    if (!enabled || g.endless) return
    for (let i = 0; i < 2; i++) {
      const side = field.seed % 2 === i ? 1 : -1
      // The fence starts at the boundary. On odd-sized fields the first
      // post and all its neighbours fall at half-meter coordinates.
      const offset = i ? field.half * 0.57 : 2
      const x = side * (field.half - Math.round(field.half - offset))
      const z = (i ? -1 : 1) * (field.half + 0.22)
      const distance = Math.hypot(g.r.x - x, g.r.z - z)
      if (arrivals[i] >= 0 && t >= arrivals[i] + 1.1)
        arrivals[i] = launches[i] = -1
      if (launches[i] < 0 && g.pace > 0.25 && distance < 3.94) launches[i] = t
      // Return along the outside of the garden after a quiet interval.
      // Reverse the path, then settle and turn on the post before relaunch.
      const away = launches[i] < 0 ? 0 : t - launches[i]
      if (
        arrivals[i] < 0 &&
        away > 15 + ((field.seed + i * 7) % 13) &&
        distance > 7
      )
        arrivals[i] = t + 7
      const arriving = arrivals[i] >= 0
      const flight = arriving ? Math.max(0, arrivals[i] - t) : away
      if (flight > 7) continue
      const lift = Math.max(0, flight - 0.14)
      const d = 5.7 * (lift - (1 - Math.exp(-lift * 4)) * 0.25)
      const px = x + side * d
      const pz = z + d * (i ? -0.27 : 0.27)
      if (Math.abs(px - cx) > w / 2 + 1 || Math.abs(pz - cz) > h / 2 + 3)
        continue
      const altitude = 1.86 * (1 - Math.exp(-lift * 2.4)) + 0.21 * lift
      const glide = T.MathUtils.smoothstep(lift, 0, 0.32)
      const py =
        (i ? 1.344 : 0.894) + altitude + 0.042 * glide * Math.sin(flight * 30)
      const facing = arriving
        ? 1 - T.MathUtils.smoothstep(t - arrivals[i], 0.3, 1.1)
        : 0
      root.position.set(px, py, pz)
      root.rotation.set(
        0,
        (side === 1 ? 0 : Math.PI) +
          side * Math.PI * facing -
          side * (i ? -1 : 1) * (0.28 + 0.17 * (1 - glide)),
        (arriving ? -0.21 : 0.21) * glide * Math.exp(-lift * 1.8),
        'YXZ',
      )
      root.updateMatrix()
      bird(t + i * 3.4, flight, g.season === 3, i === 1)
    }
    if (flock.count) {
      flock.visible = true
      flock.instanceMatrix.needsUpdate = true
      flock.instanceColor!.needsUpdate = true
    }
  }
}

// Flat, articulated koi swim just below the lily pads and above the blue bed.
// Grouping them in one mesh bounds cost independently of garden size.
export function pondFish(scene: T.Scene) {
  const fish = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial(),
    72,
  )
  fish.frustumCulled = false
  fish.visible = false
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(fish)
  const tmp = new T.Object3D(),
    color = new T.Color()
  function segment(
    tint: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    w: number,
    d: number,
  ) {
    tmp.position.set(x, y, z)
    tmp.rotation.set(0, yaw, 0)
    tmp.scale.set(w, 0.0008, d)
    tmp.updateMatrix()
    fish.setMatrixAt(fish.count, tmp.matrix)
    fish.setColorAt(fish.count++, color.set(tint))
  }
  return {
    reset() {
      fish.count = 0
      fish.visible = false
    },
    swim(t: number, x: number, z: number, r: number) {
      if (fish.count >= 72) return
      const a = t * 0.86 + x * 2.4 + z * 0.2
      const wriggle = Math.sin(t * 8.8 + x + z)
      const size = Math.min(1.26, r)
      const px = x + 0.46 * r * Math.sin(a)
      const pz = z + 0.46 * r * Math.cos(a)
      const yaw = a + 0.106 * wriggle
      const ca = Math.cos(yaw),
        sa = Math.sin(yaw)
      const joint = yaw + 0.5 * wriggle
      segment(0xff862e, px, 0.102, pz, yaw, 0.15 * size, 0.071 * size)
      segment(
        0xfff2c8,
        px + 0.036 * size * ca,
        0.104,
        pz - 0.036 * size * sa,
        yaw,
        0.049 * size,
        0.062 * size,
      )
      segment(
        0xffb14a,
        px - size * (0.11 * ca + 0.064 * Math.cos(joint)),
        0.102,
        pz + size * (0.11 * sa + 0.064 * Math.sin(joint)),
        joint,
        0.084 * size,
        0.043 * size,
      )
    },
    finish() {
      if (!fish.count) return
      fish.visible = true
      fish.instanceMatrix.needsUpdate = true
      fish.instanceColor!.needsUpdate = true
    },
  }
}
