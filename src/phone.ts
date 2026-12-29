// The Android wrapper serves only packaged files at this origin. In the web
// build every operation here uses a browser capability or its menu fallback.
type AndroidHost = {
  immersive(enabled: boolean): void
  isImmersive(): boolean
  exportSave(data: string): void
}
type InstallRequest = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
declare global {
  interface Window {
    CripcropApp?: AndroidHost
    cripcropBack?: () => boolean
  }
}
export const android =
  location.origin === 'https://appassets.androidplatform.net'
    ? window.CripcropApp
    : undefined
const standalone = matchMedia('(display-mode: standalone)')
const launchedFull = matchMedia('(display-mode: fullscreen)')
const safariStandalone = (navigator as Navigator & { standalone?: boolean })
  .standalone
const installedAtLaunch = !!(
  standalone.matches ||
  launchedFull.matches ||
  safariStandalone
)
let accepted = false
let request: InstallRequest | undefined
let update = () => {}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  request = e as InstallRequest
  update()
})
window.addEventListener('appinstalled', () => {
  accepted = true
  request = undefined
  update()
})
export const full = () =>
  android ? android.isImmersive() : !!document.fullscreenElement
export const lockedFull = () =>
  !android &&
  installedAtLaunch &&
  launchedFull.matches &&
  !document.fullscreenElement
export const fullscreenLabel = () => (full() ? 'Exit fullscreen' : 'Fullscreen')
export function bindDisplay(change: () => void) {
  update = change
  document.addEventListener('fullscreenchange', change)
  standalone.addEventListener?.('change', change)
  change()
}
export async function toggleFullscreen(fallback: () => void) {
  try {
    if (android) android.immersive(!full())
    else if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled)
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    else return fallback()
    update()
  } catch {
    fallback()
  }
}
export async function install() {
  const prompt = request
  if (!prompt) return
  request = undefined
  try {
    await prompt.prompt()
    accepted = (await prompt.userChoice).outcome === 'accepted'
  } catch {
    accepted = false
  }
  update()
}
export function installPanel() {
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const steps = apple
    ? 'In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if shown.'
    : 'Open this page in Chrome. Tap the ⋮ menu, then Add to Home screen. Choose Install or Create shortcut.'
  return (
    '<div class="app-card"><img src="./192.png" alt=""><div>Cripcrop<small>Garden Club · Offline play</small></div></div>' +
    (installedAtLaunch || accepted
      ? '<p class="success">Added to your device</p>'
      : (request
          ? '<button class="go" data-action="prompt">Install on this device</button>'
          : '') +
        '<h3>Home screen</h3><p>' +
        steps +
        '</p>' +
        (!isSecureContext
          ? '<p>For offline installation, open the HTTPS version of this site.</p>'
          : '')) +
    '<h3>Android app</h3><p>Play offline from the first launch. The app and browser have separate saves. Export here and import from Settings in the app to carry on.</p>' +
    '<a class="download" download="Cripcrop.apk" href="' +
    (import.meta.env.DEV ? './release/' : './') +
    'Cripcrop.apk">Download Android APK</a>' +
    '<button data-action="export">Export my save</button>'
  )
}
