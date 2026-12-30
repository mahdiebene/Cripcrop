// Serve only the exact assets checked against the APK by android/build.py.
// This exercises the native-facing JS in Chromium, not Android OS APIs.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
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
  serviceWorkers: 'block',
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
page.setDefaultTimeout(90000)
const origin = 'https://appassets.androidplatform.net'
const tap = (id) =>
  page
    .locator(
      ':is(#hud:not([inert]),#overlay:not([hidden])) [data-action="' +
        id +
        '"]:visible',
    )
    .first()
    .tap()
try {
  await page.addInitScript(() => {
    let immersive = true
    window.CripcropApp = {
      immersive: (value) => (immersive = value),
      isImmersive: () => immersive,
      exportSave: (data) => (window.savedFile = data),
    }
  })
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url())
    const name = u.pathname.slice(1)
    if (
      u.origin !== origin ||
      !/^(?:assets\/|licenses\/)?[A-Za-z0-9_.-]+$/.test(name) ||
      !existsSync('dist/' + name) ||
      name === 'sw.js' ||
      name.endsWith('.apk')
    ) {
      errors.push(u.toString())
      return route.abort()
    }
    return route.fulfill({ path: resolve('dist/', name) })
  })
  await page.goto(origin + '/index.html')
  await page.waitForFunction(
    () => document.querySelector('#region').textContent.length > 0,
  )
  assert.equal(
    await page.locator('#expand').getAttribute('aria-label'),
    'Exit fullscreen',
  )
  await tap('fullscreen')
  assert.equal(
    await page.evaluate(() => window.CripcropApp.isImmersive()),
    false,
  )
  assert(await page.evaluate(() => window.cripcropBack()))
  assert.equal(await page.locator('[data-action="install"]').count(), 0)
  await tap('settings')
  await tap('export')
  const state = await page.evaluate(() =>
    JSON.parse(JSON.parse(window.savedFile).data),
  )
  assert.equal(state.version, 1)
  assert(state.slots.career.map)
  assert(await page.evaluate(() => window.cripcropBack()))
  assert.equal(await page.evaluate(() => window.cripcropBack()), false)
  assert.deepEqual(errors, [])
  console.log(
    'Packaged origin, fullscreen bridge, back and save export JS checks passed',
  )
} finally {
  await ctx.close()
  await browser.close()
}
