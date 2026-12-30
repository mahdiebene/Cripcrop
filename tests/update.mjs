// Serve two production archives on a single loopback origin, as a real
// deployment would. The service worker, storage and game run unmodified.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { chromium } from 'playwright-core'

function site(path) {
  const files = new Map()
  for (const file of readdirSync(path, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!file.isFile()) continue
    const name = join(file.parentPath, file.name)
    const url = '/' + relative(path, name).replaceAll('\\', '/')
    files.set(url, readFileSync(name))
  }
  assert(files.has('/index.html') && files.has('/sw.js'))
  const bundle = [...files.keys()].find(
    (k) => k.startsWith('/assets/index-') && k.endsWith('.js'),
  )
  assert(bundle)
  files.set('/', files.get('/index.html'))
  return { files, bundle }
}
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
}
assert(
  process.env.PREVIOUS_SITE,
  'Set PREVIOUS_SITE to the unzipped previous release',
)
const older = site(process.env.PREVIOUS_SITE.replace(/[/\\]+$/, ''))
const newer = site('dist')
assert.notEqual(older.bundle, newer.bundle)
let version = older
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost').pathname
  const data = version.files.get(url)
  res.writeHead(data ? 200 : 404, {
    'Content-Type':
      types[extname(url === '/' ? '/index.html' : url)] ||
      'application/octet-stream',
    'Cache-Control': 'no-cache',
  })
  res.end(data)
})
const browser = process.env.CDP
  ? await chromium.connectOverCDP(process.env.CDP, { timeout: 120000 })
  : await chromium.launch({
      executablePath: process.env.CHROME,
      args: ['--enable-unsafe-swiftshader'],
    })
const ctx = await browser.newContext({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 360, height: 800 },
})
const page = await ctx.newPage()
page.setDefaultTimeout(120000)
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
const save = () =>
  page.evaluate(() => JSON.parse(JSON.parse(localStorage['cripcrop:v1']).data))
const ready = async (site) => {
  await page.waitForFunction(
    () =>
      navigator.serviceWorker.controller &&
      document.getElementById('label').textContent.length,
  )
  assert.equal(
    await page.evaluate(
      () => new URL(document.querySelector('script[type=module]').src).pathname,
    ),
    site.bundle,
  )
}
const mow = async (key) => {
  const amount = await page.evaluate(
    () => Number(document.querySelector('#money').dataset.n) || 0,
  )
  await page.keyboard.down(key)
  await page.waitForFunction(
    (before) => Number(document.querySelector('#money').dataset.n) > before,
    amount,
  )
  await page.keyboard.up(key)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  return save()
}
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  await page.goto('http://127.0.0.1:' + server.address().port + '/')
  await ready(older)
  const before = await mow('ArrowUp')
  assert(before.cut > 0 && before.slots.career.dist > 0)
  // Drop the bundle during installation. The active worker and its save
  // must survive, and a later, complete deployment must still install.
  version = { files: new Map(newer.files) }
  version.files.delete(newer.bundle)
  version.files.set(
    '/sw.js',
    Buffer.concat([
      newer.files.get('/sw.js'),
      Buffer.from('\n// Interrupted deployment\n'),
    ]),
  )
  const activeCaches = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready
    const current = reg.active
    const original = await caches.keys()
    reg.addEventListener(
      'updatefound',
      () => {
        const candidate = reg.installing
        candidate.onstatechange = () => {
          window.failedInstallState = candidate.state
          window.keptWorker = reg.active === current
        }
      },
      { once: true },
    )
    await reg.update()
    return original
  })
  await page.waitForFunction(() =>
    ['redundant', 'activated'].includes(window.failedInstallState),
  )
  assert.deepEqual(
    await page.evaluate(async () => [
      window.failedInstallState,
      window.keptWorker,
      await caches.keys(),
    ]),
    ['redundant', true, activeCaches],
  )
  assert.equal((await save()).slots.career.map, before.slots.career.map)
  console.log(
    'Interrupted installation kept the active game and discarded the incomplete cache',
  )
  // Simulate an orphaned cache from a closed tab, alongside an unrelated app.
  await page.evaluate(async () => {
    await caches.open('cripcrop-0')
    await caches.open('unrelated-cache')
  })
  version = newer
  await page.evaluate(async () => {
    const worker = navigator.serviceWorker
    worker.addEventListener(
      'controllerchange',
      () => (window.newVersion = true),
      { once: true },
    )
    const reg = await worker.ready
    await reg.update()
  })
  // skipWaiting may change the controller while the activate event's
  // cache cleanup is still running.
  await page.waitForFunction(
    () =>
      window.newVersion &&
      navigator.serviceWorker.controller?.state === 'activated',
  )
  const cached = await page.evaluate(async () => {
    const all = await caches.keys()
    const keys = all.filter((k) => k.startsWith('cripcrop-'))
    const cache = await caches.open(keys[keys.length - 1])
    return {
      unrelated: all.includes('unrelated-cache'),
      abandoned: keys.includes('cripcrop-0'),
      versions: keys.length,
      files: (await cache.keys()).map((r) => new URL(r.url).pathname),
    }
  })
  assert(cached.unrelated && !cached.abandoned, JSON.stringify(cached))
  assert.equal(cached.versions, 2)
  assert(cached.files.includes(newer.bundle))
  assert(!cached.files.includes(older.bundle))
  assert(!cached.files.includes('/Cripcrop.apk'))
  await ctx.setOffline(true)
  server.close()
  server.closeAllConnections()
  // The old HTML may still be loading its script after the new worker
  // has taken over. The outgoing bundle must still load as JavaScript.
  const oldModule = await page.evaluate(async (path) => {
    const response = await fetch(path, { cache: 'no-store' })
    return [
      response.headers.get('Content-Type'),
      (await response.arrayBuffer()).byteLength,
    ]
  }, older.bundle)
  assert.match(oldModule[0], /javascript/)
  assert.equal(oldModule[1], older.files.get(older.bundle).length)
  await page.reload()
  await ready(newer)
  const restored = await save()
  assert.equal(restored.cut, before.cut)
  assert.equal(restored.cash, before.cash)
  for (const k of ['map', 'x', 'z', 'a', 'dist'])
    assert.equal(restored.slots.career[k], before.slots.career[k], k)
  const after = await mow('ArrowRight')
  assert(after.cut > restored.cut)
  assert.deepEqual(errors, [])
  console.log(
    'Offline update',
    older.bundle,
    'to',
    newer.bundle,
    'retained',
    before.cut,
    'cut clumps. Continued to',
    after.cut,
  )
} finally {
  if (server.listening) server.close()
  await ctx.close()
  await browser.close()
}
