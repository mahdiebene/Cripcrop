/// <reference types="vite/client" />
import './style.css'
import { Game, offline } from './game.ts'
import { load, persist } from './save.ts'
import { view } from './render.ts'
import { ui, el } from './ui.ts'
import { Music } from './music.ts'
import { Sound } from './sound.ts'
const canvas = document.querySelector('canvas')!
if (
  !canvas.getContext('webgl2', {
    antialias: true,
    powerPreference: 'high-performance',
  })
) {
  document.body.textContent =
    'Cripcrop needs WebGL 2. Check hardware acceleration or try a newer browser.'
  throw Error('WebGL 2 unavailable')
}
const p = load(),
  away = offline(p),
  g = new Game(p),
  v = view(g, canvas),
  audio = new Sound(),
  stick = el('stick')
const music = new Music()
music.enabled = p.settings.music
const keys = new Set<string>()
let x = 0,
  z = 0,
  id = -1,
  bx = 0,
  bz = 0,
  last = 0,
  stamp = 0,
  frames = 0,
  hudTime = 0,
  cacheTime = 0,
  asleep = false
function reset() {
  keys.clear()
  x = z = 0
  id = -1
  stick.style.display = 'none'
}
const menu = ui(
  g,
  v.machine,
  () => {
    reset()
    g.speed = 0
    audio.silence()
  },
  (n) => {
    if (p.settings.sound) audio.tone(n)
  },
  music,
)
g.save = () => {
  if (!asleep && !persist(g)) menu.toast('Storage full · export your save')
}
if (away > 1) menu.toast('Crew earned $' + Math.floor(away))
g.save()
document.addEventListener(
  'pointerdown',
  () => {
    audio.start()
    music.resume()
  },
  { passive: true },
)
canvas.onpointerdown = (e) => {
  if (id !== -1 || menu.paused()) return
  canvas.setPointerCapture((id = e.pointerId))
  bx = e.clientX
  bz = e.clientY
  stick.style.cssText = 'display:block;left:' + bx + 'px;top:' + bz + 'px'
  stick.firstElementChild!.setAttribute('style', '')
}
canvas.onpointermove = (e) => {
  if (e.pointerId !== id) return
  let a = e.clientX - bx,
    b = e.clientY - bz,
    d = Math.hypot(a, b),
    scale = Math.min(1, 39 / (d || 1))
  const push =
    Math.min(1, (Math.max(0, d - 6) * p.settings.sensitivity) / 43) / (d || 1)
  if (d > 8) p.tutorial = false
  const nx = a * push,
    nz = b * push
  if (!push || Math.hypot(nx - x, nz - z) > 0.024) {
    x = nx
    z = nz
  }
  stick.firstElementChild!.setAttribute(
    'style',
    'transform:translate(' + a * scale + 'px,' + b * scale + 'px)',
  )
}
canvas.onlostpointercapture =
  canvas.onpointercancel =
  canvas.onpointerup =
    (e) => {
      if (id === e.pointerId) reset()
    }
canvas.oncontextmenu = (e) => e.preventDefault()
onkeydown = (e) => {
  if (e.repeat) return
  if (e.key === 'Escape') menu.open(menu.paused() ? '' : 'home')
  if (menu.paused()) return
  audio.start()
  keys.add(e.key.toLowerCase())
  p.tutorial = false
}
onkeyup = (e) => keys.delete(e.key.toLowerCase())
const held = (a, b) => +(keys.has(a) || keys.has(b))
function sleep() {
  reset()
  if (!asleep) {
    g.save()
    asleep = true
  }
  audio.ctx?.suspend()
  music.player.pause()
  if (!menu.paused()) menu.open('home')
}
function wake() {
  if (asleep && !document.hidden) {
    offline(p)
    asleep = false
    last = performance.now()
    g.save()
  }
}
onpagehide = onblur = sleep
onpageshow = onfocus = wake
document.onvisibilitychange = () => (document.hidden ? sleep() : wake())
onresize = () => {
  reset()
  v.resize()
  v.frame(0.016)
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  sleep()
})
canvas.addEventListener('webglcontextrestored', () => location.reload())
const regrowth = new Map<number, number>()
const syncBlade = g.changed
g.changed = (field, i) => {
  syncBlade(field, i)
  if (g.relax && p.settings.regrow && field.cut[i]) regrowth.set(i, p.time + 18)
}
let prevField = g.field
function tick(now: number) {
  requestAnimationFrame(tick)
  if (asleep || menu.paused()) {
    last = now
    return
  }
  if (p.settings.low && now - last < 32) return
  const dt = Math.min(0.075, (now - last) / 1000)
  last = now
  let a = x + held('d', 'arrowright') - held('a', 'arrowleft'),
    b = z + held('s', 'arrowdown') - held('w', 'arrowup')
  if (g.relax && p.settings.regrow) {
    if (prevField !== g.field) {
      regrowth.clear()
      prevField = g.field
    }
    const f = g.field
    for (const [i, when] of regrowth) {
      if (when > p.time) break
      const c = f.cells[i]!
      regrowth.delete(i)
      if (Math.hypot(c.x - g.r.x, c.z - g.r.z) > g.width * 0.6) {
        f.cut[i] = 0
        f.left++
        g.changed(f, i)
      } else regrowth.set(i, p.time + 2)
    }
  }
  g.update(dt, a, b)
  if (!menu.paused()) audio.update(g)
  v.frame(dt)
  if (now - hudTime > 100) {
    menu.hud()
    hudTime = now
  }
  frames++
  if (now - stamp > 1500) {
    const fps = (frames * 1000) / (now - stamp)
    v.adapt(fps)
    el('fps').innerText = p.settings.fps ? Math.round(fps) + ' fps' : ''
    stamp = now
    frames = 0
  }
  if (now - cacheTime > 12000) {
    g.save()
    cacheTime = now
  }
}
menu.hud()
requestAnimationFrame(tick)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js')
