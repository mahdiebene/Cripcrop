import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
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
  viewport: { width: 393, height: 873 },
  deviceScaleFactor: 1,
})
const page = await ctx.newPage()
const failures = []
page.on('pageerror', (e) => {
  console.error(e)
  failures.push(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(-260))
})
page.setDefaultTimeout(95000)
try {
  await page.goto(process.env.PREVIEW || 'http://127.0.0.1:4173/')
  await page.waitForFunction(
    () => document.getElementById('label').textContent.length > 0,
  )
  await page.evaluate(
    async () => await navigator.serviceWorker.ready.then(() => true),
  )
  const cdp = await ctx.newCDPSession(page)
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x ? [{ x, y }] : [],
    })
  const save = () =>
    page.evaluate(() =>
      JSON.parse(JSON.parse(localStorage['cripcrop:v1']).data),
    )
  const click = (a) =>
    page.evaluate((id) => {
      let el = document.querySelector(
        ':is(#hud:not([inert]),#overlay:not([hidden])) [data-action="' +
          id +
          '"]',
      )
      if (!el || !el.getClientRects().length) throw Error(id)
      el.click()
    }, a)
  const shot = (name) =>
    page.screenshot({ path: 'shots/' + name + '.png', timeout: 110000 })
  await shot('start')
  await touch('touchStart', 130, 600)
  await touch('touchMove', 130, 495)
  await page.waitForFunction(
    () => document.getElementById('money').dataset.n * 1 >= 2,
  )
  await touch('touchEnd')
  await shot('cut')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const before = await save()
  console.log(
    'cut',
    before.cut,
    'cash',
    before.cash,
    'position',
    before.slots.career.z,
  )
  assert(before.cut > 0 && before.slots.career.z < 7)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await click('close')
  await page.reload()
  assert.equal((await save()).cut, before.cut)
  assert.equal((await save()).slots.career.map, before.slots.career.map)
  console.log('refresh OK')
  await ctx.setOffline(true)
  await page.reload()
  await page.waitForFunction(
    () => document.getElementById('label').textContent.length > 0,
  )
  assert.equal((await save()).cut, before.cut)
  console.log('offline OK')
  await ctx.setOffline(false)
  await click('home')
  for (const [parent, screens] of [
    ['', ['guide', 'garage', 'up', 'contracts', 'settings', 'worlds']],
    ['club', ['shop', 'stats', 'business', 'book', 'prestige', 'awards']],
    ['play', ['mode:2', 'mode:3']],
  ]) {
    for (const screen of screens) {
      if (parent) await click(parent)
      await click(screen)
      assert(
        await page.evaluate(
          () => document.querySelector('main').innerText.length > 10,
        ),
      )
      await click('home')
    }
  }
  console.log('menus OK')
  await click('close')
  for (const [width, height] of [
    [360, 800],
    [393, 873],
    [412, 915],
    [800, 360],
    [915, 412],
    [1280, 720],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction((w) => innerWidth === w, width)
    const ok = await page.evaluate(() =>
      [...document.querySelectorAll('#hud button:not([hidden])')].every(
        (el) => {
          const r = el.getBoundingClientRect()
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.left >= 0 &&
            r.right <= innerWidth
          )
        },
      ),
    )
    assert(ok)
    await shot(width + 'x' + height)
    console.log(width, height, 'OK')
  }
  assert.deepEqual(failures, [])
} finally {
  await ctx.close()
  await browser.close()
}
