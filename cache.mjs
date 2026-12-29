import fs from 'node:fs'
import { PNG } from 'pngjs'
const iconsOnly = process.argv.includes('--icons')
for (let width of [192, 512]) {
  const png = new PNG({ width, height: width })
  for (let i = 0; i < width * width; i++) {
    let x = (i % width) / width - 0.5,
      y = Math.floor(i / width) / width - 0.5
    let c =
      y > 0.26 ? 0x1e6746 : Math.floor((x + y) * 6) % 2 ? 0x8bc849 : 0x96d34b
    function rect(a, b, w, h, r, color) {
      if (
        Math.hypot(
          Math.max(0, Math.abs(x - a) - w + r),
          Math.max(0, Math.abs(y - b) - h + r),
        ) <= r
      )
        c = color
    }
    for (let s of [-1, 1]) {
      rect(s * 0.133, 0.14, 0.021, 0.135, 0.01, 0x264437)
      for (let j of [-1, 1])
        rect(s * 0.225, j * 0.135 - 0.05, 0.049, 0.074, 0.02, 0x1c3533)
    }
    rect(0, -0.035, 0.215, 0.202, 0.071, 0x203633)
    rect(0, -0.068, 0.205, 0.18, 0.057, 0xff5931)
    rect(0, -0.201, 0.128, 0.014, 0.01, 0xffeda7)
    rect(0, 0.254, 0.18, 0.035, 0.019, 0x203633)
    for (let [r, v] of [
      [0.123, 0xffb445],
      [0.105, 0x263737],
      [0.056, 0x617279],
      [0.029, 0xffede4],
    ])
      rect(0, -0.039, r, r, r, v)
    png.data.writeUInt32BE(c * 256 + 255, i * 4)
  }
  fs.writeFileSync(
    (iconsOnly ? 'public/' : 'dist/') + width + '.png',
    PNG.sync.write(png),
  )
}
if (iconsOnly) process.exit(0)
const paths = [
  './',
  ...fs
    .readdirSync('dist', { recursive: true })
    .filter(
      (f) =>
        fs.statSync('dist/' + f).isFile() &&
        f !== 'sw.js' &&
        f !== 'cripcrop-garden.jpg' &&
        f !== 'Cripcrop.apk',
    )
    .map((f) => './' + f),
]
fs.writeFileSync(
  'dist/sw.js',
  `
const version='cripcrop-${Date.now()}'
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(${JSON.stringify(paths)})).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cripcrop-')&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin&&!new URL(e.request.url).pathname.endsWith('.apk'))e.respondWith(caches.open(version).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))}
`,
)
// A separate native download, excluded from both the precache and APK assets.
if (fs.existsSync('release/Cripcrop.apk'))
  fs.copyFileSync('release/Cripcrop.apk', 'dist/Cripcrop.apk')
