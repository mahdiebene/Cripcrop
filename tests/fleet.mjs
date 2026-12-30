// Hold the animation clock between rendered frames to compare the exact same
// idle pose and first turn on each machine, even with software WebGL.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game, defaults } from '../src/game.ts'
import { encode } from '../src/save.ts'
import { machines } from '../src/data.ts'
mkdirSync('shots', { recursive: true })
const browser = process.env.CDP
  ? await chromium.connectOverCDP(process.env.CDP, { timeout: 120000 })
  : await chromium.launch({
      executablePath: process.env.CHROME,
      args: ['--enable-unsafe-swiftshader'],
    })
const ctx = await browser.newContext({
  viewport: { width: 412, height: 750 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1,
  serviceWorkers: 'block',
})
const p = defaults()
p.owned = machines.map((_, i) => i)
p.tutorial = false
Object.assign(p.settings, {
  zoom: 1.55,
  sound: false,
  ambient: false,
  haptic: false,
  quality: 3,
})
const g = new Game(p)
g.sync()
const errors = []
try {
  const page = await ctx.newPage()
  page.setDefaultTimeout(120000)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript((data) => {
    localStorage.setItem('cripcrop:v1', data)
    let time = 0
    const raf = requestAnimationFrame.bind(window)
    let pending = []
    window.requestAnimationFrame = (callback) => pending.push(callback)
    Object.defineProperty(performance, 'now', { value: () => time })
    window.frame = async (duration) => {
      const queue = pending
      pending = []
      if (!queue.length) throw Error('Animation loop stopped')
      time += duration
      await new Promise((resolve) =>
        raf(() => {
          for (const callback of queue) callback(time)
          raf(() => resolve())
        }),
      )
    }
  }, encode(p))
  await page.goto(process.env.PREVIEW || 'http://127.0.0.1:4173/')
  const frame = (ms) => page.evaluate((ms) => window.frame(ms), ms)
  const capture = (name, whole = false) =>
    page.screenshot({
      path: 'shots/fleet-' + name + '.png',
      ...(whole ? {} : { clip: { x: 48, y: 216, width: 316, height: 316 } }),
    })
  const press = (...actions) =>
    page.evaluate((actions) => {
      for (const id of actions) {
        const btn = document.querySelector(
          ':is(#hud:not([inert]),#overlay:not([hidden])) [data-action="' +
            id +
            '"]',
        )
        if (!btn || btn.disabled) throw Error('Button unavailable ' + id)
        btn.click()
      }
    }, actions)
  const read = () =>
    page.evaluate(() =>
      JSON.parse(JSON.parse(localStorage.getItem('cripcrop:v1')).data),
    )
  const indices = process.env.FLEET
    ? process.env.FLEET.split(',').map(Number)
    : p.owned
  for (const i of indices) {
    if (i !== 0) {
      await press(
        'home',
        'garage',
        'equip:' + i,
        'home',
        'worlds',
        'replay',
        'retry',
      )
    }
    const before = await read()
    assert.equal(before.machine, i)
    assert.equal(before.slots.career.dist, 0)
    await frame(64)
    await capture(i + '-idle', i === 0)
    await page.keyboard.down('ArrowUp')
    await page.keyboard.down('ArrowRight')
    for (let k = 0; k < 5; k++) await frame(90)
    await capture(i + '-cut', i === 0)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.up('ArrowUp')
    await press('home')
    const after = await read()
    const travel = after.slots.career.dist
    assert(travel > 0.5 && after.cut > before.cut, 'no fresh cut')
    await press('close')
    console.log(
      machines[i][0],
      travel.toFixed(2) + ' m',
      after.cut - before.cut,
      'clumps',
    )
    assert.deepEqual(errors, [])
  }
} finally {
  await ctx.close()
  await browser.close()
}
