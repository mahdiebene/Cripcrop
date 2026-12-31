import * as T from 'three'
import type { Game } from './game.ts'
import { machines, clamp } from './data.ts'
import { mower } from './models.ts'
import { motionEnabled } from './motion.ts'
import { fmt } from './hud.ts'
import './garage.css'

export function garageMenu(g: Game, i: number) {
  const [name, , , power, , , perk] = machines[i]
  const p = g.p,
    active = p.machine === i,
    owned = p.owned.includes(i),
    price = g.dealer(i)
  const xp = Math.min(10, Math.floor(Math.sqrt(p.xp[i] / 12000)))
  const pace = machines[i][2] * (1 + g.lv(3, i) * 0.07 + xp * 0.015)
  const stats = [
    ['Width', g.widthAt(i).toFixed(2) + ' m'],
    ['Speed', pace.toFixed(2) + ' m/s'],
    ['Power', (power + g.lv(2, i)) * (1 + g.lv(20)) + ' hp'],
  ]
  const action = active
    ? '✓ Equipped'
    : owned
      ? 'Equip mower'
      : 'Buy · $' + fmt(price)
  return `<div class="showroom">
   <div class="turntable" id="studio">
     <span class="model-count">${String(i + 1).padStart(2, '0')} / ${machines.length}</span>
     <button data-action="inspect:${(i + machines.length - 1) % machines.length}" aria-label="Previous mower">‹</button>
     <button data-action="inspect:${(i + 1) % machines.length}" aria-label="Next mower">›</button>
     <span class="orbit" aria-hidden="true"><svg viewBox="0 0 48 16"><path d="M9 4 C-11 12 46 19 45 8 Q44 4 33 3M37 0l-6 3 5 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg></span>
   </div>
   <div class="spec">
     <div class="model-title">${name}${owned ? '<small>Lv ' + xp + '</small>' : ''}</div>
     <small>${perk}</small>
     <div class="figures">${stats.map(([label, value]) => `<div><small>${label}</small>${value}</div>`).join('')}</div>
     <button class="mount ${active ? 'installed' : 'go'}" data-action="equip:${i}" ${active || (!owned && p.cash < price) ? 'disabled' : ''}>${action}</button>
   </div>
 </div>
 <div class="rack">${machines
   .map(
     (
       [name, , , , , paint],
       j,
     ) => `<button data-action="inspect:${j}" class="sample" aria-label="Preview ${name}" aria-pressed="${i === j}" style="--paint:#${paint.toString(16).padStart(6, '0')}">
 <canvas width="168" height="110" data-thumb="${j}"></canvas>${name}${p.machine === j ? '<b>✓</b>' : ''}</button>`,
   )
   .join('')}</div>
 <div class="swatches">${['Factory', 'Honey', 'Ice']
   .map((name, j) => {
     const locked =
       j === 1 ? p.complete < 5 : j === 2 && !p.items.every(Boolean)
     return `<button data-action="paint:${j}" ${locked ? 'disabled' : ''} aria-pressed="${j === p.paint}"><i style="background:${['#' + machines[i][5].toString(16).padStart(6, '0'), '#ffb61a', '#48edff'][j]}"></i>${name}${locked ? '<small>' + (j === 1 ? '5 jobs' : '9 finds') + '</small>' : ''}</button>`
   })
   .join('')}</div>`
}

type Model = ReturnType<typeof mower>
function release(model: Model) {
  model.group.removeFromParent()
  model.group.traverse((obj) => {
    if (obj instanceof T.InstancedMesh) obj.dispose()
  })
}

