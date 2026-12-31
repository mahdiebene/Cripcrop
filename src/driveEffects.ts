import * as T from 'three'
import type { Game } from './game.ts'
import { rng } from './data.ts'

// Short curved streaks catch the light on a turning blade. Each strip is
// tapered at both ends. The cutting edge is anchored to the actual deck.
function sweep() {
  const v: number[] = [],
    c: number[] = [],
    indices: number[] = []
  for (let k = 0; k <= 14; k++) {
    const f = k / 14,
      a = f * 1.64,
      w = Math.sin(f * Math.PI) * 0.043
    for (const side of [-1, 1]) {
      const r = 1 + side * w
      v.push(Math.cos(a) * r, 0.02 * f, Math.sin(a) * r)
      c.push(0.52 + 0.48 * f, 0.73 + 0.27 * f, 0.49 + 0.51 * f)
    }
    if (k > 0) {
      const n = k * 2
      indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  geo.setIndex(indices)
  return geo
}
export function driveEffects(scene: T.Scene, g: Game) {
  const air = new T.InstancedMesh(
    sweep(),
    new T.MeshBasicMaterial({
      color: 0xeeffb9,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    8,
  )
  const puffs = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({
      color: 0xf3f9e0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
    12,
  )
  for (const draw of [air, puffs]) {
    draw.count = 0
    draw.instanceMatrix.setUsage(T.DynamicDrawUsage)
    draw.frustumCulled = false
    scene.add(draw)
  }
  const smoke = Array.from({ length: 12 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    life: 0,
    angle: 0,
  }))
  const random = rng(68746),
    piece = new T.Object3D(),
    origin = new T.Vector3()
  let cursor = 0,
    pulse = 0,
    strength = 0
  function clear() {
    for (const p of smoke) p.life = 0
    strength = pulse = air.count = puffs.count = 0
  }
  function step(
    dt: number,
    time: number,
    phase: number,
    deck: T.Group,
    chassis: T.Group,
    blades: number,
    baseWidth: number,
    animate: boolean,
  ) {
    if (!animate || !g.p.settings.particles) {
      clear()
      return
    }
    const hover = g.m >= 10
    strength +=
      (Math.min(1, g.load * 2.9) - strength) * (1 - Math.exp(-dt * 11))
    air.count = 0
    if (hover || strength > 0.025) {
      air.material.color.set(
        hover ? 0x60ffff : g.kind === 4 ? 0xffdc53 : 0xf5ffb1,
      )
      air.material.opacity = hover ? 0.83 : 0.78 * strength
      deck.updateWorldMatrix(true, false)
      const width = baseWidth / blades
      for (let j = 0; j < blades; j++) {
        origin.set(
          width * (j + 0.5 - blades * 0.5),
          hover ? 0.085 : 0.229,
          -0.049,
        )
        // The deck's X scale includes the hydraulic extension and retraction.
        origin.applyMatrix4(deck.matrixWorld)
        const rx = deck.scale.x * width * 0.5 + 0.116
        const rz = Math.min(0.795, width * 0.431) + 0.112
        piece.position.copy(origin)
        piece.scale.set(rx, 1, rz)
        for (const side of [0, Math.PI]) {
          piece.rotation.set(0, (j % 2 ? -1 : 1) * phase + side, 0)
          // Scale in deck space so a long cutter produces an ellipse.
          piece.updateMatrix()
          const e = piece.matrix.elements
          const s = Math.sin(piece.rotation.y),
            c = Math.cos(piece.rotation.y)
          const yaw = g.r.a,
            u = Math.cos(yaw),
            v = Math.sin(yaw)
          e[0] = u * rx * c - v * rz * s
          e[2] = -v * rx * c - u * rz * s
          e[8] = u * rx * s + v * rz * c
          e[10] = -v * rx * s + u * rz * c
          air.setMatrixAt(air.count++, piece.matrix)
        }
      }
      air.instanceMatrix.needsUpdate = true
    }
    puffs.count = 0
    if (
      (g.m === 2 || g.m === 5 || g.m === 7 || g.m === 8 || g.m === 9) &&
      !g.p.settings.low
    ) {
      pulse -= dt
      if (pulse <= 0) {
        const p = smoke[cursor++ % smoke.length]
        const side = cursor % 2 ? 1 : -1
        if (g.m === 2 || g.m === 8) origin.set(side * 0.38, 1.06, 0.21)
        else origin.set(0.421, 1.43, -0.432)
        chassis.updateWorldMatrix(true, false)
        origin.applyMatrix4(chassis.matrixWorld)
        p.x = origin.x
        p.y = origin.y
        p.z = origin.z
        p.angle = g.r.a + (random() - 0.5) * 0.71
        p.life = 1
        pulse = 0.255 - 0.132 * strength
      }
      for (const p of smoke) {
        if (p.life <= 0) continue
        p.life = Math.max(0, p.life - dt * 1.54)
        const f = 1 - p.life
        const w = (0.073 + 0.12 * f) * Math.sqrt(p.life)
        p.x += dt * (Math.sin(p.angle) * 0.476 + 0.197)
        p.y += dt * 0.847
        p.z += dt * 0.488 * Math.cos(p.angle)
        piece.position.set(p.x, p.y, p.z)
        piece.rotation.set(f * 3, time * 0.99, p.angle)
        piece.scale.set(w, w * 0.9, w)
        piece.updateMatrix()
        puffs.setMatrixAt(puffs.count++, piece.matrix)
      }
      puffs.instanceMatrix.needsUpdate = true
    }
  }
  return { step, clear }
}
