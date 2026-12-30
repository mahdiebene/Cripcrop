import * as T from 'three'
import { mower, landscape, helperDrone } from './models.ts'
import {
  FollowCamera,
  Suspension,
  motionEnabled,
  GrassWake,
  Linkage,
} from './motion.ts'
import { clamp } from './data.ts'
import { mowingEffects } from './effects.ts'
import { nature } from './nature.ts'
import type { Game } from './game.ts'
import type { Field } from './field.ts'
import { turf, grass, uniforms } from './turf.ts'
function release(root: T.Object3D) {
  root.removeFromParent()
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.dispose()
    else if (o instanceof T.Mesh && o.material === grass) o.geometry.dispose()
  })
}
export function view(g: Game, canvas: HTMLCanvasElement) {
  const gl = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }),
    scene = new T.Scene(),
    cam = new T.OrthographicCamera(-6, 6, 8, -8, 0.1, 130)
  const sun = new T.DirectionalLight(0xffedcc, 2.13),
    sky = new T.HemisphereLight(0xfffcf2, 0xc8edff, 1.72)
  sun.position.set(-5, 10, 4)
  scene.add(sun, sky)
  const frustum = new T.Frustum()
  const projection = new T.Matrix4()
  const cullCenter = new T.Vector2(Infinity, Infinity)
  const follow = new FollowCamera()
  const wake = new GrassWake()
  const linkage = new Linkage()
  // Keep GPU timestamps relative to this page even with an old save.
  const origin = g.p.time
  const roll = new Suspension(),
    pitch = new Suspension()
  let model: ReturnType<typeof mower>,
    land = new Map<Field, ReturnType<typeof build>>(),
    t = 0,
    auto = 1.35,
    last = '',
    heading = g.r.a,
    priorSpeed = 0,
    previousRun = g.r,
    wheelTravel = g.r.dist
  function build(f: Field) {
    const l = landscape(g, f),
      a = turf(f)
    l.root.add(...a.meshes)
    scene.add(l.root)
    return { ...l, ...a }
  }
  function rebuild() {
    cullCenter.x = Infinity
    const active = g.endless ? [...g.adjacent.values()] : [g.field]
    for (let [f, l] of land)
      if (!active.includes(f)) {
        release(l.root)
        land.delete(f)
      }
    for (let f of active) if (!land.has(f)) land.set(f, build(f))
    if (
      !machineKey ||
      previousRun !== g.r ||
      !g.endless ||
      Math.hypot(follow.x - g.r.x, follow.z - g.r.z) > 8
    ) {
      follow.reset(g.r.x, g.r.z)
      wake.reset(g.r.x, g.r.z)
      linkage.reset(g.r.bag / g.capacity)
      previousRun = g.r
      wheelTravel = g.r.dist
      roll.reset()
      pitch.reset()
      heading = g.r.a
      priorSpeed = 0
      effects.reset()
      machine()
    }
  }
  let machineKey = ''
  function machine() {
    const key = [
      g.m,
      g.p.paint,
      g.mastery,
      g.lv(0),
      g.lv(6),
      g.lv(17),
      g.lv(19),
      g.lv(20),
      g.lv(21),
      g.relax,
      g.lv(22),
      g.lv(23),
      g.lv(25),
    ].join()
    if (key === machineKey) return
    machineKey = key
    linkage.reset(g.r.bag / g.capacity)
    effects.reset()
    if (model) release(model.group)
    model = mower(g)
    scene.add(model.group)
  }
  const effects = mowingEffects(scene, g)
  const atmosphere = nature(scene, g)
  const shade = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 local;
        void main(){
          local = (uv-.5)*2.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 local;
        void main(){
          vec2 u=local*local;
          float v = 1.-smoothstep(.09,1.,dot(u,u));
          gl_FragColor=vec4(.05,.16,.13,.41*v*v);
        }`,
    }),
  )
  shade.rotation.x = -Math.PI / 2
  const drone = helperDrone()
  const droneShadow = shade.clone()
  droneShadow.scale.set(0.38, 0.38, 1)
  scene.add(shade, drone.root, droneShadow)
  const tint = new T.Color()
  g.changed = (f, i) => {
    land
      .get(f)!
      .changed(i, motionEnabled(g.p.settings.motion) ? g.p.time - origin : -10)
  }
  const mist = new T.Fog(0xfff6ec, 36, 67)
  g.rebuild = rebuild
  rebuild()
  function resize() {
    const s = g.p.settings,
      w = innerWidth,
      h = innerHeight,
      d = Math.min(
        devicePixelRatio,
        s.low ? 1 : [auto, 0.78, 1.15, 1.55, 2][s.quality],
      )
    const key = [w, h, d, s.zoom, g.m].join()
    if (key === last) return
    last = key
    if (
      canvas.width !== Math.floor(w * d) ||
      canvas.height !== Math.floor(h * d) ||
      gl.getPixelRatio() !== d
    )
      gl.setDrawingBufferSize(w, h, d)
    const size = ((w < h ? 10.2 : 9.8) * (1 + g.m * 0.049)) / s.zoom,
      unit = size / Math.min(w, h)
    cam.left = -(cam.right = w * unit * 0.5)
    cam.bottom = -(cam.top = h * unit * 0.5)
    cam.updateProjectionMatrix()
    cullCenter.x = Infinity
  }
  function frame(dt: number) {
    resize()
    const r = g.r,
      s = g.p.settings,
      animate = motionEnabled(s.motion)
    wake.step(r.x, r.z, dt, animate)
    if (animate) t += dt
    follow.step(r.x, r.z, dt, animate)
    const cx = follow.x,
      cz = follow.z
    cam.position.set(cx, 38, cz + 24)
    cam.lookAt(cx, 0, cz)
    // Pad every plane by more than the distance the fixed-angle camera
    // can move before the next visibility update, including diagonal motion.
    if (Math.hypot(cx - cullCenter.x, cz - cullCenter.y) >= 1) {
      cullCenter.set(cx, cz)
      cam.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        projection.multiplyMatrices(
          cam.projectionMatrix,
          cam.matrixWorldInverse,
        ),
      )
      for (const plane of frustum.planes) plane.constant += 1.15
      for (const l of land.values()) l.cull(frustum)
    }
    const skyPhase = (r.seed / 24 + 1 + r.sec / 240) % 4
    const night = Math.floor(skyPhase)
    const twilight = T.MathUtils.smoothstep(skyPhase - night, 0.89, 1)
    const brightness = [0.93, 1, 0.94, 0.71, 0.93]
    const light =
      T.MathUtils.lerp(brightness[night], brightness[night + 1], twilight) *
      (g.sky === 1 ? 0.89 : 1)
    const sunColors = [0xffefd2, 0xffefdb, 0xffae68, 0x91a6ff, 0xffefd2]
    sun.intensity = 2.15 * light
    sky.intensity = 1.78 * light
    sun.color
      .set(sunColors[night])
      .lerp(tint.set(sunColors[night + 1]), twilight)
    if (g.sky === 5) sun.color.lerp(tint.set(0xffae68), 0.64)
    const moon = night === 3 ? 1 - twilight : night === 2 ? twilight : 0
    uniforms.light.value.set(
      light,
      light * (g.sky === 5 ? 0.9 : 1),
      T.MathUtils.lerp(light * (g.sky === 5 ? 0.76 : 1), 0.99, moon),
    )
    uniforms.shadows.value = +s.shadow
    const flow = animate ? Math.min(1, g.pace * 0.7) : 0
    uniforms.travel.value.set(-Math.sin(r.a) * flow, -Math.cos(r.a) * flow)
    uniforms.deck.value.set(r.x, r.z, g.width / 2)
    uniforms.clock.value = t
    uniforms.elapsed.value = g.p.time - origin
    uniforms.wake.value.set(wake.x, wake.z, wake.strength)
    uniforms.helper.value.z = 0
    uniforms.wind.value = s.wind && animate ? (g.sky === 3 ? 2 : 1) : 0
    uniforms.scan.value = g.lv(22) || +(g.p.mode === 3 && g.p.trial === 3)
    uniforms.protectedBeds.value = +(g.p.mode === 3 && g.p.trial === 4)
    uniforms.contrast.value = +s.contrast
    uniforms.detail.value =
      s.low || s.quality === 1 || (!s.quality && auto < 1)
        ? 4
        : s.quality >= 3
          ? 7
          : 6
    for (let [f, l] of land) {
      l.detail(uniforms.detail.value)
      l.shadows.visible = s.shadow
      for (let tree of l.trees) {
        let { x, z } = tree.userData
        if (
          Math.abs(x + f.offsetX - r.x) > 23 ||
          Math.abs(z + f.offsetZ - r.z) > 23
        ) {
          tree.visible = false
          continue
        }
        const radius = tree.userData.r
        const dx = x + f.offsetX - r.x,
          dz = z + f.offsetZ - r.z
        const cover = Math.hypot(dx, (dz - 1.15 * radius) * 0.86)
        // Taper the canopy only where it crosses the camera-to-deck sight
        // line. A trunk-local pivot keeps the roots fixed while it sways.
        const target =
          0.11 +
          0.89 *
            T.MathUtils.smoothstep(
              cover,
              1.09 * radius + 0.46,
              1.92 * radius + 0.91,
            )
        const size = animate
          ? tree.scale.y + (target - tree.scale.y) * (1 - Math.exp(-dt * 13))
          : target
        tree.visible = true
        tree.scale.set(0.57 + 0.43 * size, size, 0.57 + 0.43 * size)
        tree.rotation.z =
          uniforms.wind.value * 0.022 * Math.sin(t * 1.37 + z + x * 0.24)
      }
      l.repair.forEach((o, i) => {
        const v = g.progress >= (i + 1) * 0.18 || g.p.decor[f.world] > i
        o.visible = v
        o.scale.y = !animate ? 1 : v ? Math.min(1, o.scale.y + dt * 2) : 0.01
      })
    }
    const acceleration = (g.pace - priorSpeed) / Math.max(0.01, dt)
    priorSpeed = g.pace
    // Suspension moves the chassis but leaves the contact patches on the lawn.
    const lean = roll.step(
      clamp(-g.turnRate * g.pace * 0.0065, -0.1, 0.1),
      dt,
      19,
    )
    const tilt = pitch.step(clamp(acceleration * 0.004, -0.068, 0.068), dt, 22)
    const bounce =
      g.m >= 10
        ? 0.085 + 0.04 * Math.sin(t * 3)
        : Math.min(g.pace, 4) * 0.005 * Math.sin(r.dist * 6.1)
    model.group.position.set(r.x, 0.04, r.z)
    model.group.rotation.y = r.a
    model.chassis.position.y = animate ? bounce : 0
    model.chassis.rotation.set(animate ? tilt : 0, 0, animate ? lean : 0)
    model.group.scale.x = g.m === 11 ? g.width / model.width : 1
    const distance = Math.max(0, r.dist - wheelTravel)
    const yaw = r.a - heading
    heading = r.a
    wheelTravel = r.dist
    for (const wheel of model.wheels) {
      const travel = distance + wheel.position.x * yaw
      wheel.rotation.order = 'YXZ'
      wheel.rotation.y = wheel.userData.front ? g.turnRate * 0.048 : 0
      wheel.rotation.x -= travel / wheel.userData.radius
    }
    model.roller.rotation.x -= distance / 0.087
    const fraction = Math.min(r.bag / g.capacity, 1)
    linkage.step(
      dt,
      g.pace,
      acceleration,
      g.turnRate,
      g.load,
      fraction,
      1 + g.lv(1) * 0.08,
      animate,
    )
    const fill = linkage.contents.value
    model.fill.visible = fill > 0.008
    model.fill.scale.set(
      Math.min(1, fill * 16),
      0.19 + fill,
      0.25 + 0.75 * fill,
    )
    model.handle.rotation.set(linkage.pitch.value, linkage.yaw.value, 0)
    model.fan.rotation.y = linkage.phase
    for (let i = 0; i < model.blades.length; i++)
      model.blades[i].rotation.y = linkage.phase * (i % 2 ? -2 : 2)
    shade.position.set(r.x + 0.07, 0.047, r.z + 0.085)
    shade.scale.set(g.width * 0.73, g.m < 5 ? 0.86 : 1.06, 1)
    shade.rotation.z = r.a
    shade.visible = s.shadow
    drone.root.visible = !!g.drone && !(g.p.mode === 3 && g.p.trial === 4)
    droneShadow.visible = drone.root.visible && s.shadow
    if (drone.root.visible) {
      const [X, Z] = g.dronePos()
      uniforms.helper.value.set(X, Z, animate ? 1 : 0)
      drone.root.position.set(X, 0.94 + Math.sin(t * 4) * 0.086, Z)
      drone.root.rotation.set(
        animate ? -g.pace * 0.016 : 0,
        r.a,
        animate ? lean : 0,
        'YXZ',
      )
      drone.pose(t)
      droneShadow.position.set(X + 0.09, 0.044, Z + 0.06)
    }
    const rearWheel = model.wheels[1].position
    effects.update(dt, Math.abs(rearWheel.x) * model.group.scale.x, rearWheel.z)
    atmosphere(t, cx, cz, cam, animate)
    scene.fog = g.sky === 4 ? mist : null
    gl.render(scene, cam)
  }
  return {
    frame,
    machine,
    resize,
    adapt: (fps: number) => {
      auto = clamp(auto + (fps < 28 ? -0.15 : fps > 53 ? 0.05 : 0), 0.75, 1.65)
    },
    gl,
  }
}
