import assert from 'node:assert/strict'
import { Game } from '../src/game.ts'
import { encode } from '../src/save.ts'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
mkdirSync('shots', { recursive: true })

const browser = process.env.CDP
  ? await chromium.connectOverCDP(process.env.CDP, { timeout: 120000 })
  : await chromium.launch({
      executablePath: process.env.CHROME,
      args: ['--enable-unsafe-swiftshader'],
    })
const ctx = await browser.newContext({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 360, height: 800 },
  deviceScaleFactor: 1,
})
const page = await ctx.newPage()
page.setDefaultTimeout(120000)
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    console.log(m.text().slice(-800))
    errors.push(m.text())
  }
})
const take = (name) => page.screenshot({ path: 'shots/flow-' + name + '.png' })
const tap = (action) =>
  page
    .locator(
      ':is(#hud:not([inert]),#overlay:not([hidden])) [data-action="' +
        action +
        '"]:visible',
    )
    .first()
    .tap()
const cdp = await ctx.newCDPSession(page)
const touch = (type, x, y) =>
  cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: x ? [{ x, y }] : [],
  })
const start = async () => {
  const y = page.viewportSize().height * 0.8
  await touch('touchStart', 68, y)
  await touch('touchMove', 69, y - 95)
}
const release = () => touch('touchEnd')
const save = () =>
  page.evaluate(() => JSON.parse(JSON.parse(localStorage['cripcrop:v1']).data))
const loadScene = async (g) => {
  g.sync()
  await page.evaluate(
    (data) => sessionStorage.setItem('scene', data),
    encode(g.p),
  )
  await page.reload()
  await page.waitForFunction(
    () => document.querySelector('#region').textContent,
  )
}
const early = new Game()
const cut = early.field
// Leave a strip in front of the deck and one small patch off the route.
const remaining = cut.cells
  .filter((c) => c && !cut.cut[c.i])
  .sort((a, b) => {
    const score = (c) => Math.abs(c.x) * 6 + Math.abs(c.z - 4)
    return score(a) - score(b)
  })
for (const c of remaining.slice(Math.ceil(cut.total * 0.052))) cut.cut[c.i] = 1
cut.left = Math.ceil(cut.total * 0.052)
assert(early.progress < 0.95)
early.p.tutorial = false
early.p.cash = 102
early.r.combo = 255
early.r.peak = 255
early.r.lines = 5
early.r.sec = 108
const finish = new Game()
finish.field.cut.fill(1)
for (const c of finish.field.cells)
  if (c && c.z > 5 && c.z < 6.2 && Math.abs(c.x) < 0.47)
    finish.field.cut[c.i] = 0
finish.r.done = true
finish.p.tutorial = false
finish.p.complete = 1
finish.p.cash = 200
const timed = new Game()
timed.leave(3, 0, 0, true)
timed.r.sec = 149.4
timed.p.tutorial = false
timed.p.settings.left = true
timed.p.settings.focus = true
timed.p.cash = 9.87e99
try {
  await page.addInitScript(() => {
    const fixture = sessionStorage.getItem('scene')
    if (fixture) {
      localStorage.setItem('cripcrop:v1', fixture)
      sessionStorage.removeItem('scene')
    }
  })
  await page.goto(process.env.PREVIEW || 'http://127.0.0.1:4173/')
  await page.waitForFunction(
    () => document.querySelector('#region').textContent,
  )
  await page.locator('#tutorial').tap()
  assert(await page.locator('#tutorial').isHidden())
  const upgrade = await page.locator('#up').boundingBox()
  await touch('touchStart', upgrade.x + 25, upgrade.y + 25)
  await touch('touchMove', upgrade.x + 25, upgrade.y - 74)
  await page.waitForFunction(
    () => document.querySelector('#money').dataset.n * 1 >= 1,
  )
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('#up')).visibility === 'hidden',
  )
  const visible = await page
    .locator('#hud button:visible')
    .evaluateAll((ns) => ns.map((n) => n.id))
  assert.deepEqual(visible, ['money', 'goal', 'pause'])
  assert.equal(await page.locator('#toast').textContent(), '')
  await take('mow')
  await touch('touchMove', upgrade.x - 50, upgrade.y - 74)
  await page.waitForFunction(
    () => !document.querySelector('#stick').classList.contains('aligned'),
  )
  await take('corner')
  await release()
  assert(await page.locator('#overlay').isHidden())
  await page.waitForSelector('#up:visible')
  await tap('up')
  assert.match(await page.locator('main').innerText(), /Sunday Reel/)
  await tap('close')
  await tap('home')
  await tap('settings')
  await tap('toggle:focus')
  assert.equal((await save()).settings.focus, true)
  await tap('close')
  await start()
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('#goal')).visibility === 'hidden',
  )
  assert.deepEqual(
    await page
      .locator('#hud button:visible')
      .evaluateAll((ns) => ns.map((n) => n.id)),
    ['pause'],
  )
  await take('focus')
  await release()
  await page.waitForSelector('#goal:visible')
  console.log('Mowing, turning, focus setting and idle-only shortcuts passed')
  await loadScene(early)
  await start()
  await page.waitForFunction(() => document.querySelector('#goal.paid'))
  assert(await page.locator('#overlay').isHidden())
  assert(await page.locator('#stick.held').count())
  assert.equal(await page.locator('#toast').textContent(), '')
  assert.equal((await save()).complete, 1)
  await take('paid')
  await release()
  await page.waitForSelector('#continue:visible')
  await tap('contracts')
  await page.waitForSelector('main [data-action="next"]')
  await take('summary')
  await tap('close')
  await tap('next')
  const next = await save()
  assert.equal(next.jobs, 1)
  assert.equal(next.slots.career.done, false)
  console.log(
    'Crossing 95% with finger down, payment, optional summary and next job passed',
  )
  await loadScene(finish)
  await start()
  await page.waitForFunction(
    () => document.querySelector('#symbol').dataset.icon === 'star',
  )
  await release()
  const perfect = await save()
  assert(perfect.slots.career.perfect)
  assert.equal(perfect.complete, 1)
  assert(perfect.cash >= 240)
  await take('perfect')
  console.log('Perfect cut from a paid partial save passed')
  await page.setViewportSize({ width: 320, height: 640 })
  await loadScene(timed)
  await page.waitForSelector('#goal.limited')
  await take('timer')
  await start()
  await page.waitForSelector('#goal.failed:visible')
  await release()
  await page.waitForSelector('#continue:visible')
  await take('retry')
  assert.equal((await save()).mode, 3)
  await tap('retry')
  await page.waitForSelector('#goal.limited')
  assert.equal((await save()).slots['3-0-0'].sec, 0)
  await tap('home')
  await tap('play')
  await tap('mode:2')
  await tap('playRelax')
  await start()
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('#expand')).visibility ===
      'hidden',
  )
  assert.deepEqual(
    await page
      .locator('#hud button:visible')
      .evaluateAll((ns) => ns.map((n) => n.id)),
    ['pause'],
  )
  await take('relax')
  await page.setViewportSize({ width: 640, height: 320 })
  await page.waitForFunction(() => !document.querySelector('#stick.held'))
  assert.equal(await page.locator('#toast').textContent(), '')
  console.log('Time trial, retry, Relax and rotation during a drag passed')
  assert.deepEqual(errors, [])
} finally {
  await ctx.close()
  await browser.close()
}
