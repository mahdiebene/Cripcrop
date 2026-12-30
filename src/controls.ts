import type { State } from './game.ts'

// Keep the point of rest under the thumb, even after a long swipe. A narrow
// release band around each axis keeps a nearly straight pass from wobbling.
export class Thumbstick {
  x = 0
  z = 0
  baseX = 0
  baseY = 0
  axis: 'x' | 'z' | null = null
  start(x: number, y: number) {
    this.baseX = x
    this.baseY = y
    this.x = this.z = 0
    this.axis = null
  }
  move(x: number, y: number, sensitivity: number, assist: boolean) {
    let dx = x - this.baseX,
      dy = y - this.baseY
    const d = Math.hypot(dx, dy)
    const radius = 5 + 40 / sensitivity
    if (d > radius) {
      dx *= radius / d
      dy *= radius / d
      this.baseX = x - dx
      this.baseY = y - dy
    }
    const strength = Math.min(1, Math.max(0, d - 5) / (radius - 5))
    const mag = Math.hypot(dx, dy)
    if (!strength) {
      this.x = this.z = 0
      this.axis = null
      return
    }
    if (assist && strength > 0.33) {
      if (Math.abs(dx) / mag < (this.axis === 'z' ? 0.185 : 0.105))
        this.axis = 'z'
      else if (Math.abs(dy) / mag < (this.axis === 'x' ? 0.185 : 0.105))
        this.axis = 'x'
      else this.axis = null
    } else this.axis = null
    if (this.axis === 'x') dy = 0
    if (this.axis === 'z') dx = 0
    const speed = (strength * (0.72 + 0.28 * strength)) / Math.hypot(dx, dy)
    this.x = dx * speed
    this.z = dy * speed
  }
}

export function controls(
  canvas: HTMLCanvasElement,
  stick: HTMLElement,
  p: State,
  paused: () => boolean,
  escape: () => void,
  unlock: () => void,
  fullscreen: () => void,
) {
  const pad = new Thumbstick()
  const keys = new Set<string>()
  let id = -1
  let pending: { id: number; x: number; y: number } | undefined
  const thumb = stick.firstElementChild as HTMLElement
  function driving() {
    document.body.classList.toggle('driving', id !== -1 || keys.size > 0)
  }
  function release() {
    const previous = id
    id = -1
    pad.start(0, 0)
    if (previous !== -1 && canvas.hasPointerCapture(previous))
      canvas.releasePointerCapture(previous)
    stick.classList.remove('held', 'aligned', 'near')
    thumb.style.transform = ''
    driving()
  }
  function reset() {
    pending = undefined
    keys.clear()
    release()
  }
  function paint() {
    stick.style.transform =
      'translate3d(' + pad.baseX + 'px,' + pad.baseY + 'px,0)'
    thumb.style.transform =
      'translate3d(' + pad.x * 30 + 'px,' + pad.z * 30 + 'px,0)'
    stick.classList.toggle('aligned', !!pad.axis)
    stick.classList.toggle(
      'near',
      Math.hypot(pad.baseX - innerWidth / 2, pad.baseY - innerHeight / 2) < 98,
    )
  }
  function begin(pointer: number, x: number, y: number) {
    canvas.setPointerCapture(pointer)
    id = pointer
    pad.start(x, y)
    stick.classList.add('held')
    driving()
    paint()
  }
  // A tap still activates its button. A swipe started on a shortcut or
  // the onboarding hint transfers to the field and keeps its original anchor.
  const hud = document.getElementById('hud')!
  hud.onpointerdown = (e) => {
    if (id !== -1 || pending || paused() || e.button !== 0) return
    pending = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  canvas.onpointerdown = (e) => {
    if (id !== -1 || pending || paused() || e.button !== 0) return
    begin(e.pointerId, e.clientX, e.clientY)
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (pending?.id === e.pointerId) {
        if (Math.hypot(e.clientX - pending.x, e.clientY - pending.y) < 9) return
        if (!e.buttons || paused()) {
          pending = undefined
          return
        }
        begin(e.pointerId, pending.x, pending.y)
        pending = undefined
      }
      if (e.pointerId !== id) return
      pad.move(e.clientX, e.clientY, p.settings.sensitivity, p.settings.assist)
      if (pad.x || pad.z) p.tutorial = false
      paint()
    },
    { passive: true },
  )
  function end(e: PointerEvent) {
    if (pending?.id === e.pointerId) pending = undefined
    if (e.pointerId === id) release()
  }
  window.addEventListener('pointercancel', end)
  window.addEventListener('pointerup', end)
  canvas.onlostpointercapture = end
  canvas.oncontextmenu = (e) => e.preventDefault()
  const movement = [
    'w',
    'a',
    's',
    'd',
    'arrowup',
    'arrowleft',
    'arrowdown',
    'arrowright',
  ]
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return
    const key = e.key.toLowerCase()
    if (key === 'escape') return escape()
    if (key === 'f') return fullscreen()
    if (paused() || !movement.includes(key)) return
    e.preventDefault()
    unlock()
    keys.add(key)
    driving()
    p.tutorial = false
  })
  window.addEventListener('keyup', (e) => {
    if (keys.delete(e.key.toLowerCase())) driving()
  })
  const held = (a: string, b: string) => +(keys.has(a) || keys.has(b))
  return {
    reset,
    get x() {
      return id !== -1
        ? pad.x
        : held('d', 'arrowright') - held('a', 'arrowleft')
    },
    get z() {
      return id !== -1 ? pad.z : held('s', 'arrowdown') - held('w', 'arrowup')
    },
  }
}
