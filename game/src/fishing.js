// The fishing loop itself: aim, charge, cast, wait, hook, fight, land.
// This module is deliberately free of DOM and audio — it mutates state and
// returns event names, so the exact same code the player runs can be driven
// by a bot in Node (see simulateBot at the bottom) for balance testing.

import { DAY, HORIZON_Y, RARITY, ROD_TIP, TUNING, WATER, WEATHERS, zoneAt } from './config.js';
import { SPECIES } from './species.js';
import { advanceClock, gearTier, phase, recordCatch, say } from './state.js';
import { addRipple, shadowScore, sparkle, splash } from './world.js';
import { clamp, lerp } from './random.js';

// Where a cast of a given power lands, and the power a given aim wants.
export function landingForPower(state, power) {
  const rod = gearTier(state, 'rod');
  const t = clamp(power * rod.power, 0, 1.06);
  return lerp(WATER.nearX - 30, WATER.farX + 24, t);
}
export function powerForAim(state, aimX) {
  const rod = gearTier(state, 'rod');
  const t = (aimX - (WATER.nearX - 30)) / (WATER.farX + 24 - (WATER.nearX - 30));
  return clamp(t / rod.power, 0, 1);
}
// Screen row for a landing spot: far water sits up near the horizon.
export function waterYAt(x) {
  const t = clamp((x - WATER.nearX) / (WATER.farX - WATER.nearX), 0, 1);
  return lerp(648, HORIZON_Y + 58, t);
}

export function startCharge(state) {
  if (state.loop !== 'idle') return false;
  if (state.baitStock[state.bait] <= 0) {
    say(state, `Out of ${state.bait} — press B for the shop, or 1-4 to switch bait.`);
    return false;
  }
  state.loop = 'charging';
  state.charge = 0;
  state.chargeDir = 1;
  return true;
}

export function releaseCast(state, world) {
  if (state.loop !== 'charging') return [];
  const power = state.charge;
  const wanted = powerForAim(state, state.aimX);
  const perfect = Math.abs(power - wanted) <= gearTier(state, 'rod').perfect;
  const landX = clamp(landingForPower(state, power), WATER.nearX - 10, WATER.farX + 10);
  state.baitStock[state.bait] -= 1;
  state.casts += 1;
  state.perfectCast = perfect;
  state.loop = 'casting';
  state.bobber = {
    x: ROD_TIP.x, y: ROD_TIP.y, fromX: ROD_TIP.x, fromY: ROD_TIP.y,
    landX, landY: waterYAt(landX), t: 0, dur: 0.72 + power * 0.5,
    landed: false, sink: 0,
  };
  advanceClock(state, DAY.castMinutes);
  if (state.tutorialStep === 0) state.tutorialStep = 1;
  return ['cast'];
}

// Weighted species draw for a spot: rarity base weight, bent by zone, hour,
// weather, bait and (at night) how good your lantern is.
export function pickSpecies(state, zone) {
  const ph = phase(state);
  const wx = WEATHERS[state.weather];
  const lantern = gearTier(state, 'lantern');
  const pairs = [];
  for (const s of SPECIES) {
    let w = RARITY[s.rarity].weight;
    w *= s.zone === zone ? 2.6 : 0.32;
    w *= s.phases.includes(ph) ? 2.4 : 0.14;
    if (s.weather) w *= state.weather === s.weather ? 3.0 : 0.55;
    if (s.bait === state.bait) w *= 2.8;
    if (s.rarity !== 'common' && s.rarity !== 'uncommon') {
      w *= 1 + wx.rareBonus;
      if (ph === 'night' || ph === 'dusk') w *= 1 + lantern.rare;
      if (state.bait === 'starpaste') w *= 1.35;
    }
    pairs.push([w, s]);
  }
  return state.rng.weighted(pairs);
}

export function rollFish(state, species) {
  const sizeT = state.rng.bell();
  const cm = Math.round(lerp(species.cm[0], species.cm[1], sizeT));
  const kg = Math.round(Math.pow(cm / 38, 3) * 10) / 10;
  const shiny = state.rng.chance(TUNING.shinyChance);
  return { species, cm, kg, shiny, sizeT };
}

