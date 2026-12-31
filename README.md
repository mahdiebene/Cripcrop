# Cripcrop · Garden Club

[Play in the browser](https://cripcrop.vercel.app/) · [Download the signed Android APK](https://cripcrop.vercel.app/Cripcrop.apk) · [Static site ZIP](release/Cripcrop.zip)

A mobile-first grass cutting game built in TypeScript, Three.js and Web Audio. Play in a WebGL 2 browser. All game code, fonts, equipment models, vegetation and sound effects run locally.

<img src="docs/garden.png" alt="The new orchard" width="225"> <img src="docs/garage.png" alt="A turntable and the mower collection" width="225"> <img src="docs/trail.png" alt="Sunday Reel throwing clippings through a turn" width="225">

## Version 1.5.0

Open **Pause → Garage** and tap any of the twelve machines. Drag across the preview to turn the mower or drag up and down to look under the hood line. Inspecting a machine is free. Use the separate Buy or Equip button to change your ride.

The mowers now have curved metalwork, treaded tires, inset lights and moving parts you can see from the field. Watch the outer deck pull in beside a rock, the wheels turn along a tree bed and the grass fan out at the blade. Trees drop leaves on impact, ponds splash and a small opening in the crown keeps the mower visible. The closer camera uses the existing zoom setting. Travel speeds and steering rates stay the same.

<details>
<summary>Three mowers taking the same turn</summary>
<p>
<img src="docs/pivot.png" alt="Pivot Z tilting its two steering bars" width="225">
<img src="docs/widewing.png" alt="Widewing turning its roof fan and deck pulleys" width="225">
<img src="docs/flux.png" alt="Nova Flux extending its cutting heads" width="225">
</p>
</details>

## On your phone

- **Home screen** — Open the [web game](https://cripcrop.vercel.app/) and tap **Pause → Install game**. Use the install prompt when offered, or Chrome's **⋮ → Add to Home screen → Install** or **Create shortcut**. On iPhone, use Safari's **Share → Add to Home Screen**. Load once online to cache the game.
- **Android APK** — Download from the same menu and open the APK on Android 8 or later with a current WebGL 2 WebView. The app includes the game for offline play from first launch. See [Android builds](android/README.md) for requirements, checksums and signing.
- **Updating** — Open the game online, let the download finish, then reopen it. On Android, install the latest signed APK over the previous version to keep app data.
- **Save transfer** — The app and browser keep separate saves. Use **Pause → Settings → Export save** in the old copy and **Import save** in the new one.
- **Fullscreen** — While stopped, tap the expand icon beside Pause, use the Pause menu or press **F** in a browser that supports fullscreen. Installed web apps can launch directly in fullscreen. The Android app remembers your choice.

## Play

Drag anywhere to steer, including over a shortcut. The mower cuts automatically. Use short drags for precision and lift your finger to empty the hopper. On a keyboard, hold WASD or the arrow keys.

- **While mowing** — The green joystick ring marks a straight pass. The arc around the coin shows your streak. Fresh clippings fill the collector on push mowers.
- **Field map** — Tap the progress meter for uncut grass, goals, finds and the hopper count. During a trial the meter tracks its objective or limit. Find trials and other ways to play under **Pause → Game modes**.
- **Upgrades** — Stop and tap the gold chevrons. Travel and Garage are in Pause and the field map. Tap the balance for Garden Club, including your crews, workshop and collection.
- **Quiet play** — Choose **Pause → Settings → Hide meters while mowing** for a clear view during a pass. The counters return when you stop. Challenge limits stay visible. Relax mode hides both counters and removes earnings and objectives.

The first garden opens immediately. Four jobs unlock Bramble House. Normal jobs pay automatically at 95% with their secondary goal or 99.9% without it. A check appears on the meter. Keep mowing for a star and a 50% bonus at 100%, or release and tap **Next** to advance. Tap the check to review a completed job.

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
- src/garage.ts runs the interactive turntable and draws collection thumbnails with a shared preview renderer.
- src/shapes.ts supplies the curved panels and foliage. src/grove.ts builds the trees. src/contact.ts and src/driveEffects.ts animate collisions and the moving deck.
- src/render.ts and src/models.ts manage the scene, lighting, mower and garden props. src/mechanisms.ts animates machine parts and src/scenery.ts groups distant props so the GPU can skip them.
- src/turf.ts, src/effects.ts, src/nature.ts and src/wildlife.ts draw the instanced grass, clippings, tracks and ambient details. Camera and suspension smoothing live in src/motion.ts.
- src/hud.ts and src/play.css manage the on-field controls, progress meter and optional focus setting.
- src/controls.ts handles the thumbstick and keyboard. src/overview.ts draws the field map and src/phone.ts manages fullscreen and installation.
- src/main.ts, src/ui.ts, src/save.ts, src/sound.ts and src/music.ts handle the browser, input, menus, persistence and audio.
- cache.mjs generates the icons and asset list. worker.js installs offline builds and handles updates while a game is open.

See [testing and limits](docs/TESTING.md), [feature checklist](docs/FEATURES.md) and [attribution](docs/ASSETS.md).
