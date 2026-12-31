# Cripcrop verification

## Reproduce

Use Node 24 and run `npm ci`, `npm run build` and `npm test`. To exercise the production page, leave `npm run preview` running in one terminal and use `npm run browser` in another with either the CHROME environment variable pointing at a Chromium executable or CDP pointing at an already running Chromium debugging endpoint. PREVIEW overrides the default http://127.0.0.1:4173/ URL. Run `npm run phone` with the same setup to exercise touch controls, installation and the JavaScript used in the Android app. Run `npm run playtest` against the same preview for held-input handoffs, end-of-job behavior, challenge retry, focus mode, rotation during a swipe and a selection of different gardens. Run `npm run fleet` to capture idle and turning views of all twelve mowers. Set `FLEET=0,7,11` for a subset. The browser tests create isolated contexts and write captures under shots/. For the APK checks, see [the Android build instructions](../android/README.md).

The service worker test needs an older release with a different JavaScript bundle. After building the new game, run these commands from the project root with the same Chromium setup.

```sh
work=$(mktemp -d)
git show v1.3.0:release/Cripcrop.zip > "$work/site.zip"
python3 -m zipfile -e "$work/site.zip" "$work/site"
PREVIOUS_SITE="$work/site" npm run test:update
```

## Version 1.5.0

Run `npm run showroom` and `npm run contact` with the same Chromium settings as the other browser checks. The first opens a fresh garage, checks the grid and drag interaction, previews six unowned machines, verifies the equipped mower stays unchanged and captures the landscape view. The second drives into the starting apple tree with a held direction.

- Chromium 159 with software WebGL rendered the garage in portrait and landscape. The turntable, twelve thumbnails and inspection without purchase passed. The fleet test switched equipment through the garage and cut grass on the Sunday Reel, Pivot Z, Widewing, Orbit AI and Nova Flux. Holding forward into the apple tree cut fresh grass and slid the mower around the trunk.
- The Node tests exercised all twelve machines at two deck widths, 140 campaign transitions, 120 challenge maps and all eight challenges. The first upgrade was affordable at 41 seconds on the simulated route.
- Android build 7 passed v2 and v3 signature checks. The APK's twelve game assets matched the static build. The install and frame rate on a physical Android device remain unverified.

## Version 1.4.0

Chromium 159 ran the production build with software WebGL on the Termux host. The screen checks passed at 360 × 800, 393 × 873, 412 × 915, 800 × 360, 915 × 412, 1280 × 720 and 1920 × 1080. Touch cutting, menu navigation, refresh and offline reload passed.

An update during a navigation originally left the old page without its script. The worker now keeps the current release and one complete predecessor. In the regression test, a failed install left version 1.3.0 active. A complete retry removed an abandoned cache, preserved an unrelated cache and served both script versions with the network disabled. The new game reopened the exact cut map, position, heading, distance and cash. The test continued from 52 to 92 cut clumps while still offline.

The browser fleet test starts with all mowers owned and uses the garage to switch between them. It captures a stationary frame and a 450 ms diagonal start at 412 × 750. All 12 advanced and cut fresh grass. Frame stepping in that test controls simulated time and does not measure device FPS.

The mechanical tests cover all 12 mowers with stock and fully extended decks. They check wheel travel and steering through a turn, the reel's rotation, moving parts through a full revolution, and tire positions while the Nova Flux heads extend and retract. Each powered machine runs through 600 frames at each width without replacing its instance buffers. The wildlife tests cover takeoff, landing, alignment with posts on six even and odd widths, restarting a garden and the 72-instance pond limit.

A second production build matched the packaged game and the web assets byte for byte, apart from the generated worker timestamp. The campaign simulation reached job 140 and completed all eight trial checks. Six ten-minute simulation blocks used 9.08–9.13 MB of Node heap after forced collections in this run. This excludes graphics and browser memory.

Android build 6 passed v2 and v3 signature verification using the existing certificate. The archive check matched all 12 embedded files to the web build and verified the 15-file site ZIP.

## Version 1.3.0

The motion tests simulate the handle, hopper, cutter and displaced grass at 30, 60, 75, 90, 120, 144 and 165 Hz. They check that motion settles, reduced motion bypasses the springs, and the frame scheduler accepts about 300 callbacks from ten simulated seconds under the 30 Hz cap. These are timing tests, independent of GPU speed.

The clipping test runs a sustained burst with the widest machine. It checks space for a find during the burst, bounded GPU updates, clearing the pool after a stop and two wheel trails during a pivot.

The scenery test counts triangles submitted by the landscape objects for a fixed portrait camera at spawn, seed 96. It compares the same geometry with and without the new visibility filter. It excludes the mower, turf and particle layers.

| Garden | Previous triangles | Current triangles | Draws before and after |
| --- | ---: | ---: | ---: |
| Clover Cottage | 74,252 | 35,176 | 13 |
| Koi Courtyard | 161,308 | 36,508 | 11 |
| Snowcap Hamlet | 172,868 | 33,064 | 25 |
| Prism Basin | 240,152 | 30,604 | 9 |
| Evergreen Frontier | 307,872 | 31,220 | 15 |

For each test garden the camera moves between the center, edge and corner, switches aspect ratio, and revisits the start. The test checks that each visible prop retains its transform and color, including at a nonzero world offset. Repeating an identical view triggers no new instance uploads. The counts do not predict FPS on a particular phone.

Android build 5 passed v2 and v3 signature checks. The archive check compared all 12 packaged game files with the production web build and verified the 15-file site ZIP.

## Version 1.2.0

