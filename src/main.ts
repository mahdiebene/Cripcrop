/// <reference types="vite/client" />
import './style.css'
import './play.css'
import { controls } from './controls.ts'
import { android } from './phone.ts'
import { Game, offline } from './game.ts'
import { load, persist } from './save.ts'
import { view } from './render.ts'
import { ui } from './ui.ts'
import { el } from './hud.ts'
import { Music } from './music.ts'
import { Sound } from './sound.ts'
import { FramePacer } from './motion.ts'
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
const p = load()
offline(p)
const g = new Game(p),
  v = view(g, canvas),
  audio = new Sound(),
  stick = el('stick')
const pacer = new FramePacer()
const music = new Music()
music.enabled = p.settings.music
let last = performance.now(),
  stamp = last,
  frames = 0,
  hudTime = 0,
  cacheTime = last,
  lastDrive = last,
  asleep = false
function unlock() {
  audio.start()
  music.resume()
}
const menu = ui(
  g,
  v.machine,
  () => {
    input.reset()
    g.speed = g.pace = g.turnRate = 0
    lastDrive = last = stamp = performance.now()
    frames = 0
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
g.save()
document.addEventListener('pointerdown', unlock, { passive: true })
const input = controls(
  canvas,
  stick,
  p,
  menu.paused,
  menu.back,
  unlock,
  menu.fullscreen,
)
if (android) window.cripcropBack = menu.back
function sleep() {
  input.reset()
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
let previousWidth = innerWidth
onresize = () => {
  // Dynamic address bars change height mid-gesture. Only cancel on rotation
  // or a true width change.
  if (innerWidth !== previousWidth) {
    input.reset()
    previousWidth = innerWidth
  }
  v.resize()
  if (menu.paused() && !asleep) v.frame(0)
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
let prevField: typeof g.field | undefined
function tick(now: number) {
  requestAnimationFrame(tick)
  if (asleep || menu.paused()) {
    if (!asleep) menu.preview(now)
    last = now
    return
  }
  const dx = input.x,
    dz = input.z
  if (dx || dz || g.speed) lastDrive = now
  // Cut idle rendering after the suspension and clippings settle. New input
  // bypasses the cap immediately, including the first frame after a pause.
  const resting = now - lastDrive > 2600
  if (!pacer.ready(now, p.settings.low || resting)) return
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  if (prevField !== g.field) {
    regrowth.clear()
    prevField = g.field
    // Restored relaxation lawns have no live timers. Schedule their previous
    // cuts in small batches so a saved field doesn't all spring up at once.
    if (g.relax && p.settings.regrow) {
      const f = g.field
      for (const cell of f.cells)
        if (cell && f.cut[cell.i]) {
          regrowth.set(cell.i, p.time + 9 + (9 * cell.i) / f.cut.length)
        }
    }
  }
  if (g.relax && p.settings.regrow) {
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
  g.advance(dt, dx, dz)
  if (!menu.paused()) audio.update(g)
  v.frame(dt)
  if (now - hudTime > 100) {
    menu.hud()
    hudTime = now
  }
  frames++
  if (now - stamp > 1500) {
    const fps = (frames * 1000) / (now - stamp)
    if (!resting && !p.settings.low && !p.settings.quality) v.adapt(fps)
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
if (!android && import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js')
