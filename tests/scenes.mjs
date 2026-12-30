import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game, defaults } from '../src/game.ts'
import { encode } from '../src/save.ts'
import { rng, worlds } from '../src/data.ts'

mkdirSync('shots', { recursive: true })
Math.random = rng(42424)
const browser = process.env.CDP
  ? await chromium.connectOverCDP(process.env.CDP, { timeout: 120000 })
  : await chromium.launch({
      executablePath: process.env.CHROME,
      args: ['--enable-unsafe-swiftshader'],
    })
let ctx
const errors = []
try {
  for (const [name, world, machine, quality, width, height, seed, trial] of [
    ['pools', 6, 5, 3, 393, 873, 96, -1],
    ['snow', 9, 7, 1, 800, 360, 96, -1],
    ['flowers', 0, 3, 2, 360, 800, 96, 4],
    ['crystal', 13, 11, 4, 412, 915, 48, -1],
  ]) {
    const p = defaults()
    Object.assign(p, {
      jobs: 139,
      world,
      mode: trial < 0 ? 0 : 3,
      trial: Math.max(0, trial),
      tutorial: false,
      cash: 1234567,
      machine,
      owned: [0, machine],
    })
    Object.assign(p.settings, {
      quality,
      zoom: 1.24,
      sound: false,
      ambient: false,
      contrast: world === 13,
      low: world === 9,
      left: world === 9,
    })
    if (world === 6 || world === 13) p.levels[24] = 1
    const g = new Game(p)
    g.r.seed = seed
    g.enter()
    if (trial === 4) {
      g.r.x = -5.2
      g.r.z = -0.15
    } else if (world === 6) {
      const pool = g.field.obstacles.find((o) => o.type === 'pool' && o.z > 1)
      g.r.x = pool.x + 2.45
      g.r.z = pool.z + 4.3
    } else if (world === 13) g.r.z -= 8
    // Make a real strip and restore its packed state in the production app.
    if (trial < 0) for (let i = 0; i < 48; i++) g.advance(1 / 60, 0, -1)
    g.sync()
    // Never let pagehide on the previous garden replace the next fixture.
    ctx = await browser.newContext({
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      viewport: { width, height },
    })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.setDefaultTimeout(90000)
    await page.addInitScript(
      (data) => localStorage.setItem('cripcrop:v1', data),
      encode(g.p),
    )
    await page.goto(process.env.PREVIEW || 'http://127.0.0.1:4173/')
    await page.waitForFunction(
      () => !!document.querySelector('#region').textContent,
    )
    assert.equal(await page.locator('#region').textContent(), worlds[world][0])
    const actual = await page.evaluate(() => {
      const save = JSON.parse(JSON.parse(localStorage['cripcrop:v1']).data)
      return [
        save.world,
        save.machine,
        save.settings.quality,
        save.settings.left,
      ]
    })
    assert.deepEqual(actual, [world, machine, quality, world === 9])
    assert.equal(
      await page.locator('#percent').textContent(),
      Math.floor(g.progress * 100) + '%',
    )
    assert.equal(await page.locator('#toast').textContent(), '')
    const rects = await page
      .locator('#top button:visible')
      .evaluateAll((els) =>
        els
          .map((e) => e.getBoundingClientRect().toJSON())
          .sort((a, b) => a.left - b.left),
      )
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i]
      assert(r.width >= 44 && r.height >= 44 && r.x >= 0 && r.right <= width)
      if (i) assert(r.left >= rects[i - 1].right)
    }
    await page.screenshot({ path: 'shots/scene-' + name + '.png' })
    console.log(name, 'quality', quality, 'loaded, HUD bounds OK')
    await ctx.close()
    ctx = undefined
  }
  assert.deepEqual(errors, [])
} finally {
  await ctx?.close()
  await browser.close()
}
