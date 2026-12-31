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
      [
        0.16, 1.17, 0.16, -0.37, 0.08, 0.14, 0, 0.1, -0.14, 0.43, 0.16, 0.11,
        -0.19, -0.86, 0.19, 0.24, -0.79, 0.26,
      ],
      3,
    ),
  )
  leaf.setAttribute(
    'color',
    new T.Float32BufferAttribute(
      [
        1.35, 1.24, 1, 0.64, 0.78, 0.63, 1.21, 1.19, 0.92, 0.92, 1.03, 0.79,
        0.36, 0.53, 0.49, 0.57, 0.78, 0.69,
      ],
      3,
    ),
  )
  leaf.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 5, 2, 5, 3])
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
    born: 0,
    new: false,
    flutter: 0,
    color: new T.Color(),
  }))
  // Reserve a little space for finds. A wide deck may cut hundreds of
  // clumps per second, but each fragment should finish its flight.
  const everyday = clippingCap - 16
  let cursor = 0,
    sparkle = 0,
    allowance = 12,
    previousTime = g.p.time
  const swatches = [0xf3ff95, 0xc9fc49, 0x379033, 0x87e53a]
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
    const now = g.p.time
    allowance = Math.min(
      12,
      allowance + Math.max(0, now - previousTime) * (light ? 76 : 174),
    )
    previousTime = now
    const pieces = find ? 8 : light ? 1 : bright ? 5 : k === 0 ? 3 : 4
    for (let i = 0; i < pieces; i++) {
      if (!find && allowance < 1) break
      const o = particles[find ? everyday + sparkle : cursor]
      if (find) sparkle = (sparkle + 1) % 16
      else {
        cursor = (cursor + 1) % everyday
        allowance--
      }
      o.born = g.p.time
      o.new = true
      // Some fragments stay in the slipstream and land between the wheels.
      // The rest fly clear of the tall fringe on the discharge side.
      const blade = !find && atDeck && i === 0
      const sweep = !find && atDeck && !blade && random() < 0.36
      const side = blade
        ? vx * (x - g.r.x) + vz * (z - g.r.z) > 0
          ? 1
          : -1
        : random() < 0.84
          ? 1
          : -1
      const spread =
        side *
        (sweep
          ? -1.45 * random()
          : 1.16 + 1.25 * random() + Math.min(0.83, 0.21 * speed))
      const back =
        (sweep ? 1.23 : 0.17) + random() * (1.24 + Math.min(1.05, 0.21 * speed))
      const dust = k === 7 && i === 1
      const petal = k === 5 && i === 0
      // Start just below the chute. Some pieces fall inside the wheel
      // tracks, the rest scatter over the tall grass to either side.
      const edge = side > 0 ? g.rightWing : g.leftWing
      const offset =
        side * Math.min(radius, edge || radius) * (0.66 + 0.33 * random())
      const rear = sweep ? 0.32 : random() * 0.18
      o.x = atDeck && !find && !blade ? g.r.x + vx * offset - vz * rear : x
      o.z = atDeck && !find && !blade ? g.r.z + vz * offset + vx * rear : z
      o.y = find ? 0.62 : blade ? 0.29 : 0.433
      o.vx = vx * spread - vz * back
      o.vz = vz * spread + vx * back
      o.vy =
        (find ? 4.5 : sweep ? 1.91 : bright || petal ? 4.21 : 3.38) +
        random() * 1.45 +
        Math.min(0.68, speed * 0.13)
      o.spin = side * (4.7 + random() * 7)
      o.flutter = petal ? 1 : find ? 0.3 : 0.62
      o.phase = random() * 6.28
      o.size =
        (find ? 0.134 : petal ? 0.127 : sweep ? 0.105 : blade ? 0.153 : 0.118) *
        (0.81 + random() * 0.54)
      o.wide = dust ? 1.58 : petal || find ? 1.61 : blade ? 0.779 : 1.05
      o.life = 0.7 + random() * 0.21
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
  function clippings(frame: number) {
    let count = 0
    const drag = 1.54
    const damping = Math.exp(-frame * drag)
    for (const o of particles) {
      if (o.life <= 0) continue
      // On slower displays a frame may contain several cutting steps.
      // Advance each fragment only by the time since its own contact.
      const dt = o.new ? Math.min(frame, Math.max(0, g.p.time - o.born)) : frame
      o.new = false
      o.life -= dt
      const friction = dt === frame ? damping : Math.exp(-dt * drag)
      const flight = (1 - friction) / drag
      o.x += o.vx * flight
      o.z += o.vz * flight
      o.y += (o.vy - 7.4 * dt) * dt
      o.vx *= friction
      o.vz *= friction
      o.vy -= 14.8 * dt
      if (o.y < 0.059) {
        if (o.vy < -1.2 && o.life > 0.1) {
          o.vy = -o.vy * 0.13
          o.spin *= 0.26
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
      const lift = Math.min(1, (o.y - 0.059) * 3)
      o.phase += dt * o.spin
      pose.position.set(
        o.x + Math.sin(o.phase) * 0.064 * o.flutter * lift,
        o.y,
        o.z,
      )
      // Turn in the air and settle nearly flat on the lawn.
      pose.rotation.set(
        -1.57 + lift * (0.78 + 0.87 * Math.sin(o.phase)),
        o.phase * 0.62 + o.vx,
        lift * o.phase,
        'YXZ',
      )
      pose.scale.set(size * o.wide, size, size)
      pose.updateMatrix()
      chips.setMatrixAt(count, pose.matrix)
      chips.setColorAt(count++, o.color)
    }
    chips.count = count
    if (count) {
      for (const attr of [chips.instanceMatrix, chips.instanceColor!]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, count * attr.itemSize)
        attr.needsUpdate = true
      }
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
  const hover = { value: 0 }
  const tracks = new T.InstancedMesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { now: { value: now }, hover },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec2 birth;
      uniform vec2 now;
      uniform float hover;
      varying float density;
      varying float across;
      varying float tread;
      void main(){
        vec2 age=now-birth;
        density=(1.-smoothstep(.45,4.15,age.x))*(1.-smoothstep(1.35,5.7,age.y));
        if(hover>0.) density=(1.-smoothstep(.035,.59,age.x))*(1.-smoothstep(.25,2.35,age.y));
        across=uv.x*2.-1.;
        tread=uv.y*3.+across*.38;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      uniform float hover;
      varying float density;
      varying float across;
      varying float tread;
      void main(){
        float path=1.-smoothstep(.31,1.,abs(across));
        if(hover>0.){
          vec3 rim=hover>1.5?vec3(.51,.4,1.):vec3(.055,.85,.89);
          vec3 core=mix(rim,vec3(.69,1.,1.),1.-smoothstep(.08,.44,abs(across)));
          gl_FragColor=vec4(core,.72*density*path);
          return;
        }
        float rib=.71+.29*smoothstep(-.1,.16,sin(tread*6.283));
        gl_FragColor=vec4(.077,.234,.12,.45*density*path*mix(1.,rib,smoothstep(.0,.35,abs(across))));
      }
    `,
    }),
    segmentCap,
  )
  tracks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  tracks.frustumCulled = false
  let next = 0,
    prevAngle = 0,
    prevDistance = -1
  const previous = [new T.Vector2(), new T.Vector2()]
  function tread(
    halfTrack: number,
    rear: number,
    angle: number,
    shift: number,
  ) {
    hover.value = Math.max(0, g.m - 9)
    const { r } = g
    now.set(g.p.time, r.dist)
    // The outer wheel still rolls while pivoting in a small space.
    const wheelPath =
      r.dist - prevDistance + halfTrack * Math.abs(angle - prevAngle)
    if (prevDistance >= 0 && wheelPath < 0.077) return
    prevAngle = angle
    const sin = Math.sin(angle),
      cos = Math.cos(angle)
    for (let i = 0; i < 2; i++) {
      const lateral = shift + (i ? halfTrack : -halfTrack)
      const x = r.x + cos * lateral + sin * rear,
        z = r.z - sin * lateral + cos * rear
      const p = previous[i]
      const dx = x - p.x,
        dz = z - p.y,
        length = Math.hypot(dx, dz)
      if (prevDistance >= 0 && length < 0.8 && length > 0.005) {
        pose.position.set((x + p.x) / 2, 0.042, (z + p.y) / 2)
        pose.rotation.set(0, Math.atan2(dx, dz), 0)
        pose.scale.set(
          hover.value ? 0.346 : g.m >= 5 ? 0.18 : 0.137,
          1,
          length + 0.012,
        )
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
    allowance = 12
    previousTime = g.p.time
    for (const o of particles) o.life = 0
  }
  reset()
  return {
    reset,
    update(
      dt: number,
      halfTrack: number,
      rear: number,
      angle = g.r.a,
      shift = 0,
    ) {
      if (!settings.particles) {
        if (tracks.count || chips.count || prevDistance >= 0) reset()
        return
      }
      if (motionEnabled(settings.motion)) clippings(dt)
      else if (chips.count) {
        chips.count = 0
        for (const o of particles) o.life = 0
      }
      tread(halfTrack, rear, angle, shift)
    },
  }
}
