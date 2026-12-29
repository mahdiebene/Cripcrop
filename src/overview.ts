import type { Game } from './game.ts'

// A field snapshot for planning a pass. Render only on opening Contracts,
// with the same seed, coordinates and coverage used by the cutting deck.
export function overview(canvas: HTMLCanvasElement, g: Game) {
  const f = g.field
  const size = (canvas.width = canvas.height = 420)
  const ctx = canvas.getContext('2d')!
  const scale = size / (2 * f.half)
  const x = (n: number) => (n + f.half) * scale
  const circle = (u: number, v: number, r: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(u, v, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#dbedac'
  ctx.fillRect(0, 0, size, size)
  const unit = size / f.n
  ctx.fillStyle = '#519e47'
  for (const c of f.cells)
    if (c && !f.cut[c.i]) {
      ctx.fillRect(
        (c.i % f.n) * unit,
        Math.floor(c.i / f.n) * unit,
        unit + 0.5,
        unit + 0.5,
      )
    }
  for (const o of f.obstacles) {
    const color =
      o.type === 'pool' ? '#40b2c8' : o.type === 'rock' ? '#847d6d' : '#175d43'
    circle(x(o.x), x(o.z), scale * o.r, color)
  }
  const scanner = g.lv(22) || (g.p.mode === 3 && g.p.trial === 3)
  for (const c of f.cells)
    if (c && !f.cut[c.i]) {
      if (g.p.mode === 3 && g.p.trial === 4 && c.t === 5)
        circle(x(c.x), x(c.z), unit, '#ff9c93')
      else if (c.loot >= 0 && scanner) circle(x(c.x), x(c.z), 5, '#ffcc35')
    }
  const { r } = g
  ctx.translate(x(r.x - f.offsetX), x(r.z - f.offsetZ))
  ctx.rotate(-r.a)
  ctx.beginPath()
  ctx.moveTo(0, -17)
  ctx.lineTo(13, 13)
  ctx.lineTo(0, 8)
  ctx.lineTo(-13, 13)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 7
  ctx.strokeStyle = '#fff'
  ctx.stroke()
  ctx.fillStyle = '#ea5026'
  ctx.fill()
}
