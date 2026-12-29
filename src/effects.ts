import * as T from 'three'
import { colors, rng } from './data.ts'
import { motionEnabled } from './motion.ts'
import type { Game } from './game.ts'

// The same two instanced draws cover the starter reel and the largest deck.
const segmentCap = 176
const clippingCap = 180
export function mowingEffects(scene: T.Scene, g: Game) {
  const random = rng(23781)
  const pose = new T.Object3D()
  const settings = g.p.settings
  // A slightly folded leaf catches the light as it rolls in the air.
  const leaf = new T.BufferGeometry()
  leaf.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 1, 0, -0.42, -0.13, 0.13, 0.05, -0.86, 0, 0.51, 0.12, 0.17],
      3,
    ),
  )
  leaf.setAttribute(
    'color',
    new T.Float32BufferAttribute(
      [1, 1, 0.88, 0.76, 0.94, 0.84, 0.52, 0.68, 0.67, 0.84, 1, 0.8],
      3,
    ),
  )
  leaf.setIndex([0, 1, 2, 0, 2, 3])
  const chips = new T.InstancedMesh(
    leaf,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    }),
    clippingCap,
  )
  chips.frustumCulled = false
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const particles = Array.from({ length: clippingCap }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0,
    spin: 0,
    phase: 0,
    life: 0,
    wide: 0,
    color: new T.Color(),
  }))
  let cursor = 0
  const swatches = [0xedff87, 0xcbf645, 0x42a639, 0xa2ef39]
  g.fx = (x, z, k, find = false) => {
    if (!settings.particles || !motionEnabled(settings.motion)) return
    const speed = g.pace,
      a = g.r.a
    const vx = Math.cos(a),
      vz = -Math.sin(a)
    const radius = g.width * 0.5
    const atDeck = (x - g.r.x) ** 2 + (z - g.r.z) ** 2 < (radius + 0.14) ** 2
    const bright = k === 4 || k >= 10
    const light = settings.low || settings.quality === 1
    const pieces = find ? 8 : light ? 1 : bright ? 5 : k === 0 ? 2 : 3
    for (let i = 0; i < pieces; i++) {
      const o = particles[cursor]
      cursor = (cursor + 1) % clippingCap
      const side = random() < 0.79 ? 1 : -1
      const spread =
        side * (0.88 + 1.26 * random() + Math.min(0.75, 0.11 * speed))
      const back = 0.15 + random() * (0.88 + Math.min(1.6, 0.27 * speed))
      const dust = k === 7 && i === 1
      const petal = k === 5 && i === 0
      // Start just below the chute. Some pieces fall inside the wheel
      // tracks, the rest scatter over the tall grass to either side.
      const offset = side * radius * (0.63 + 0.35 * random())
      const rear = random() * 0.18
      o.x = atDeck && !find ? g.r.x + vx * offset - vz * rear : x
      o.z = atDeck && !find ? g.r.z + vz * offset + vx * rear : z
      o.y = find ? 0.62 : 0.39
      o.vx = vx * spread - vz * back
      o.vz = vz * spread + vx * back
      o.vy =
        (find ? 4.2 : bright ? 3.1 : 2.25) +
        random() * 1.84 +
        Math.min(0.68, speed * 0.13)
      o.spin = side * (6 + random() * 9)
      o.phase = random() * 6.28
      o.size =
        (find ? 0.123 : bright || petal ? 0.118 : 0.093) *
        (0.8 + random() * 0.56)
      o.wide = dust ? 1.6 : petal || find ? 1.18 : 0.93
      o.life = 0.59 + random() * 0.24
      const color = find
        ? i % 2
          ? 0xffcf36
          : 0xfffcbc
        : dust
          ? 0xf8cf81
          : petal
            ? random() < 0.5
              ? 0xfff4e0
              : 0xff8873
            : bright && i % 2
              ? 0xfffbc7
              : k <= 3 || k === 5
                ? swatches[Math.floor(random() * 4)]
                : colors[k]
      o.color.set(color).multiplyScalar(0.92 + random() * 0.4)
    }
  }
  function clippings(dt: number) {
    let count = 0
    const friction = Math.exp(-dt * 1.45)
    for (const o of particles) {
      if (o.life <= 0) continue
      o.life -= dt
      o.x += o.vx * dt
      o.z += o.vz * dt
      o.y += (o.vy - 7.4 * dt) * dt
      o.vx *= friction
      o.vz *= friction
      o.vy -= 14.8 * dt
      if (o.y < 0.059) {
        if (o.vy < -1.2 && o.life > 0.1) {
          o.vy = -o.vy * 0.16
          o.vx *= 0.43
          o.vz *= 0.43
        } else {
          o.vy = o.vx = o.vz = o.spin = 0
          o.life = Math.min(o.life, 0.13)
        }
        o.y = 0.059
      }
      if (o.life <= 0) continue
      const size = o.size * Math.min(1, o.life * 5)
      o.phase += dt * o.spin
      pose.position.set(o.x, o.y, o.z)
      pose.rotation.set(o.phase, o.vz + o.phase * 0.5, o.phase * 0.62 + o.vx)
      pose.scale.set(size * o.wide, size, size)
      pose.updateMatrix()
      chips.setMatrixAt(count, pose.matrix)
      chips.setColorAt(count++, o.color)
    }
    chips.count = count
    if (count) {
      chips.instanceMatrix.needsUpdate = true
      chips.instanceColor!.needsUpdate = true
    }
  }

  // Join successive tyre contact points, including curves. Fade by distance
  // and time so an old segment never pops out when the ring buffer wraps.
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const birth = new T.InstancedBufferAttribute(
    new Float32Array(segmentCap * 2),
    2,
  ).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('birth', birth)
  const now = new T.Vector2()
  const tracks = new T.InstancedMesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { now: { value: now } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec2 birth;
      uniform vec2 now;
      varying float density;
      varying float across;
      void main(){
        vec2 age=now-birth;
        density=(1.-smoothstep(.4,3.5,age.x))*(1.-smoothstep(1.1,5.,age.y));
        across=uv.x*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying float density;
      varying float across;
      void main(){
        gl_FragColor=vec4(.10,.34,.20,.32*density*(1.-smoothstep(.16,1.,abs(across))));
      }
    `,
    }),
    segmentCap,
  )
  tracks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  tracks.frustumCulled = false
  let next = 0,
    prevDistance = -1
  const previous = [new T.Vector2(), new T.Vector2()]
  function tread(halfTrack: number, rear: number) {
    const { r } = g
    now.set(g.p.time, r.dist)
    if (prevDistance >= 0 && r.dist - prevDistance < 0.075) return
    const sin = Math.sin(r.a),
      cos = Math.cos(r.a)
    for (let i = 0; i < 2; i++) {
      const lateral = i ? halfTrack : -halfTrack
      const x = r.x + cos * lateral + sin * rear,
        z = r.z - sin * lateral + cos * rear
      const p = previous[i]
      const dx = x - p.x,
        dz = z - p.y,
        length = Math.hypot(dx, dz)
      if (prevDistance >= 0 && length < 0.8 && length > 0.005) {
        pose.position.set((x + p.x) / 2, 0.042, (z + p.y) / 2)
        pose.rotation.set(0, Math.atan2(dx, dz), 0)
        pose.scale.set(0.104, 1, length + 0.008)
        pose.updateMatrix()
        tracks.setMatrixAt(next, pose.matrix)
        birth.setXY(next, now.x, now.y)
        next = (next + 1) % segmentCap
        tracks.count = Math.min(segmentCap, tracks.count + 1)
        tracks.instanceMatrix.needsUpdate = birth.needsUpdate = true
      }
      p.set(x, z)
    }
    prevDistance = r.dist
  }
  scene.add(chips, tracks)
  function reset() {
    tracks.count = chips.count = next = 0
    prevDistance = -1
    for (const o of particles) o.life = 0
  }
  reset()
  return {
    reset,
    update(dt: number, halfTrack: number, rear: number) {
      if (!settings.particles) {
        if (tracks.count || chips.count || prevDistance >= 0) reset()
        return
      }
      if (motionEnabled(settings.motion)) clippings(dt)
      else if (chips.count) {
        chips.count = 0
        for (const o of particles) o.life = 0
      }
      tread(halfTrack, rear)
    },
  }
}
