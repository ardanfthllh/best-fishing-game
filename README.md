# Lantern Tide — The Last Light Pier

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/ardanfthllh/best-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/ardanfthllh/best-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

An original fishing game built for the make.fun bounty
**"Make the best fishing game"** ($100, closes 14 Dec 2026 19:00 WIB).
Static files, no build step, no network: open it in a desktop browser and fish.

You keep the last pier in the harbour, where the lanterns come on before the
sun has quite finished leaving. Fish the day from dawn to lantern-light,
sell what the tide brought, and spend it on tackle worthy of the fish that
only keep dusk and night hours — the fog pike, the rain eel, the moonfish,
and one old light that may not be a fish at all.

## The game

- **A real cast.** Aim at the fish shadows drifting under the surface, hold
  to charge, release in the gold band for a perfect cast. Where you land —
  shallows, shelf or deep water — and whether a shadow was circling there
  decides how fast something bites.
- **A real strike.** The bobber teases with nibbles, then dives. Click fast
  for a perfect hook: the fish starts tired and the catch is worth more.
- **A real fight.** Hold to reel, ease off when the fish runs. The tension
  meter has a safe green, a singing amber and a snapping red; four fight
  personalities (steady, darter, jumper, tank) surge on their own rhythms,
  leap, and tire. Patience lands legends; greed snaps lines.
- **Sixteen original species**, each with a home zone, favourite hours,
  weather it loves and a bait it cannot resist — from Silver Sprats to the
  legendary Old Light. Sizes, weights, rarity stars, 2% shiny variants worth
  5×, a collection journal with records, and hints for the ones you have not
  met yet.
- **A day that turns.** 06:00–22:00 with dawn, day, dusk and night palettes
  melting into each other; clear, breeze, rain and fog weather that stirs up
  rare fish; every cast costs time, so choosing *when* to fish is strategy.
- **An economy.** Streaks multiply value, three daily errands steer you to
  hours and zones you would skip, and the end-of-day log counts every catch
  beside the tackle shop: rod (wider perfect band), reel (faster recovery),
  line (more tension), lantern (rare night fish drift to your light), and
  four baits from honest worms to star paste.
- **Painted, not placeholder.** Canvas-drawn sky, headland, lighthouse with
  a sweeping beam, layered water with a glitter path, a working pier with
  flickering lanterns, an animated angler whose rod bows under tension.
  All sound is WebAudio-synthesized: sea bed, splashes, reel clicks that
  rise in pitch as the line nears snapping, catch chimes by rarity.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Aim at a shadow |
| Hold mouse / SPACE, release | Charge and cast (release in the gold) |
| Click when the bobber dives | Strike — fast for a perfect hook |
| Hold mouse / SPACE | Reel; release when the fish runs |
| 1–4 | Switch bait |
| B / L / H | Shop / journal log / help |
| M | Mute |
| P | Pause |
| `?seed=N` | Deterministic run (weather, fish, errands) |

## Screenshots

| | |
| --- | --- |
| ![Charging a dusk cast onto a deep-water shadow](screenshots/1-cast.jpg) | ![A Goldfin Marlin leaping on a singing line at night](screenshots/2-fight.jpg) |
| ![A shiny Ember Koi, counted on the catch card](screenshots/3-catch.jpg) | ![End of day: the log counts the creel beside the shop](screenshots/4-log.jpg) |

Real headless-Chrome renders of the game's own `?shot=` scenes
(`cast`, `fight`, `catch`, `log`), staged deterministically in
`game/src/shots.js` and mapped in `shots.json`.

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

Any static file server over `game/` works too. Node 22+ for `serve.ts`;
the game itself is plain HTML/canvas/ES modules.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`, copied unchanged from the kit. It never
deletes the output directory, and two runs write byte-identical output.

## Layout

```
game/index.html        canvas shell, loads src/main.js
game/src/config.js     layout, day cycle, palettes, tuning
game/src/species.js    16 species, baits, gear ladders, errands
game/src/state.js      days, coins, journal, quests, clock
game/src/fishing.js    cast → bite → hook → fight → land (+ bot test)
game/src/world.js      fish shadows, ripples, particles, weather
game/src/render-scene.js  the painted pier, water, angler, fish
game/src/render-ui.js  HUD, gauges, catch card, shop, log, title
game/src/audio.js      WebAudio-synthesized sea and effects
game/src/input.js      keyboard + mouse event queue
game/src/shots.js      deterministic screenshot scenes
game/src/random.js     seeded RNG, colour mixing
game/src/main.js       wiring, shop transactions, day-end
main.ts                hand-in program (dossier)
serve.ts               local static server
vendor/makefun-game.ts kit library, unchanged
screenshots/           4 renders, 1280×800 JPEG
shots.json             screenshot name → ?shot= query
GATE.md                gate checklist and local verification
```

The fishing loop is DOM-free, so it can be balance-tested headlessly:
`window.__lanternBot('any-seed', 120)` in the browser console drives the
real cast/bite/fight code with a simple policy and reports the haul.

MIT licensed. Original idea, art, names and sounds; no external assets,
no libraries, no build step — the whole game is the files above.
