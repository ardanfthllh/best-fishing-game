// Lantern Tide — hand-in program (Node 22, standard library only).
//
// The game is the static site in game/ (canvas, ES modules, no build step,
// no network). This program copies game/ and screenshots/ into the output
// directory and writes dossier.json — the summary the judge reads — using
// the vendored make.fun library, copied unchanged from the kit.
//
//   node serve.ts                                  play it locally
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   hand-in, locally
//
// In the grader's container the output is /output, a mount point: this
// program only creates/overwrites inside it, never deletes it, and two runs
// over the same tree write byte-identical output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: 160 KiB of dossier text, at most 4 screenshots of at
// most 256 KiB each, and the game tree limits the grader enforces.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  // buildDossier reads the copied tree, so what is judged is exactly
  // what was copied — screenshots included, cover first by name.
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    // The grader keeps a run's output, so a local run is where a refusal
    // is read and fixed before submitting.
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
