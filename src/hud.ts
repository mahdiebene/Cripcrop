import { motionEnabled } from './motion.ts'
import type { Game } from './game.ts'
import { base, worlds } from './data.ts'

export const el = (id: string) => document.getElementById(id)!
export const icon = (path: string) =>
  '<svg viewBox="0 0 24 24"><path d="' + path + '"/></svg>'
export const icons = {
  leaf: 'M20 3C13 7 5 4 4 13c-.5 5 4 8 9 6 6-2 7-9 7-16ZM3 21l11-11',
  lightning: 'M13 2 4 14h7l-1 8 10-13h-7z',
  check: 'M4 13l5 5 11-12',
  star: 'm12 2 3 6.4 7 1-5 5 1 7-6-3.3L6 21l1-6.6-5-5 7-1Z',
  retry: 'M3 4v6h6M4 9a9 9 0 1 1-.3 6',
  next: 'M4 12h15m-6-6 6 6-6 6',
  clock: 'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18Zm0 4v5l3 2',
  fuel: 'M3 21h11M5 21V4h8v17M6 10h6m1 2c7 0 0 7 6 7 2 0 1-7 1-11l-3-3',
  lines: 'M5 20V4l-3 4m10-4v16l3-4m4 4V4l-3 4',
  chest: 'M3 19V8q0-4 4-4h10q4 0 4 4v11zM3 11h18m-9 0v3',
  streak: 'M12 2c5 3 2 8 6 6 6 8-1 14-6 14S1 16 6 9q1 3 3 3c-1-5 4-6 3-10Z',
  flower:
    'M10 8a3 3 0 1 1 4 0 3 3 0 1 1 4 5 3 3 0 1 1-5 4 3 3 0 1 1-6-2 3 3 0 1 1 3-7Zm2 3v2',
  expand: 'M3 9V4h6M15 4h6v5M3 15v5h6M15 20h6v-5',
  shrink: 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6',
  phone:
    'M7 3h10q2 0 2 2v14q0 2-2 2H7q-2 0-2-2V5q0-2 2-2M12 6v8m-3-3 3 3 3-3M11 18h2',
  play: 'M6 4v16l13-8z',
  modes: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  gear: 'M4 6h4m4 0h8M4 18h8m4 0h4M8 3v6m8 6v6M4 12h12m4 0h0M16 9v6',
  pause: 'M8 5v14M16 5v14',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  garage: 'M2 21V9l10-7 10 7v12H2M6 21V10h12v11M6 14h12M6 18h12',
  up: 'M4 18l8-7 8 7M4 11l8-7 8 7',
  x: 'M6 6l12 12M18 6L6 18',
}
const compact = Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
export const fmt = (n: number) =>
  n >= 1e12
    ? n.toExponential(2)
    : n >= 10000
      ? compact.format(n)
      : Math.floor(n).toLocaleString('en')

function write(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text
}

// A short counter replaces the percentage when the trial measures something
// other than area. Exact goals and full stats live on the field map.
export function meter(g: Game) {
  const { r, p } = g
  const coverage = g.progress
  let fill = coverage
  let value = Math.floor(coverage * 100) + '%'
  let mark: keyof typeof icons = g.turbo > 0 ? 'lightning' : 'leaf'
  let limit = ''
  if (g.failed) {
    mark = 'x'
    value = p.trial === 0 ? '0:00' : p.trial === 2 ? '0 m' : 'Daisies'
  } else if (r.done) {
    mark = r.perfect ? 'star' : 'check'
  } else if (g.endless) {
    value =
      p.trail < 1000
        ? Math.floor(p.trail) + ' m'
        : (p.trail / 1000).toFixed(1) + ' km'
    fill = (p.trail % 1000) / 1000
    mark = 'map'
  } else if (p.mode === 3) {
    switch (p.trial) {
      case 0: {
        const t = Math.max(0, Math.ceil(150 - r.sec))
        limit = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
        mark = 'clock'
        break
      }
      case 1:
        mark = 'lines'
        value = r.lines + '/5'
        fill = r.lines / 5
        break
      case 2:
        mark = 'fuel'
        limit = Math.max(0, Math.ceil(420 - r.dist)) + ' m'
        break
      case 3:
        mark = 'chest'
        value = r.found + '/4'
        fill = r.found / 4
        break
      case 4:
        mark = 'flower'
        break
      case 6:
        mark = 'streak'
        value = r.combo + '/220'
        fill = r.combo / 220
        break
    }
  } else if (g.job && coverage >= 0.95) {
    const [n, goal] = g.goal
    if (n < goal) limit = n + '/' + goal
  }
  return { mark, value, limit, fill }
}

