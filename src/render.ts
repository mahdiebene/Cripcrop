import * as T from 'three'
import { mower, landscape } from './models.ts'
import { colors, clamp } from './data.ts'
import type { Game } from './game.ts'
import type { Field } from './field.ts'
const uniforms = {
  shadows: { value: 1 },
  travel: { value: new T.Vector2() },
  clock: { value: 0 },
  wind: { value: 1 },
  deck: { value: new T.Vector3() },
  light: { value: new T.Vector3(1, 1, 1) },
  scan: { value: 0 },
  contrast: { value: 0 },
  detail: { value: 1 },
}
const grass = new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms,
  vertexShader: `
attribute vec4 spot;
attribute vec3 tint;
attribute float state;
attribute float shadowWeight;
uniform float shadows;
uniform vec2 travel;
uniform float clock,wind,scan,contrast,detail;
uniform vec3 deck,light;
varying vec3 shade;
void main(){
 vec2 base=spot.xy;
 vec2 world=(modelMatrix*vec4(base.x,0.,base.y,1.)).xz;
 float seed=spot.w, kind=mod(spot.z,16.), treasure=step(16.,spot.z);
 float height=.33+.22*seed;
 if(kind==1.||kind==6.)height*=1.45;
 if(kind==2.||kind==3.)height*=1.22;
 if(kind>7.)height*=1.64;
 float blade=position.z;
 float angle=seed*6.283+blade*2.4;
 vec2 ray=vec2(cos(angle),sin(angle));
 float y=position.y;
 vec2 pos=base+ray*(.035+.09*fract(seed*33.+blade*.21));
 float grain=sin(base.x*.98+sin(base.y))+cos(base.y*1.4+seed*.55);
 float wave=sin(world.x*1.35+clock*1.8+world.y*.7+seed)*wind;
 vec2 away=world-deck.xy;
 float bend=1.-smoothstep(deck.z*.91,deck.z+.53,length(away));
 bool flower=blade==7.;
 bool cut=state>0.;
 vec3 c=tint;
 float width=.085;
 if(flower){
 bool show=(kind==5.&&seed>.56)||(kind==4.)||(kind>9.&&seed>.6);
 if(treasure*scan>0.)show=true;
 if(!show||cut){gl_Position=vec4(0.,0.,2.,1.);return;}
 c=treasure*scan>0.?vec3(1.,.3,.01):kind==5.?(seed>.82?vec3(1.,.55,.37):vec3(1.,1.,.89)):vec3(1.,.92,.36);
 pos=base+vec2(position.x*.074+wave*.054,0.);
 height=height*1.06+position.y*.078;y=1.;
 }else if(cut){
 float a=(blade+position.x*.5)*.8976+seed;
 pos=base+vec2(cos(a),sin(a))*(1.-y)*.242;
 height=.026+.008*seed;
 y=1.;
 c=mix(vec3(.45,.77,.25),vec3(.72,.9,.42),contrast)*(.86+.063*state+.045*seed+.026*grain);
 }else{
 if(blade>detail){gl_Position=vec4(0.,0.,2.,1.);return;}
 pos+=vec2(position.x*width,0.)+y*(ray*.084+vec2(.072*wave,0.)+(travel*.135+normalize(away+vec2(.001))*.075)*bend);
 height*=1.-.44*bend;
 c*=.58+.42*y+.16*seed+.056*grain+.03*wave;
 c+=vec3(.095,.049,.0)*y;
 if(kind>=10.)c+=.13*sin(seed*71.+clock*3.);
 }
 float clouds=smoothstep(.15,1.8,sin(world.x*.32+clock*.1)+sin(world.y*.52+world.x*.23+clock*.18));
 shade=c*light*(1.-shadows*(shadowWeight+clouds*.066));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos.x,height*y,pos.y,1.);
}`,
  fragmentShader: `varying vec3 shade;void main(){gl_FragColor=vec4(shade,1.);}`,
})
function turf(f: Field) {
  let meshes: T.Mesh[] = [],
    refs: [T.InstancedBufferAttribute, number][] = []
  for (let j = 0; j < f.n; j += 32)
    for (let k = 0; k < f.n; k += 32) {
      let geo = new T.InstancedBufferGeometry(),
        vertices: number[] = [],
        spot: number[] = [],
        tint: number[] = [],
        states: number[] = [],
        ids: number[] = [],
        weights: number[] = []
      for (let i = 0; i < 7; i++) vertices.push(-1, 0, i, 1, 0, i, 0.14, 1, i)
      vertices.push(-1, 0, 7, 0, -1, 7, 1, 0, 7, 1, 0, 7, 0, 1, 7, -1, 0, 7)
      for (let z = j; z < Math.min(j + 32, f.n); z++)
        for (let x = k; x < Math.min(k + 32, f.n); x++) {
          let id = z * f.n + x,
            p = f.cells[id]
          if (!p) continue
          let shade = 0
          for (let o of f.near(p.x, p.z)) {
            let ratio =
              Math.hypot(p.x - o.x - 0.39 * o.r, p.z - o.z + 0.37 * o.r) / o.r
            shade = Math.max(shade, Math.max(0, 1.82 - ratio) * 0.36)
          }
          weights.push(shade)
          ids.push(id)
          spot.push(
            p.x,
            p.z,
            p.t + (p.loot < 0 ? 0 : 16),
            (p.x * 43.78 + p.z * 13.45 + 5000) % 1,
          )
          const c = colors[p.t]
          tint.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)
          states.push(f.cut[id])
        }
      let attr = new T.InstancedBufferAttribute(
        new Float32Array(states),
        1,
      ).setUsage(T.DynamicDrawUsage)
      ids.forEach((id, i) => (refs[id] = [attr, i]))
      geo.setAttribute(
        'shadowWeight',
        new T.InstancedBufferAttribute(new Float32Array(weights), 1),
      )
      geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      geo.setAttribute(
        'spot',
        new T.InstancedBufferAttribute(new Float32Array(spot), 4),
      )
      geo.setAttribute(
        'tint',
        new T.InstancedBufferAttribute(new Float32Array(tint), 3),
      )
      geo.setAttribute('state', attr)
      geo.instanceCount = ids.length
      geo.boundingSphere = new T.Sphere(
        new T.Vector3(k * 0.25 + 4 - f.half, 0.5, j * 0.25 + 4 - f.half),
        6.5,
      )
      meshes.push(new T.Mesh(geo, grass))
    }
  return { meshes, refs }
}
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
  let model = mower(g),
    land = new Map<Field, ReturnType<typeof build>>(),
    cx = g.r.x,
    cz = g.r.z,
    t = 0,
    auto = 1.35,
    last = '',
    track = 0
  function build(f: Field) {
    const l = landscape(g, f),
      a = turf(f)
    l.root.add(...a.meshes)
    scene.add(l.root)
    return { ...l, ...a }
  }
  function rebuild() {
    const active = g.endless ? [...g.adjacent.values()] : [g.field]
    for (let [f, l] of land)
      if (!active.includes(f)) {
        release(l.root)
        land.delete(f)
      }
    for (let f of active) if (!land.has(f)) land.set(f, build(f))
    if (!g.endless || Math.abs(cx - g.r.x) > 8 || Math.abs(cz - g.r.z) > 8) {
      cx = g.r.x
      cz = g.r.z
    }
    tracks.count = track = 0
    machine()
  }
  function machine() {
    release(model.group)
    model = mower(g)
    scene.add(model.group)
  }
  const chips = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshBasicMaterial(),
      170,
    ),
    tmp = new T.Object3D(),
    particles = Array.from({ length: 170 }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      size: 0,
    }))
  const tracks = new T.InstancedMesh(
    new T.BoxGeometry(0.052, 0.012, 0.15),
    new T.MeshBasicMaterial({
      color: 0x346931,
      opacity: 0.23,
      transparent: true,
    }),
    80,
  )
  tracks.count = 0
  let ptr = 0
  const shade = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({
      color: 0x15302b,
      transparent: true,
      opacity: 0.39,
    }),
  )
  shade.rotation.x = -Math.PI / 2
  const drone = new T.Mesh(
    new T.OctahedronGeometry(0.29),
    new T.MeshStandardMaterial({ color: 0xf9ca48 }),
  )
  scene.add(shade, chips, tracks, drone)
  chips.frustumCulled = tracks.frustumCulled = false
  g.fx = (x, z, k) => {
    if (!g.p.settings.particles) return
    for (let j = 0; j < (k === 0 ? 1 : 3); j++) {
      let i = ptr++ % particles.length,
        o = particles[i],
        a = Math.random() * 6.28,
        v = 1 + Math.random() * g.speed * 0.72
      Object.assign(o, {
        x,
        y: 0.36,
        z,
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: 1.6 + Math.random() * 2.75,
        life: 0.43 + Math.random() * 0.22,
        size: k === 7 ? 0.115 : 0.067,
      })
      chips.setColorAt(
        i,
        new T.Color(
          g.r.combo > 480 && j === 1 ? 0xffeb52 : colors[k],
        ).multiplyScalar(1.32),
      )
    }
  }
  const motes = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xffecaf }),
    100,
  )
  scene.add(motes)
  motes.frustumCulled = false
  g.changed = (f, i) => {
    let [a, j] = land.get(f)!.refs[i]
    a.setX(j, f.cut[i])
    a.needsUpdate = true
  }
  const butterfly = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({ color: 0xffffff }),
    12,
  )
  butterfly.frustumCulled = false
  scene.add(butterfly)
  for (let i = 0; i < 12; i++)
    butterfly.setColorAt(
      i,
      new T.Color([0xff66db, 0xffce48, 0x55eaff][(i >> 1) % 3]),
    )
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
    gl.setPixelRatio(d)
    gl.setSize(w, h, false)
    const size = ((w < h ? 10.2 : 9.8) * (1 + g.m * 0.049)) / s.zoom,
      unit = size / Math.min(w, h)
    cam.left = -(cam.right = w * unit * 0.5)
    cam.bottom = -(cam.top = h * unit * 0.5)
    cam.updateProjectionMatrix()
  }
  function frame(dt: number) {
    resize()
    const r = g.r,
      s = g.p.settings,
      move = s.motion ? dt : 0
    t += move
    cx += (r.x - Math.sin(r.a) * g.speed * 0.17 - cx) * (1 - Math.exp(-dt * 7))
    cz += (r.z - Math.cos(r.a) * g.speed * 0.17 - cz) * (1 - Math.exp(-dt * 7))
    cam.position.set(cx, 38, cz + 24)
    cam.lookAt(cx, 0, cz)
    const night = Math.floor(r.seed / 24 + 1 + r.sec / 240) % 4,
      light = [0.93, 1, 0.94, 0.71][night] * (g.sky === 1 ? 0.89 : 1)
    sun.intensity = 2.15 * light
    sky.intensity = 1.78 * light
    sun.color.set(
      night === 3 ? 0x91a6ff : night === 2 || g.sky === 5 ? 0xffae68 : 0xffefdb,
    )
    uniforms.light.value.set(
      light,
      light * (g.sky === 5 ? 0.9 : 1),
      night === 3 ? 0.99 : light * (g.sky === 5 ? 0.76 : 1),
    )
    uniforms.shadows.value = +s.shadow
    uniforms.travel.value.set(-Math.sin(r.a), -Math.cos(r.a))
    uniforms.deck.value.set(r.x, r.z, g.width / 2)
    uniforms.clock.value = t
    uniforms.wind.value = s.wind && s.motion ? (g.sky === 3 ? 2 : 1) : 0
    uniforms.scan.value = g.lv(22) || +(g.p.mode === 3 && g.p.trial === 3)
    uniforms.contrast.value = +s.contrast
    uniforms.detail.value =
      s.low || s.quality === 1 ? 3 : s.quality >= 3 ? 6 : 5
    for (let [f, l] of land) {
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
        tree.position.x =
          s.wind && s.motion ? 0.042 * Math.sin(t * 1.37 + z) : 0
        tree.visible =
          Math.abs(x + f.offsetX - r.x) > 1.54 ||
          z + f.offsetZ - r.z < -0.4 ||
          z + f.offsetZ - r.z > 3.6
      }
      l.repair.forEach((o, i) => {
        const v = g.progress >= (i + 1) * 0.18 || g.p.decor[f.world] > i
        o.visible = v
        o.scale.y = v ? Math.min(1, o.scale.y + dt * 2) : 0.01
      })
    }
    model.group.position.set(
      r.x,
      0.043 +
        (s.motion
          ? g.m >= 10
            ? 0.08 + 0.05 * Math.sin(t * 5)
            : g.speed * 0.0027 * Math.sin(g.rot * 2)
          : 0),
      r.z,
    )
    model.group.rotation.z =
      s.motion && g.m === 6 ? 0.06 * Math.sin(g.rot) * g.load : 0
    model.group.rotation.y = r.a
    model.wheels.forEach((o) => (o.rotation.x -= g.speed * dt * 5))
    model.blades.forEach((o, i) => (o.rotation.y = g.rot * (i ? -1 : 1)))
    shade.position.set(r.x + 0.08, 0.065, r.z + 0.05)
    shade.scale.set(g.width * 0.57, 0.65, 1)
    shade.rotation.z = r.a
    shade.visible = s.shadow
    const [X, Z] = g.dronePos()
    drone.visible = !!g.drone
    drone.position.set(X, 0.96 + Math.sin(t * 6) * 0.12, Z)
    drone.rotation.y = t * 6
    if (g.speed > 0.16 && g.r.dist - track > 0.125) {
      track = g.r.dist
      for (let side of [-1, 1]) {
        tmp.position.set(
          r.x + Math.cos(r.a) * side * 0.45,
          0.054,
          r.z - Math.sin(r.a) * side * 0.45,
        )
        tmp.scale.setScalar(1)
        tmp.rotation.set(0, r.a, 0)
        tmp.updateMatrix()
        tracks.setMatrixAt(
          (Math.floor(track * 6) % 40) * 2 + (side > 0 ? 1 : 0),
          tmp.matrix,
        )
      }
      tracks.count = 80
      tracks.instanceMatrix.needsUpdate = true
    }
    chips.visible = tracks.visible = s.particles
    if (s.particles) {
      particles.forEach((o, i) => {
        if (o.life > 0) {
          o.life -= dt
          o.x += o.vx * dt
          o.z += o.vz * dt
          o.y += (o.vy -= 12 * dt) * dt
          tmp.position.set(o.x, o.y, o.z)
          tmp.scale.set(o.size * 0.57, o.size * 2, o.size * 0.4)
          tmp.rotation.set(t * 11 + i, t * 7, i)
        } else tmp.scale.setScalar(0)
        tmp.updateMatrix()
        chips.setMatrixAt(i, tmp.matrix)
      })
      chips.instanceMatrix.needsUpdate = true
      if (chips.instanceColor) chips.instanceColor.needsUpdate = true
    }
    motes.visible = s.particles && s.motion
    if (motes.visible) {
      let rain = g.sky === 2,
        snow = g.season === 3
      motes.material.color.set(
        rain
          ? 0xbde5ff
          : snow
            ? 0xffffff
            : g.season === 2
              ? 0xff9627
              : 0xffec98,
      )
      motes.count = rain || snow ? 100 : 18
      for (let i = 0; i < motes.count; i++) {
        tmp.position.set(
          cx - 9 + ((i * 3.72 + t * 0.42) % 18),
          4 - ((t * (rain ? 7 : 0.61) + i * 0.77) % 4),
          cz - 11 + ((i * 7.61 + t * 0.14) % 22),
        )
        tmp.rotation.set(0, t + i, rain ? 0.17 : t + i)
        tmp.scale.set(0.029, rain ? 0.205 : 0.058, 0.026)
        tmp.updateMatrix()
        motes.setMatrixAt(i, tmp.matrix)
      }
      motes.instanceMatrix.needsUpdate = true
    }
    butterfly.visible = motes.visible && g.sky !== 2 && g.season !== 3
    if (butterfly.visible) {
      for (let i = 0; i < 12; i++) {
        const k = i >> 1,
          side = i % 2 ? 1 : -1
        const wing = Math.sin(t * 19 + k)
        tmp.position.set(
          cx + Math.sin(t * 0.48 + k * 3.7) * 5.2 + side * 0.075,
          1.23 + 0.29 * Math.cos(t * 2 + k),
          cz - 4.5 + Math.cos(t * 0.37 + k * 16.6) * 6,
        )
        tmp.rotation.set(0, 0, wing * side)
        tmp.scale.set(0.123, 0.026, 0.083)
        tmp.updateMatrix()
        butterfly.setMatrixAt(i, tmp.matrix)
      }
      butterfly.instanceMatrix.needsUpdate = true
    }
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
