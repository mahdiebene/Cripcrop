# Cripcrop · Garden Club

A mobile-first grass cutting game built in TypeScript, Three.js and Web Audio. Play in a WebGL 2 browser. All game code, fonts, equipment models, vegetation and sound effects run locally.

<img src="docs/garden.png" alt="Opening garden" width="260"> <img src="docs/trail.png" alt="First mowing pass" width="260">

## Play

Drag on the field, or hold WASD or the arrow keys. Short drags give fine control. Let go to cash out the hopper. The money button opens Garden Club. Tap the contract bar for objectives, upgrades for tuning, the map for travel, or pause for modes and settings.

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

Visit **http://localhost:4173/** on the host. On Android, the install and offline features need HTTPS or localhost. A LAN address over plain HTTP is suitable for basic gameplay only. Allow the first page to load online, then use the browser's **Install app** or **Add to Home screen** option. The service worker runs in production builds only. Close all old tabs to let a new cached version activate.

## Deploy

The [production ZIP](release/Cripcrop.zip) contains the ready-to-serve site from this release. Extract the contents at the origin root.

Import this repository in Vercel with **main** as production branch, Vite as the preset and the repository root as the project directory. The included vercel.json sets the build command and output directory. No secrets, database or paid services are needed. For any other static HTTPS host, publish all of **dist/** at the site root with the correct JavaScript and web manifest MIME types. The build creates the icons and service worker after Vite writes hashed files.

## Data and privacy

A versioned localStorage save holds packed grass directions, seeds, stats, settings and inventory. It rotates a local backup. A checksum detects accidental damage. Crew income while away is capped at eight hours. Use **Pause → Settings → Export save** before clearing browser storage or moving to a new hostname. Import replaces the current save after confirmation. The optional player-selected audio file remains in IndexedDB on that device and stays out of save exports.

## Source and testing

- src/data.ts holds progression, upgrade values, vegetation and the regional route.
- src/game.ts and src/field.ts handle deterministic field generation, spatial queries, steering, goals and earnings.
- src/render.ts and src/models.ts own GPU resources, procedural assets, grass shaders and effects.
- src/main.ts, src/ui.ts, src/save.ts, src/sound.ts and src/music.ts handle the browser, input, menus, persistence and audio.
- cache.mjs generates the app icons and offline asset list.

See [testing and limits](docs/TESTING.md), [feature checklist](docs/FEATURES.md) and [attribution](docs/ASSETS.md).
