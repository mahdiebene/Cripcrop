import * as T from 'three'
import type { Game } from './game.ts'
import type { Field } from './field.ts'
import { songbirds, pondFish } from './wildlife.ts'

// Wrap outside the camera's view so the wind moves pollen and rain through
// the world. Moving the camera no longer drags the weather along with it.
const wrap = (x: number, center: number, size: number) =>
  x - Math.round((x - center) / size) * size

export function nature(scene: T.Scene, game: Game) {
  const tmp = new T.Object3D()
  const motes = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xffecaf }),
    100,
  )
  const wings = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({ color: 0xffffff }),
    18,
  )
  const ripples = new T.InstancedMesh(
    new T.RingGeometry(0.91, 1, 24).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xf2fff9,
      transparent: true,
      opacity: 0.45,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    24,
  )
  for (const layer of [motes, wings, ripples]) {
    layer.frustumCulled = false
    layer.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(layer)
  }
  const birds = songbirds(scene, game)
  const koi = pondFish(scene)
  for (let i = 0; i < 6; i++) {
    const color = new T.Color([0xff8895, 0xffd342, 0x5aeefe][i % 3])
    wings.setColorAt(i * 3, color)
    wings.setColorAt(i * 3 + 1, color)
    wings.setColorAt(i * 3 + 2, new T.Color(0x4b3a39))
  }

  function air(
    t: number,
    cx: number,
    cz: number,
    w: number,
    h: number,
    budget: boolean,
  ) {
    const rain = game.sky === 2,
      snow = game.season === 3 && !rain,
      autumn = game.season === 2
    motes.material.color.set(
      rain ? 0xccefff : snow ? 0xffffff : autumn ? 0xffab49 : 0xffec98,
    )
    const breeze = game.p.settings.wind ? (game.sky === 3 ? 1.25 : 0.42) : 0
    motes.count = rain || snow ? (budget ? 42 : 92) : budget ? 9 : 18
    for (let i = 0; i < motes.count; i++) {
      const phase = t + i * 1.13
      const flutter = rain ? 0 : Math.sin(phase) * 0.28
      const y = 4 - ((t * (rain ? 7 : 0.55) + i * 0.77) % 4)
      const x = wrap(i * 3.72 + (rain ? t * 1.25 : t * breeze) + flutter, cx, w)
      const z = wrap(i * 7.61 + t * 0.14, cz + 1.3, h)
      tmp.position.set(x, y, z)
      tmp.rotation.set(0, phase, rain ? 0.17 : phase)
      tmp.scale.set(
        rain ? 0.018 : autumn ? 0.062 : 0.031,
        rain ? 0.205 : autumn ? 0.091 : 0.056,
        0.027,
      )
      tmp.updateMatrix()
      motes.setMatrixAt(i, tmp.matrix)
    }
    motes.instanceMatrix.needsUpdate = true
    wings.visible = !rain && !snow
    if (!wings.visible) return
    wings.count = budget ? 9 : 18
    for (let i = 0; i < wings.count / 3; i++) {
      const phase = t * (0.54 + i * 0.032) + i * 4.12
      const x = wrap(3.5 + i * 5.1 + Math.sin(phase) * 2.7, cx, w)
      const z = wrap(1 + i * 7.31 + Math.cos(phase * 0.79) * 2.34, cz, h)
      const dx = x - game.r.x,
        dz = z - game.r.z
      const lift = 1 - T.MathUtils.smoothstep(Math.hypot(dx, dz), 0.2, 2.2)
      const y = 0.92 + 0.25 * Math.sin(t * 2 + i) + lift * 1.15
      const flap = 0.39 + 0.85 * Math.sin(t * 18 + i * 2.3)
      const heading = Math.atan2(
        -Math.cos(phase),
        0.68 * Math.sin(phase * 0.79),
      )
      for (let side = -1; side <= 1; side += 2) {
        const out = side * 0.083 * Math.cos(flap)
        tmp.position.set(
          x + out * Math.cos(heading),
          y + 0.083 * Math.sin(flap),
          z - out * Math.sin(heading),
        )
        tmp.rotation.set(0, heading, flap * side, 'YXZ')
        tmp.scale.set(0.102, 0.023, 0.087)
        tmp.updateMatrix()
        wings.setMatrixAt(3 * i + (side + 1) / 2, tmp.matrix)
      }
      tmp.rotation.set(0, heading, 0)
      tmp.position.set(x, y, z)
      tmp.scale.set(0.026, 0.022, 0.093)
      tmp.updateMatrix()
      wings.setMatrixAt(3 * i + 2, tmp.matrix)
    }
    wings.instanceMatrix.needsUpdate = true
  }
  function water(
    f: Field,
    t: number,
    cx: number,
    cz: number,
    w: number,
    h: number,
  ) {
    for (const o of f.obstacles) {
      if (o.type !== 'pool') continue
      const x = o.x + f.offsetX,
        z = o.z + f.offsetZ
      if (Math.abs(x - cx) > w / 2 + o.r || Math.abs(z - cz) > h / 2 + o.r)
        continue
      if (f.world === 6 || f.world === 7 || f.world === 3)
        koi.swim(t, x, z, o.r)
      for (let i = 0; i < 2; i++) {
        if (ripples.count === 24) return
        const u =
          (t * 0.39 + Math.abs(x) * 0.71 + Math.abs(z) * 0.12 + 0.5 * i) % 1
        const radius = o.r * (0.033 + 0.31 * u)
        tmp.rotation.set(0, 0, 0)
        tmp.position.set(
          x + Math.sin(x + 4 * i) * o.r * 0.3,
          0.115,
          z + Math.cos(z + 3 * i) * o.r * 0.24,
        )
        tmp.scale.set(radius, 1, radius * 0.89)
        tmp.updateMatrix()
        ripples.setMatrixAt(ripples.count, tmp.matrix)
        tmpColor.setScalar(Math.sin(u * Math.PI) ** 2)
        ripples.setColorAt(ripples.count++, tmpColor)
      }
    }
  }
  const tmpColor = new T.Color()
  return (
    t: number,
    cx: number,
    cz: number,
    cam: T.OrthographicCamera,
    animate: boolean,
  ) => {
    const s = game.p.settings
    const budget = s.low || s.quality === 1
    motes.visible = wings.visible = animate && s.particles
    ripples.visible = animate && !budget
    const w = Math.max(cam.right * 2 + 3, 15),
      h = Math.max(cam.top * 2.37 + 4, 22)
    birds(t, cx, cz, w, h, animate && !budget)
    koi.reset()
    if (motes.visible) air(t, cx, cz, w, h, budget)
    if (ripples.visible) {
      ripples.count = 0
      if (game.endless)
        for (const f of game.adjacent.values()) water(f, t, cx, cz, w, h)
      else water(game.field, t, cx, cz, w, h)
      koi.finish()
      ripples.visible = ripples.count > 0
      if (ripples.visible) {
        ripples.instanceMatrix.needsUpdate = true
        ripples.instanceColor!.needsUpdate = true
      }
    }
  }
}