export function catchValue(state, fish, { perfectCast = false, perfectHook = false } = {}) {
  const sizeFactor = 0.5 + fish.sizeT * 0.95;
  const combo = 1 + Math.min(state.streak, TUNING.comboCap) * TUNING.comboStep;
  let value = fish.species.value * sizeFactor * combo;
  if (fish.shiny) value *= 5;
  if (perfectCast) value *= 1.1;
  if (perfectHook) value *= 1.15;
  return Math.max(1, Math.round(value));
}

function startFight(state, world, perfectHook) {
  const zone = zoneAt(state.bobber.x);
  const species = pickSpecies(state, zone);
  const fish = rollFish(state, species);
  const dist = Math.max(90, state.bobber.x - 372);
  state.fight = {
    ...fish,
    zone,
    perfectHook,
    perfectCast: !!state.perfectCast,
    dist,
    maxDist: dist,
    tension: perfectHook ? 14 : 26,
    stamina: perfectHook ? 0.78 : 1,
    surging: false,
    surgeT: state.rng.range(0.7, 1.4),
    fishX: state.bobber.x,
    fishY: state.bobber.y + 26,
    leap: 0,
    leapT: state.rng.range(1.2, 2.6),
    clickT: 0,
    strainT: 0,
    t: 0,
  };
  state.loop = 'fight';
  state.bobber.sink = 1;
  splash(world, state.bobber.x, state.bobber.y, perfectHook ? 26 : 16, '#e8f4fa', 170);
  addRipple(world, state.bobber.x, state.bobber.y, 0.8);
  if (state.tutorialStep === 1) state.tutorialStep = 2;
  say(state, perfectHook ? 'Perfect hook! Hold to reel — ease off when it runs!' : 'Hooked! Hold to reel — ease off when it runs!', 3);
  return [perfectHook ? 'perfectHook' : 'hook'];
}

// One press, whatever the loop is doing. Returns event names for audio.
export function pressAction(state, world) {
  if (state.loop === 'idle') return startCharge(state) ? ['ui'] : ['denied'];
  if (state.loop === 'bite') {
    const perfect = state.biteWindow > TUNING.hookWindow - TUNING.perfectHookWindow;
    return startFight(state, world, perfect);
  }
  if (state.loop === 'waiting') {
    // Reel in early: no bait refund, no shame.
    state.loop = 'idle';
    state.bobber = null;
    say(state, 'Reeled in. The fish keep their secrets.', 1.8);
    return ['ui'];
  }
  if (state.loop === 'caught') {
    state.loop = 'idle';
    state.lastCatch = null;
    return ['ui'];
  }
  return [];
}

export function releaseAction(state, world) {
  if (state.loop === 'charging') return releaseCast(state, world);
  return [];
}

// Fight personalities: how long a fish rests, how long it runs, how hard
// it pulls. A tank is a war of attrition; a darter is a reflex test.
const PATTERN = {
  steady: { calm: [1.1, 1.9], surge: [0.7, 1.1], pull: 0.85 },
  darter: { calm: [0.6, 1.2], surge: [0.5, 0.9], pull: 1.25 },
  jumper: { calm: [0.9, 1.6], surge: [0.6, 1.0], pull: 1.05 },
  tank: { calm: [1.4, 2.4], surge: [1.1, 1.8], pull: 0.7 },
};