| Check | Result |
| --- | --- |
| Driving | The starter still uses the previous drive and steering values. Straight travel, sharp turns, reversing, braking, controller response and migration of existing settings passed at simulated 30, 60, 90 and 120 Hz. |
| Camera | Recorded a forward pass, a corner, a reversal and a stop. The largest deviation from the 60 Hz camera path was 4.3 cm. Suspension settled without overshooting at 10 through 120 Hz. |
| Grass and effects | Checked the mapping from field cells to grass instances, bounded dirty ranges and detail changes for fields up to 110 m. Tested clipping and track limits, world-relative weather, no-motion mode and drone cuts across an Endless sector boundary. |
| Touch controls | Dragging from the upgrade button transfers control to the mower. The compact HUD leaves the balance, progress meter and Pause visible. Focus and Relax retain only Pause during normal passes. Trial limits remain visible. |
| Payouts | Checked crossing 95% with a finger down, a single payout, the optional summary, the next job, the 100% bonus from a partial save and the remaining hopper balance. Checked a timed failure, retry and rotation during a drag. |
| Progression | Exercised 140 career transitions, 120 generated challenge maps and eight trial completion paths. Checked purchases to upgrade caps, large balances, offline income, interrupted saves and backup recovery. |
| Simulation memory | Six ten-minute blocks at a simulated 60 Hz used 9.08–9.13 MB of Node heap after forced collection. This excludes rendering, the browser and GPU memory. |

## Version 1.1.1 steering

At 60 Hz the starter mower now reaches 85° of a 90° turn in 0.37 seconds, up from 0.20 seconds. Its peak turn rate is 378° per second. Simulated straight travel over two seconds matched the previous release at 30, 60, 90 and 120 Hz. The reversal test checks the same return distance after 1.2 seconds to allow for the longer turn. These are simulation measurements.

## Version 1.1.0 results

| Check | Result |
| --- | --- |
| TypeScript and Vite production build | Passed. The main bundle including Three.js exceeds Vite's 500 kB warning threshold. About 152 kB gzipped. |
| Offline assets | Icons and precache entries verified. A fresh browser session loaded, installed the service worker, and reloaded with the network disabled. |
| Touch and lifecycle | Continuous emulated touch drag moved the mower and cut 108 clusters in a sampled run. Synthetic blur and focus stopped motion. A reload restored the exact packed field and cut count. |
| Fullscreen and installation | Entered and exited fullscreen by touch. Checked the install sheet, download filename and binary equality with the signed APK. Simulated the deferred install prompt and acceptance with a stub. |
| Android package | Android signing tools verified the v2 and v3 signatures. Inspected the manifest and launcher activity, checked uncompressed file alignment and compared all bundled site files byte for byte. Game assets matched the web build. The service worker and APK download are web-only files. |
| Android integration | Ran the packaged page at the WebView origin in Chromium, with a simulated Android interface and local assets only. Fullscreen toggle, Back handling and save export calls passed. This does not test the Java activity on a device. |
| Steering | Dead zone, long swipe, reversal, optional straight assist, touch cancellation, sensitivity, release overshoot and old settings migration passed. Tested paths at simulated 30, 60, 90 and 120 Hz. End positions varied by less than 8 cm. |
| Interfaces | Opened garage, tuning, workshop, jobs, settings, regions, records, crews, field book, expansion, achievements, help, relaxation and trial selectors. The automated menu check verifies rendered content, not every control combination. |
| Movement and collection | Straight pass, coverage across the center of the deck and recutting the same swath without duplicate harvest passed. |
| Saves and edge cases | Packed field round trip, truncated file rejection, damaged primary recovery, offline cap, rapid purchases to upgrade caps, large balances and mode isolation passed. |
| World generation | A flood fill on 0.25 m samples checked starter-deck reach from spawn on the 140 route layouts and 120 region/trial combinations. |
| Progression | All 140 career transitions and eight trial completion paths ran. Failure checks for time and protected flowers passed. Purchased and moved all 12 machines, capped upgrades and switched sectors. |
| Extended simulation | Six blocks of 36,000 steps at a simulated 60 Hz, with periodic field changes. One measured run used 9.10–9.16 MB of Node heap after forced collection. This measures simulation objects only. |

Browser checks used Playwright Core and a native Termux headless Chromium 159 process with ANGLE and Mesa software rendering. Mobile contexts used touch emulation and a device scale factor of 1. The HUD stayed within the viewport while resizing the same session through **360 × 800**, **393 × 873**, **412 × 915**, **800 × 360**, **915 × 412**, **1280 × 720** and **1920 × 1080**. The README contains portrait captures. No hardware FPS, battery or thermal figures are inferred from headless rendering.

## Balance

In the 1.2.0 steering simulation the first affordable upgrade appeared at 43.3 seconds. The route model estimates about 13 minutes to region two and 698 minutes for all regions. It divides planted area by nominal deck width and speed and applies a 1.5 route factor. The simulation buys the next machine when affordable. Upgrades, worker earnings, inefficient routes, and different player choices can change these estimates. Automated lane sweeps reposition the mower between samples. They test actual cutting and accounting but do not measure wall-clock player completion times.

## Limits and device checks still needed

- Verify physical touch feel, vibration, audio mix, rotation during a real device gesture, APK and PWA installation, native file pickers and sustained GPU performance on target hardware. Long-term retention and actual campaign duration are unverified.
- Grass, water and shadow details are stylized. Machine families share components and some regions reuse props. Resistance slows an underpowered machine instead of requiring a hard unlock. The business simulates crew routes through passive rates.
- The offline cache requires a successful initial load. Storage is local to each browser or app. Very long endless exploration can eventually fill storage, and private browsing may discard saves. Export periodically.
- No bundled music track was available for this build. The settings screen supports importing a local audio file for background playback.
- Automated play sessions used the local production build and the public Vercel site. Web installation UI and prompts depend on the browser and device.
