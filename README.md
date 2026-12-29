# Cripcrop · Garden Club

[Play in the browser](https://cripcrop.vercel.app/) · [Download the signed Android APK](https://cripcrop.vercel.app/Cripcrop.apk) · [Static site ZIP](release/Cripcrop.zip)

A mobile-first grass cutting game built in TypeScript, Three.js and Web Audio. Play in a WebGL 2 browser. All game code, fonts, equipment models, vegetation and sound effects run locally.

<img src="docs/garden.png" alt="Opening garden" width="260"> <img src="docs/trail.png" alt="First mowing pass" width="260">

## On your phone

- **Home screen** — Open the [web game](https://cripcrop.vercel.app/) and tap **Pause → Install game**. Use the install prompt when offered, or Chrome's **⋮ → Add to Home screen → Install** or **Create shortcut**. On iPhone, use Safari's **Share → Add to Home Screen**. Load once online to cache the game.
- **Android APK** — Download from the same menu and open the APK on Android 8 or later with a current WebGL 2 WebView. The app includes the game for offline play from first launch. See [Android builds](android/README.md) for requirements, checksums and signing.
- **Save transfer** — The app and browser keep separate saves. Use **Pause → Settings → Export save** in the old copy and **Import save** in the new one.
- **Fullscreen** — Tap the expand icon beside Pause, use the Pause menu or press **F** in a browser that supports fullscreen. Installed web apps can launch directly in fullscreen. The Android app remembers your choice.

## Play

Drag anywhere on the field, or hold WASD or the arrow keys. Short drags give fine control. The joystick follows long swipes so a small movement back turns the mower around. A green ring marks straight passes. Adjust **Straight-line assist** and sensitivity in Settings. Release to empty the hopper.

Tap the contract bar for a field map showing cut grass, obstacles and your heading. The money button opens Garden Club. Use Upgrade for tuning, the map button for travel or Pause for modes and settings.

The first garden opens immediately. Four jobs unlock Bramble House. Later clients ask for specialty work. Normal jobs finish at 95% with their secondary goal or 99.9% without it. Full coverage adds half the fee. Tap **Next job** after collecting payment to record progress on the regional route.

Complete the 140-job route to open another branch or keep mowing generated jobs. Branch expansion retains equipment, upgrades, money, workers, paint, finds and records. It resets active fields and the regional route.

## Local development

Use Node 22.18+ or Node 24 with npm. From the project root run

```sh
npm ci
npm run dev
```

For an installable build run

```sh
npm run build
npm run preview
```

Visit **http://localhost:4173/** on the host. On Android, the install and offline features need HTTPS or localhost. A LAN address over plain HTTP is suitable for basic gameplay only. The service worker runs in production builds only. If an old version appears, load the game online and reload after the new offline assets have downloaded.

## Deploy

The [production ZIP](release/Cripcrop.zip) contains the ready-to-serve site from this release. Extract the contents at the origin root.

Import this repository in Vercel with **main** as production branch, Vite as the preset and the repository root as the project directory. The included vercel.json sets the build command and output directory. No secrets, database or paid services are needed. For any other static HTTPS host, publish all of **dist/** at the site root with the correct JavaScript and web manifest MIME types. The build creates icons and a service worker after Vite writes hashed files. It copies the signed APK into dist separately so web players only download it on request. The APK does not update automatically when you edit the game.

## Data and privacy

A versioned localStorage save holds packed grass directions, seeds, stats, settings and inventory. It rotates a local backup. A checksum detects accidental damage. Crew income while away is capped at eight hours. Use **Pause → Settings → Export save** before clearing browser storage or moving to a new hostname. Import replaces the current save after confirmation. The optional player-selected audio file remains in IndexedDB on that device and stays out of save exports.

## Source and testing

- src/data.ts holds progression, upgrade values, vegetation and the regional route.
- src/game.ts and src/field.ts handle deterministic field generation, spatial queries, steering, goals and earnings.
- src/render.ts and src/models.ts own GPU resources, procedural assets, grass shaders and effects.
- src/controls.ts handles the thumbstick and keyboard. src/overview.ts draws the field map and src/phone.ts manages fullscreen and installation.
- src/main.ts, src/ui.ts, src/save.ts, src/sound.ts and src/music.ts handle the browser, input, menus, persistence and audio.
- cache.mjs generates the app icons and offline asset list.

See [testing and limits](docs/TESTING.md), [feature checklist](docs/FEATURES.md) and [attribution](docs/ASSETS.md).
