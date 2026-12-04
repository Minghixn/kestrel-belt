# Kestrel Belt

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Minghixn/kestrel-belt/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Minghixn/kestrel-belt/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)


An ore-runner contract in the Vireo Belt — a complete, original 2D space
exploration game that plays offline in a desktop browser from static files.
No libraries, no network requests, no build step.

## The game

You pilot the mining skiff **Kestrel** on a six-minute shift in a 5,200 ×
3,600 asteroid belt. Earn **600 credits** before the shift ends to complete
the contract.

- **Fly** with real inertia: WASD / arrow keys thrust, the ship drifts, and
  the nose follows your thrust. Fuel burns while you thrust; run dry and you
  crawl home on reserve thrusters.
- **Mine** rock with a beam (hold `E` or the mouse button). Four ores, priced
  by rarity: Ferrite 6 cr, Glacite 11 cr, Aurum 14 cr, Void Crystal 40 cr.
  The further from Port Halcyon you fly, the richer the rock.
- **Scan** (`Space` or right-click) to ping nearby asteroids and reveal what
  ore each one holds, for a few seconds.
- **Dock** at Port Halcyon by flying slowly into its green ring: sell your
  cargo, refuel for free, repair hull damage for 15 credits.
- **Salvage** three derelict wrecks — *Meridian's Wake*, *The Salted
  Compass*, *Vesper-9 Probe* — for credits, fuel, and log entries. Each one
  tells a little of the belt's story.
- **Watch the clock and your hull.** Collisions at speed damage the hull;
  at zero hull the Kestrel is lost. The shift ends at 0:00 whether you made
  quota or not.

The HUD shows credits and quota progress, shift time, fuel and hull gauges,
cargo by ore, scan status, a discovery log of everything found, and a live
belt minimap. Sounds are synthesized with WebAudio — no audio files.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Thrust |
| E or mouse hold | Mine (near a rock) / salvage (near a wreck) |
| Space / right-click | Survey scan |
| P / Esc | Pause |
| M | Mute |
| Enter / click | Launch · R — new contract on an end screen |

## Screenshots

Real renders of the game's own code, staged by its autopilot (`?shot=`):

1. `1-cover.jpg` — mining a void-crystal rock mid-shift
2. `2-title.jpg` — title screen over Port Halcyon
3. `3-rich.jpg` — outer belt with a full hold and Vireo Prime in frame
4. `4-victory.jpg` — contract complete, end-of-shift report

## Files

```
main.ts                  hand-in program: copies game/ + screenshots/ to /output
                         and writes dossier.json with vendor/makefun-game.ts
vendor/makefun-game.ts   the kit's dossier library, copied unchanged
game/index.html          the page (loads ./src/main.js, nothing else)
game/src/config.js       tuning, ore table, belt bands, names
game/src/random.js       seeded RNG (one seed builds one belt)
game/src/world.js        belt generation: asteroids, station, wrecks, planets
game/src/ship.js         thrust, drift, fuel, hull, collisions
game/src/mining.js       mining beam, cargo, selling, survey scan
game/src/log.js          discovery log + toasts
game/src/audio.js        synthesized sound effects (WebAudio)
game/src/input.js        keyboard + mouse
game/src/render.js       canvas drawing: belt, ship, HUD, minimap, screens
game/src/autopilot.js    hands-free pilot (screenshot staging + play-test)
game/src/main.js         bootstrap, game loop, rules, screens
screenshots/            4 real renders, 1280×720 JPEG
```

## Play it

```sh
# serve game/ with any static server, e.g. from the repo root:
node tools/serve.mjs   # dev-only helper in this workspace
# then open http://localhost:8321/
```

Or open `game/index.html` through any static file server. The game reads a
`?seed=` (default `20261204`) and `?shot=title|play|rich|end` for staged
screenshots, and `?autoplay=1` to watch the autopilot fly a full shift.

## Verification (this session)

- Play-test in headless Chromium: full staged shift ends in **victory**
  (922 credits, 1 docking, 1 wreck salvaged, 5 scans, 0 console errors);
  staged play is deterministic (identical state across two runs); live play
  (Enter to launch, thrust, scan, pause) passes with zero console errors.
- `main.ts` run twice writes byte-identical output; dossier is
  `makefun/dossier/v1`, 12 source files, 4 images, under every cap.

## License

MIT — see LICENSE.