export function updateFishing(state, world, dt, holding) {
  const events = [];
  const bob = state.bobber;

  if (state.loop === 'charging') {
    state.charge += state.chargeDir * dt / TUNING.chargeSeconds;
    if (state.charge >= 1) { state.charge = 1; state.chargeDir = -1; }
    if (state.charge <= 0) { state.charge = 0; state.chargeDir = 1; }
  }

  if (state.loop === 'casting' && bob) {
    bob.t += dt / bob.dur;
    const t = clamp(bob.t, 0, 1);
    bob.x = lerp(bob.fromX, bob.landX, t);
    const arc = Math.sin(t * Math.PI) * (120 + (bob.landX - bob.fromX) * 0.16);
    bob.y = lerp(bob.fromY, bob.landY, t) - arc;
    if (bob.t >= 1) {
      bob.landed = true;
      bob.x = bob.landX;
      bob.y = bob.landY;
      state.loop = 'waiting';
      const alive = shadowScore(world, bob.x, bob.y);
      const wx = WEATHERS[state.weather];
      const wait = lerp(TUNING.biteWaitMax, TUNING.biteWaitMin, alive * 0.75 + wx.biteBonus);
      state.biteTimer = wait * state.rng.range(0.75, 1.3);
      state.nibbles = 0;
      splash(world, bob.x, bob.y, state.perfectCast ? 18 : 11, '#e8f4fa', 120);
      addRipple(world, bob.x, bob.y, 0.75);
      events.push('splash');
      if (state.perfectCast) say(state, 'Perfect cast — right on the shadow!', 2);
    }
  }

  if (state.loop === 'waiting' && bob) {
    state.biteTimer -= dt;
    bob.sink = Math.max(0, bob.sink - dt * 3);
    // Teasing nibbles before the real bite.
    const frac = state.biteTimer;
    if ((frac < 1.5 && state.nibbles === 0) || (frac < 0.7 && state.nibbles === 1)) {
      state.nibbles += 1;
      bob.sink = 0.45;
      addRipple(world, bob.x, bob.y, 0.4);
      events.push('nibble');
    }
    if (state.biteTimer <= 0) {
      state.loop = 'bite';
      state.biteWindow = TUNING.hookWindow;
      bob.sink = 1;
      splash(world, bob.x, bob.y, 10, '#ffffff', 110);
      events.push('bite');
    }
  }

  if (state.loop === 'bite' && bob) {
    state.biteWindow -= dt;
    if (state.biteWindow <= 0) {
      state.loop = 'idle';
      state.bobber = null;
      say(state, 'Too slow — it spat the hook and left.', 2.2);
      events.push('escape');
    }
  }

  if (state.loop === 'fight' && state.fight) {
    const f = state.fight;
    const reel = gearTier(state, 'reel');
    const line = gearTier(state, 'line');
    const pat = PATTERN[f.species.pattern];
    f.t += dt;
    // Surge state machine, scaled by the species' fight strength and how
    // tired it is. A tired fish surges shorter and weaker: patience wins.
    f.surgeT -= dt;
    if (f.surgeT <= 0) {
      f.surging = !f.surging;
      const tired = 1 - f.stamina * 0.55;
      f.surgeT = f.surging
        ? state.rng.range(pat.surge[0], pat.surge[1]) * (0.55 + f.species.fight) * tired
        : state.rng.range(pat.calm[0], pat.calm[1]) / (0.6 + f.species.fight * 0.7);
      if (f.surging && f.species.pattern === 'jumper' && f.dist < 330) {
        f.leap = 1;
        events.push('leap');
        splash(world, f.fishX, waterYAt(f.fishX), 14, '#e8f4fa', 150);
      }
    }
    const pull = TUNING.runRate * pat.pull * (0.45 + f.species.fight) * (0.35 + f.stamina * 0.65);
    if (holding) {
      const gain = TUNING.reelRate * reel.rate * (f.surging ? 0.1 : 1);
      f.dist -= gain * dt;
      const strain = f.surging ? 40 + f.species.fight * 34 : 7 + f.species.fight * 6;
      f.tension += (strain / line.strength) * dt;
      if (!f.surging) f.stamina = Math.max(0, f.stamina - dt * (0.055 + f.species.fight * 0.03));
      f.clickT -= dt;
      if (f.clickT <= 0) { f.clickT = f.surging ? 0.07 : 0.13; events.push('reelClick'); }
    } else {
      f.tension -= 46 * dt;
      if (f.surging) f.dist += pull * dt;
      f.stamina = Math.min(1, f.stamina + dt * 0.012);
    }
    f.tension = clamp(f.tension, 0, TUNING.tensionSnap + 20);
    f.dist = clamp(f.dist, 0, f.maxDist + 160);
    f.leap = Math.max(0, f.leap - dt * 1.5);
    // Fish screen position: on the end of the line, thrashing with tension.
    f.fishX = 372 + f.dist;
    const surfaceY = waterYAt(f.fishX);
    const thrash = Math.sin(f.t * 9) * (4 + f.tension * 0.12);
    f.fishY = surfaceY + 30 + thrash - Math.sin(clamp(f.leap, 0, 1) * Math.PI) * 92;
    if (bob) { bob.x = f.fishX; bob.y = surfaceY; bob.sink = 0.7; }
    if (f.tension > TUNING.tensionSafe) {
      f.strainT -= dt;
      if (f.strainT <= 0) { f.strainT = 0.34; events.push('strain'); }
      if (Math.random() < dt * 6) splash(world, f.fishX, surfaceY, 3, '#ffffff', 90);
    }
    if (f.tension >= TUNING.tensionSnap) {
      state.loop = 'idle';
      state.bobber = null;
      state.snapped += 1;
      state.escaped += 1;
      state.streak = 0;
      say(state, `The line snapped — the ${f.species.name} keeps your ${state.bait}.`, 3);
      state.fight = null;
      events.push('snap');
    } else if (f.dist <= 2) {
      landFish(state, world, events);
    }
  }

  if (state.loop === 'caught') {
    state.catchCardT += dt;
  }
  return events;
}

