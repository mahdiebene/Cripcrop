import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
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
  acceptDownloads: true,
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(-800))
  }
})
const take = (name) =>
  page.screenshot({ path: 'shots/phone-' + name + '.png', timeout: 110000 })
const tap = (id) =>
  page
    .locator(
      ':is(#hud:not([inert]), #overlay:not([hidden])) [data-action="' +
        id +
        '"]:visible',
    )
    .first()
    .tap()
const checkPause = async () => {
  const stats = await page.evaluate(() => {
    const main = document.querySelector('main')
    return [
      main.scrollHeight - main.clientHeight,
      main.scrollWidth - main.clientWidth,
    ]
  })
  assert.deepEqual(stats, [0, 0])
  assert(await page.locator('#hud').isHidden())
}
page.setDefaultTimeout(90000)
try {
  await page.goto(process.env.PREVIEW || 'http://127.0.0.1:4173/')
  await page.waitForFunction(
    () => document.getElementById('region').textContent.length > 0,
  )
  await take('play')
  console.log(
    'fullscreen enabled',
    await page.evaluate(() => document.fullscreenEnabled),
  )
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await tap('fullscreen')
    await page.waitForFunction(() => !!document.fullscreenElement)
    assert.equal(
      await page.locator('#expand').getAttribute('aria-label'),
      'Exit fullscreen',
    )
    await tap('fullscreen')
    await page.waitForFunction(() => !document.fullscreenElement)
    console.log('entered and exited fullscreen')
  }
  const cdp = await ctx.newCDPSession(page)
  const gesture = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x ? [{ x, y }] : [],
    })
  await gesture('touchStart', 120, 544)
  await gesture('touchMove', 126, 371)
  await page.waitForFunction(() => document.querySelector('#stick.aligned'))
  await take('drag')
  await gesture('touchCancel')
  await page.waitForFunction(() => !document.querySelector('#stick.held'))
  console.log('assisted drag and cancellation')
  await tap('contracts')
  await page.waitForSelector('#overview')
  await take('map')
  await tap('home')
  await checkPause()
  await take('pause')
  await tap('play')
  assert.equal(await page.locator('main [data-action^="mode:"]').count(), 5)
  await tap('home')
  await tap('club')
  await tap('book')
  assert.equal(await page.locator('main .row').count(), 9)
  await tap('home')
  await tap('install')
  await take('install')
  const d = page.waitForEvent('download')
  await page.locator('.download').tap()
  const download = await d
  assert.equal(download.suggestedFilename(), 'Cripcrop.apk')
  assert.deepEqual(
    readFileSync(await download.path()),
    readFileSync('release/Cripcrop.apk'),
  )
  console.log('APK download matches signed release')
  // Chromium headless does not display native install UI. Test the deferred event contract.
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true })
    e.prompt = async () => {
      window.requestCount = (window.requestCount || 0) + 1
    }
    e.userChoice = Promise.resolve({ outcome: 'accepted' })
    window.dispatchEvent(e)
  })
  await tap('prompt')
  await page.waitForSelector('main .success')
  assert.equal(await page.evaluate(() => window.requestCount), 1)
  console.log('deferred install prompt stub OK')
  await tap('home')
  await tap('settings')
  await take('settings')
  const zoom = page.locator('input[data-key="zoom"]')
  const track = await zoom.boundingBox()
  const trackY = track.y + track.height * 0.5
  await gesture('touchStart', track.x + track.width * 0.53, trackY)
  await gesture('touchMove', track.x + track.width * 0.76, trackY)
  const change = await zoom.evaluate((slider) => [
    +slider.value,
    slider.closest('.row').querySelector('small').textContent,
  ])
  assert(change[0] > 1.25)
  assert.equal(change[1], Math.round(change[0] * 100) + '%')
  await gesture('touchEnd')
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(JSON.parse(localStorage['cripcrop:v1']).data).settings.zoom,
    ),
    change[0],
  )
  console.log('Zoom preview and storage passed')
  await tap('toggle:assist')
  assert.equal(
    await page
      .getByRole('button', { name: 'Straight-line assist' })
      .getAttribute('aria-pressed'),
    'false',
  )
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(JSON.parse(localStorage['cripcrop:v1']).data).settings
          .assist,
    ),
    false,
  )
  console.log('assist toggle persisted')
  await page.setViewportSize({ width: 800, height: 360 })
  await tap('home')
  await checkPause()
  await take('wide')
  console.log('Pause, modes and club accessible in compact layout')
  assert.deepEqual(errors, [])
} finally {
  await ctx.close()
  await browser.close()
}
