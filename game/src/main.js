// Lantern Tide — entry point. Wires input, the fishing loop, the world and
// the two renderers together, owns the shop transactions and the day-end
// transition, and turns loop events into synthesized sound.

import { DAY, VIEW, WEATHERS } from './config.js';
import { BAITS, GEAR } from './species.js';
import { createState, phase, say, startNextDay } from './state.js';
import { createWorld, updateWorld } from './world.js';
import { pressAction, releaseAction, simulateBot, updateFishing } from './fishing.js';
import { drawScene } from './render-scene.js';
import { buttonsFor, drawUI } from './render-ui.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';
import { initAudio, isMuted, setMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? 'lantern-tide';
const state = createState(seed);
const world = createWorld(state.rng);
state._stars = world.stars;
state._birds = world.birds;

const shotName = params.get('shot');
if (shotName) applyShot(state, world, shotName);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// Letterbox the 1280x800 logical stage into the window at device pixels.
let scale = 1;
let offsetX = 0;
let offsetY = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  offsetX = (canvas.width - VIEW.w * scale) / 2;
  offsetY = (canvas.height - VIEW.h * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

const input = createInput(canvas, (clientX, clientY) => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return {
    x: (clientX * dpr - offsetX) / scale,
    y: (clientY * dpr - offsetY) / scale,
  };
});

function playEvents(events) {
  for (const e of events) {
    if (e === 'cast') sfx.cast();
    else if (e === 'splash') sfx.splash();
    else if (e === 'nibble') sfx.nibble();
    else if (e === 'bite') sfx.bite();
    else if (e === 'hook') sfx.hook(false);
    else if (e === 'perfectHook') sfx.hook(true);
    else if (e === 'reelClick') sfx.reelClick(state.fight?.tension ?? 30);
    else if (e === 'strain') sfx.strain();
    else if (e === 'snap') sfx.snap();
    else if (e === 'escape') sfx.escape();
    else if (e === 'leap') sfx.splash(true);
    else if (e === 'caught') {
      const c = state.lastCatch;
      sfx.catch({ common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 }[c.species.rarity], c.shiny);
      statusEl.textContent = `Landed a ${c.cm} centimetre ${c.species.name} worth ${c.value} coins.`;
      if (state.questsDoneFlash?.length) {
        say(state, `Errand done: ${state.questsDoneFlash.map((q) => `${q.text} (+${q.bonus}c)`).join(' · ')}`, 4);
      }
    } else if (e === 'quest') sfx.quest();
    else if (e === 'denied') sfx.denied();
    else if (e === 'ui') sfx.ui();
  }
}

function buyGear(key) {
  const gear = GEAR[key];
  const next = gear.tiers[state.gear[key] + 1];
  if (!next) { say(state, `That ${gear.label.toLowerCase()} is already the finest there is.`); return; }
  if (state.coins < next.price) { sfx.denied(); say(state, `Need ${next.price}c for the ${next.name} — the fish will provide.`); return; }
  state.coins -= next.price;
  state.gear[key] += 1;
  sfx.coin();
  say(state, `${next.name} — yours. Feel the difference on the next cast.`, 3);
}

function buyBait(id) {
  const bait = BAITS[id];
  const cost = bait.price * 5;
  if (state.coins < cost) { sfx.denied(); say(state, `Need ${cost}c for five ${bait.label}.`); return; }
  state.coins -= cost;
  state.baitStock[id] += 5;
  if (state.baitStock[state.bait] <= 0) state.bait = id;
  sfx.coin();
  say(state, `+5 ${bait.label}. ${bait.blurb}`, 2.6);
}

function handleButton(id) {
  initAudio();
  if (id === 'start') {
    state.mode = 'play';
    say(state, 'Late afternoon on the Last Light Pier. Dusk is coming — the good fish with it.', 4.2);
    sfx.ui();
  } else if (id === 'open-shop') { state.overlay = state.overlay === 'shop' ? null : 'shop'; sfx.ui(); }
  else if (id === 'open-log') { state.overlay = state.overlay === 'log' ? null : 'log'; sfx.ui(); }
  else if (id === 'open-help') { state.overlay = state.overlay === 'help' ? null : 'help'; sfx.ui(); }
  else if (id === 'close-overlay') { state.overlay = null; sfx.ui(); }
  else if (id === 'next-day') {
    startNextDay(state);
    state.mode = 'play';
    state.overlay = null;
    say(state, `Day ${state.day}. ${WEATHERS[state.weather].label} over the harbour — new errands on the board.`, 4.2);
    sfx.quest();
  } else if (id.startsWith('buy-gear:')) buyGear(id.slice(9));
  else if (id.startsWith('buy-bait:')) buyBait(id.slice(9));
  else if (id.startsWith('bait:')) {
    state.bait = id.slice(5);
    sfx.ui();
    say(state, `${BAITS[state.bait].label} on the hook. ${BAITS[state.bait].blurb}`, 2);
  }
}

function handleKey(key) {
  initAudio();
  if (key === 'm') { say(state, setMuted(!isMuted()) ? 'Sound off.' : 'Sound on.', 1.4); return; }
  if (state.mode === 'title' && (key === 'enter' || key === ' ')) { handleButton('start'); return; }
  if (key === 'p' && (state.mode === 'play' || state.mode === 'paused')) {
    state.mode = state.mode === 'paused' ? 'play' : 'paused';
    return;
  }
  if (key === 'escape') { state.overlay = null; return; }
  if (state.mode !== 'play' && state.mode !== 'dayend') return;
  if (key === 'b') handleButton('open-shop');
  else if (key === 'l') handleButton('open-log');
  else if (key === 'h') handleButton('open-help');
  else if (['1', '2', '3', '4'].includes(key)) {
    handleButton(`bait:${Object.keys(BAITS)[Number(key) - 1]}`);
  }
}

function handlePress(x, y) {
  initAudio();
  if (state.mode === 'paused') { state.mode = 'play'; return; }
  const hit = buttonsFor(state).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (hit) { handleButton(hit.id); return; }
  if (state.mode !== 'play' || state.overlay) return;
  playEvents(pressAction(state, world));
}

function handleRelease() {
  if (state.mode !== 'play' || state.overlay) return;
  playEvents(releaseAction(state, world));
}

let last = performance.now();
let gullT = 14;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Drain input.
  for (const e of input.events.splice(0)) {
    if (e.type === 'press') handlePress(e.x, e.y);
    else if (e.type === 'release') handleRelease();
    else if (e.type === 'key') handleKey(e.key);
  }

  if (!state.shot && state.mode !== 'paused') {
    state.time += dt;
    if (state.messageT > 0 && state.messageT < 90) state.messageT -= dt;
    state.aimX = Math.max(400, Math.min(1210, input.pointerX));
    updateWorld(world, state, dt);
    if (state.mode === 'play' && !state.overlay) {
      playEvents(updateFishing(state, world, dt, input.holding));
      // The day ends when the clock runs out and the line is out of the
      // water — a fish hooked at 21:59 still gets its fight.
      if (state.hour >= DAY.endHour && (state.loop === 'idle')) {
        state.mode = 'dayend';
        say(state, 'The lanterns take over from the sun. Time to count the creel.', 4);
      }
    }
    if (phase(state) !== 'night') {
      gullT -= dt;
      if (gullT <= 0) { gullT = 9 + Math.random() * 16; sfx.gull(); }
    }
  }

  // Draw.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1026';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  drawScene(ctx, state, world);
  drawUI(ctx, state, world);
}
requestAnimationFrame(frame);

// Console play-test: __lanternBot('any-seed', 120) drives the real loop.
window.__lanternBot = (seedArg = 'bot', casts = 60) =>
  simulateBot(seedArg, casts, createState, createWorld);
window.__lanternState = state;
