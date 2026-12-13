# Gate notes — Lantern Tide (best-fishing-game-20261213-1200)

- **Competition verified free, live, before building:** slug
  `best-fishing-game-20261213-1200`, "Make the best fishing game", $100,
  `entry_fee` null, no X/Twitter posting requirement, closes
  14 Dec 2026 19:00 WIB. Nothing was paid; no account created; payout
  routing untouched.
- **Layout:** `main.ts` at the root (Node 22, stdlib only),
  `vendor/makefun-game.ts` copied byte-for-byte from the kit starter and
  never edited, playable static game under `game/` (`index.html` +
  `src/*.js` ES modules, relative paths only), 4 screenshots under
  `screenshots/`, `shots.json` mapping names to `?shot=` queries.
- **No network:** every script is a relative file under `game/`; art is
  canvas-drawn, sound is WebAudio-synthesized, fonts are system fonts.
  A grep for `http://`/`https://` over `game/` finds nothing.
- **Screenshots are real renders:** headless Chrome (Playwright cache build)
  at 1280×800 against `node serve.ts`, scenes staged deterministically by
  `game/src/shots.js` (`?shot=cast|fight|catch|log&seed=20261213`), saved
  as JPEG. Sizes: 1-cast 116,074 B · 2-fight 110,652 B · 3-catch
  123,283 B · 4-log 124,635 B — each under the 256 KiB cap. They show, in
  order: casting at dusk over living water, a fish on the end of the line
  with the tension meter, a counted catch on its card, and the end-of-day
  log + shop with the day's worth.
- **Hand-in verified locally:** `mkdir -p out && MAKEFUN_OUTPUT_DIR=out
  node main.ts` writes `dossier.json` of 750,491 bytes (cap 1,572,864),
  copies `game/` and `screenshots/` unchanged, and a second run into a
  fresh directory produces a byte-identical dossier (`cmp` clean).
  `main.ts` only creates/overwrites inside the output directory; it never
  deletes it (grader mount point).
- **Logic verified headlessly:** `node --check` passes on all 12 modules.
  The DOM-free fishing loop was bot-driven (`simulateBot`, the same code
  behind `window.__lanternBot`) for 80 casts × 7 seeds: 79/80 landed per
  seed (the last cast still in flight), 0 line snaps under a
  tension-aware policy, 12–14 of 16 species met, ~6,580 coins average —
  after two tuning passes that cut rare-fish weights and value stacking
  so the gear ladder (2,600c total) takes days, not one lucky evening.
- **Originality:** name, species, art, sounds and text are all original to
  this entry; no commercial game's names, characters or assets.
- **License:** `LICENSE` begins with the standard `MIT License` heading
  (Copyright (c) 2026 ardanfthllh) so GitHub detects it as MIT.
- **Authorship:** all game code, docs and hand-in files were written in
  this session via write/edit tools (the vendored kit library excepted,
  copied unchanged as required), each file revised in a second pass.