export function playDisplay(g: Game, ping: (hz: number) => void) {
  const body = document.body,
    money = el('money'),
    goal = el('goal'),
    mark = el('symbol'),
    limit = el('limit'),
    bar = goal.querySelector('i')!,
    up = el('up'),
    action = el('continue'),
    arrow = el('guide')
  const { p } = g,
    s = p.settings
  el('pause').innerHTML = icon(icons.pause)
  up.innerHTML = icon(icons.up)
  let lastCue = -Infinity
  g.cue = (event) => {
    const completed = event === 'perfect' || event === 'complete'
    if (!completed && p.time - lastCue < 0.8) return
    lastCue = p.time
    ping(event === 'perfect' ? 1170 : completed ? 920 : 680)
    if (motionEnabled(s.motion)) {
      const target = completed ? goal : money
      target.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], {
        duration: 280,
      })
    }
  }

  let lastField = g.field,
    target = -1
  function guide() {
    const { r, field: f } = g
    // Only offer a bearing after a pause in cutting. Hold it until the
    // target is cut, so it can't flicker between two edges of a strip.
    const enabled =
      s.hint &&
      !g.failed &&
      !g.relax &&
      !g.endless &&
      g.progress >= 0.85 &&
      f.left &&
      g.since >= 1
    if (!enabled || lastField !== f) {
      arrow.hidden = true
      target = -1
      lastField = f
      if (!enabled) return
    }
    if (target < 0 || f.cut[target]) {
      let nearest = Infinity
      target = -1
      for (const c of f.cells) {
        if (!c || f.cut[c.i]) continue
        const d = (c.x - r.x) ** 2 + (c.z - r.z) ** 2
        if (d < nearest) {
          nearest = d
          target = c.i
        }
      }
    }
    const patch = f.cells[target]
    if (!patch) return
    const dx = patch.x - r.x,
      dz = (patch.z - r.z) * 0.845
    arrow.hidden = Math.hypot(dx, dz) < 2.3
    if (!arrow.hidden)
      arrow.style.setProperty('--angle', Math.atan2(dz, dx) + 'rad')
  }
  return function hud() {
    const r = g.r
    body.classList.toggle('left', s.left)
    body.classList.toggle('focus', s.focus)
    // Keep the clock, fuel and trial constraints visible even in focus mode.
    goal.classList.toggle('essential', p.mode === 3 && !r.done)
    body.classList.toggle('relax', g.relax)
    body.classList.toggle('still', !s.motion)
    body.classList.toggle('contrast', s.contrast)
    const cash = Math.floor(p.cash)
    if (money.dataset.n !== String(cash)) {
      const amount =
        cash >= 1e12 ? cash.toExponential(1).replace('e+', 'e') : fmt(cash)
      write(el('balance'), amount)
      money.dataset.n = String(cash)
      money.setAttribute('aria-label', 'Garden Club · $' + amount)
      money.classList.toggle('large', amount.length >= 5)
    }
    const streak = Math.min(100, Math.floor(r.combo / 10.8))
    if (money.dataset.combo !== String(streak)) {
      money.dataset.combo = String(streak)
      money.style.setProperty('--streak', streak + '%')
    }
    const state = meter(g)
    write(el('region'), worlds[g.field.world][0])
    write(el('label'), g.objective)
    write(el('percent'), state.value)
    write(limit, state.limit)
    if (mark.dataset.icon !== state.mark) {
      mark.innerHTML = icon(icons[state.mark])
      mark.dataset.icon = state.mark
    }
    goal.classList.toggle('paid', r.done)
    goal.classList.toggle('failed', g.failed)
    goal.classList.toggle('limited', !!state.limit)
    goal.classList.toggle(
      'urgent',
      !r.done &&
        p.mode === 3 &&
        ((p.trial === 0 && r.sec >= 130) || (p.trial === 2 && r.dist >= 380)),
    )
    bar.style.transform = 'scaleX(' + state.fill.toFixed(4) + ')'
    el('tutorial').hidden = !p.tutorial || g.relax || g.failed || r.done
    up.hidden = r.done || g.failed || g.relax
    up.classList.toggle(
      'ready',
      base.some((_, i) => i < 10 && g.lv(i) < g.cap(i) && g.price(i) <= p.cash),
    )
    action.hidden = !r.done && !g.failed
    const id = g.failed ? 'retry' : 'next'
    if (!action.hidden && action.dataset.action !== id) {
      action.dataset.action = id
      action.innerHTML = g.failed
        ? icon(icons.retry) + 'Retry'
        : 'Next' + icon(icons.next)
    }
    guide()
  }
}