function landFish(state, world, events) {
  const f = state.fight;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  if (f.perfectHook) state.perfectHooks += 1;
  const value = catchValue(state, f, f);
  const record = {
    species: f.species, cm: f.cm, kg: f.kg, shiny: f.shiny, value,
    phase: phase(state), zone: f.zone, perfectHook: f.perfectHook,
    perfectCast: f.perfectCast, streak: state.streak, hour: state.hour,
    isRecord: f.cm > (state.journal[f.species.id]?.bestCm ?? 0),
    isNew: !state.journal[f.species.id],
  };
  const questsDone = recordCatch(state, record);
  state.lastCatch = record;
  state.questsDoneFlash = questsDone;
  state.loop = 'caught';
  state.catchCardT = 0;
  state.bobber = null;
  state.fight = null;
  advanceClock(state, DAY.fightMinutes);
  sparkle(world, 640, 330, f.shiny ? 46 : 24, f.shiny ? '#ffe27a' : '#ffd98a');
  splash(world, 392, waterYAt(392), 20, '#e8f4fa', 160);
  events.push('caught');
  if (questsDone.length) events.push('quest');
  if (state.tutorialStep === 2) state.tutorialStep = 3;
}

// Bot play-test: drives the real loop with a simple policy (aim at a zone,
// release near the wanted power, react fast, reel when calm / tension low)
// across many casts and reports what happened. Used by tools/bot-test.mjs
// and safe to run in the browser console: window.__lanternBot(seed).
export function simulateBot(seed, casts = 60, makeState, makeWorld) {
  const state = makeState(seed);
  const world = makeWorld(state.rng);
  state.mode = 'play';
  state.hour = 17.2; // start at dusk, like a player
  state.baitStock = { worm: 999, shrimp: 999, glowgrub: 999, starpaste: 999 };
  const dt = 1 / 60;
  let guard = 0;
  while (state.casts < casts && guard++ < casts * 60 * 30) {
    if (state.loop === 'idle') {
      state.aimX = state.rng.range(WATER.nearX + 60, WATER.farX - 30);
      state.bait = state.rng.pick(['worm', 'shrimp', 'glowgrub', 'starpaste']);
      pressAction(state, world);
    }
    let holding = false;
    if (state.loop === 'charging') {
      holding = true;
      if (Math.abs(state.charge - powerForAim(state, state.aimX)) < 0.02) {
        releaseAction(state, world);
        holding = false;
      }
    } else if (state.loop === 'bite') {
      pressAction(state, world);
    } else if (state.loop === 'fight' && state.fight) {
      holding = !state.fight.surging || state.fight.tension < 42;
    } else if (state.loop === 'caught') {
      pressAction(state, world);
    }
    updateFishing(state, world, dt, holding);
    if (state.hour >= DAY.endHour) { state.hour = 16.8; state.day += 1; }
  }
  return {
    casts: state.casts, landed: state.landed, escaped: state.escaped,
    snapped: state.snapped, coins: state.coins, dayValue: state.dayValue,
    species: Object.keys(state.journal).length, bestStreak: state.bestStreak,
  };
}