// One small, reusable renderer for the whole garage. Only the selected
// mower stays animated. Thumbnails are drawn once per configuration.
export function showroom(g: Game) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  const canvas = renderer.domElement
  canvas.setAttribute('role', 'img')
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.01, 40)
  const sun = new T.DirectionalLight(0xffefd4, 2.25),
    rim = new T.DirectionalLight(0xbfeeff, 2)
  sun.position.set(4, 7, -5)
  rim.position.set(-5, 4, 4)
  scene.add(sun, rim, new T.HemisphereLight(0xfffbed, 0xabc4d9, 1.76))
  const shade = new T.Mesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
 varying vec2 p;void main(){p=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;void main(){float f=max(0.,1.-dot(p,p));gl_FragColor=vec4(.03,.125,.11,.57*f*f);}`,
    }),
  )
  scene.add(shade)
  const saved = new Map<number, { key: string; canvas: HTMLCanvasElement }>()
  let index = -1,
    model: Model | undefined,
    stage: HTMLElement | undefined
  let angle = 0.77,
    tilt = 0.48,
    velocity = 0,
    last = 0,
    age = 0,
    pause = 0,
    id = -1,
    x = 0,
    y = 0,
    dirty = true,
    key = ''
  const queue: HTMLCanvasElement[] = []
  const tag = (i: number) =>
    [
      i,
      g.p.paint,
      g.p.xp[i] >= 108000,
      g.relax,
      g.lv(0, i),
      g.lv(6, i),
      g.lv(17),
      g.lv(19),
      g.lv(20),
      g.lv(21),
      g.lv(22),
      g.lv(23),
      g.lv(25),
    ].join()
  canvas.onpointerdown = (e) => {
    if (id !== -1) return
    canvas.setPointerCapture(e.pointerId)
    id = e.pointerId
    x = e.clientX
    y = e.clientY
    velocity = 0
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== id) return
    const delta = (e.clientX - x) * 0.014
    angle += delta
    tilt = clamp(tilt + (e.clientY - y) * 0.009, 0.12, 1.36)
    velocity = clamp(delta * 30, -6, 6)
    x = e.clientX
    y = e.clientY
    dirty = true
  }
  canvas.onlostpointercapture = () => {
    id = -1
    pause = 2
  }
  function mount(i: number) {
    const next = tag(i)
    if (next !== key) {
      if (model) release(model)
      model = mower(g, i)
      scene.add(model.group)
      if (index !== i) {
        angle = 0.8
        tilt = 0.51
        age = 0
      }
      key = next
      index = i
    }
    canvas.setAttribute('aria-label', machines[i][0] + '. Drag to rotate')
    stage = document.getElementById('studio')!
    stage.prepend(canvas)
    queue.length = 0
    document
      .querySelectorAll<HTMLCanvasElement>('[data-thumb]')
      .forEach((target) => {
        const j = Number(target.dataset.thumb),
          stored = saved.get(j)
        if (stored?.key === tag(j))
          target.getContext('2d')!.drawImage(stored.canvas, 0, 0)
        else queue.push(target)
      })
    last = 0
    id = -1
    velocity = 0
    dirty = true
  }
  function draw(
    vehicle: Model,
    i: number,
    w: number,
    h: number,
    yaw: number,
    pitch: number,
  ) {
    renderer.setViewport(0, 0, w, h)
    const cab = i >= 5 && i < 10,
      bot = i >= 10
    const span = vehicle.width,
      depth = bot ? 1.63 : cab ? 2.03 : 2.46
    const height = bot ? 1.21 : i === 7 || i === 9 ? 2.3 : 1.36
    const diameter = Math.hypot(span, depth)
    const scale =
      Math.max(
        ((diameter + 0.05) / (w / h)) * 1.24,
        height * Math.cos(pitch) + diameter * Math.sin(pitch),
      ) * 1.065
    camera.top = scale / 2
    camera.bottom = -camera.top
    camera.right = (camera.top * w) / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    const look = new T.Vector3(0, height * 0.46, i < 5 ? 0.415 : 0)
    camera.position
      .set(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch),
      )
      .multiplyScalar(9)
      .add(look)
    camera.lookAt(look)
    shade.scale.set(span * 1.68, 1, depth * 1.32)
    shade.position.set(0, -0.045, i < 5 ? 0.13 : 0.035)
    renderer.render(scene, camera)
  }
  function thumbnail(target: HTMLCanvasElement) {
    const j = Number(target.dataset.thumb),
      sample = mower(g, j)
    model!.group.visible = false
    scene.add(sample.group)
    draw(sample, j, target.width, target.height, 0.83, 0.58)
    target
      .getContext('2d')!
      .drawImage(
        canvas,
        0,
        canvas.height - target.height,
        target.width,
        target.height,
        0,
        0,
        target.width,
        target.height,
      )
    const snapshot = target.cloneNode(false) as HTMLCanvasElement
    snapshot.getContext('2d')!.drawImage(target, 0, 0)
    saved.set(j, { key: tag(j), canvas: snapshot })
    release(sample)
    model!.group.visible = true
  }
  function step(now: number) {
    if (!stage || !model || !stage.isConnected) return
    if (last && now - last < 31 && !dirty) return
    const dt = last ? Math.min(0.075, (now - last) / 1000) : 0
    const animate = motionEnabled(g.p.settings.motion)
    const dpr = Math.min(g.p.settings.low ? 1 : 1.7, devicePixelRatio)
    const w = Math.round(stage.clientWidth * dpr),
      h = Math.round(stage.clientHeight * dpr)
    if (!w || !h) return
    if (
      !animate &&
      !dirty &&
      !queue.length &&
      canvas.width === w &&
      canvas.height === h
    )
      return
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    if (last && queue.length && id === -1) thumbnail(queue.shift()!)
    last = now
    dirty = false
    if (animate) {
      age += dt
      pause -= dt
      if (id === -1) {
        angle += dt * (velocity + (pause <= 0 ? 0.35 : 0))
        velocity *= Math.exp(-dt * 5)
      }
      const rpm = age * 5.4
      model.drive(
        dt * 0.24,
        0,
        Math.sin(age * 1.3) * 3,
        g.widthAt(index, age * 5),
      )
      model.parts?.pose(
        rpm,
        Math.sin(age * 1.3) * 3,
        0.6 + 0.28 * Math.sin(age * 3),
        age,
      )
      model.fan.rotation.y = rpm * 1.7
      model.blades.forEach((b, k) => (b.rotation.y = rpm * (k % 2 ? -2 : 2)))
      model.chassis.position.y =
        index >= 10
          ? 0.085 + 0.059 * Math.sin(age * 3)
          : 0.003 * Math.sin(42 * age)
      model.handle.rotation.x = Math.sin(age * 3.9) * 0.016
    }
    draw(model, index, w, h, angle, tilt)
  }
  function hide() {
    stage = undefined
    queue.length = 0
    if (model) release(model)
    model = undefined
    key = ''
    index = -1
    canvas.remove()
    renderer.setSize(1, 1, false)
  }
  return { mount, step, hide }
}
