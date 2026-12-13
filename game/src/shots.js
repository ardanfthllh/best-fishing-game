// Screenshot scenes (?shot=cast|fight|catch|log&seed=N): real game states,
// staged deterministically and frozen, then rendered by the exact same code
// a player sees. Together they show what the bounty asks for: water, a
// line, a fish on the end of it, a catch that is counted, and the log/shop
// that shows what the day was worth.

import { speciesById } from './species.js';
import { waterYAt } from './fishing.js';
import { addRipple, sparkle, splash } from './world.js';

function base(state) {
  state.mode = 'play';
  state.day = 3;
  state.coins = 486;
  state.totalEarned = 1730;
  state.gear = { rod: 1, reel: 1, line: 1, lantern: 2 };
  state.baitStock = { worm: 18, shrimp: 9, glowgrub: 5, starpaste: 3 };
  state.tutorialStep = 3;
  state.landed = 31;
  state.journal = {
    sprat: { count: 9, bestCm: 17, shiny: false },
    perch: { count: 6, bestCm: 31, shiny: false },
    mackerel: { count: 4, bestCm: 47, shiny: false },
    bass: { count: 3, bestCm: 58, shiny: false },
    koi: { count: 1, bestCm: 44, shiny: true },
    gurnard: { count: 2, bestCm: 39, shiny: false },
  };
  state.quests = [
    { id: 'dusk3', text: 'Land 3 fish at dusk', goal: 3, bonus: 60, progress: 2, done: false },
    { id: 'rare1', text: 'Land a rare-or-better fish', goal: 1, bonus: 120, progress: 1, done: true },
    { id: 'species4', text: 'Catch 4 different species', goal: 4, bonus: 80, progress: 4, done: true },
  ];
}

function record(id, cm, value, phase, extra = {}) {
  const species = speciesById(id);
  return {
    species, cm, kg: Math.round(Math.pow(cm / 38, 3) * 10) / 10, value,
    phase, zone: species.zone, shiny: false, perfectHook: false,
    perfectCast: false, streak: 1, hour: 18, isNew: false, isRecord: false,
    ...extra,
  };
}

export function applyShot(state, world, name) {
  base(state);
  state.shot = name;

  if (name === 'cast') {
    // Dusk, charging a long cast onto a shadow in deep water.
    state.hour = 18.35;
    state.weather = 'breeze';
    state.time = 42.6;
    state.loop = 'charging';
    state.aimX = 1035;
    state.charge = 0.79;
    state.bait = 'glowgrub';
    state.streak = 2;
    state.dayValue = 214;
    // A shadow exactly where the gold ring sits.
    world.shadows[0].x = 1028;
    world.shadows[0].y = waterYAt(1035) + 16;
    world.shadows[0].size = 44;
    world.shadows[0].curious = 1;
    world.shadows[1].x = 760;
    world.shadows[1].y = waterYAt(760) + 22;
    addRipple(world, 1035, waterYAt(1035), 0.55);
    addRipple(world, 700, waterYAt(700) + 30, 0.4);
    state.message = 'Dusk. Something big is circling the deep water…';
    state.messageT = 99;
  }

  if (name === 'fight') {
    // Night, lantern lit, a Goldfin Marlin leaping on a singing line.
    state.hour = 20.45;
    state.weather = 'clear';
    state.time = 87.3;
    state.loop = 'fight';
    state.bait = 'starpaste';
    state.streak = 3;
    state.dayValue = 392;
    const species = speciesById('goldfin');
    state.fight = {
      species, cm: 132, kg: 42.1, shiny: false, sizeT: 0.52,
      zone: 'far', perfectHook: true, perfectCast: true,
      dist: 430, maxDist: 640, tension: 71, stamina: 0.46,
      surging: true, surgeT: 0.5, fishX: 802, fishY: waterYAt(802) - 38,
      leap: 0.62, leapT: 1, clickT: 0, strainT: 0, t: 6.4,
    };
    state.bobber = { x: 802, y: waterYAt(802), landed: true, sink: 0.7, landX: 1012, landY: waterYAt(1012), t: 1, dur: 1, fromX: 356, fromY: 452 };
    splash(world, 802, waterYAt(802), 30, '#e8f4fa', 190);
    addRipple(world, 802, waterYAt(802), 0.85);
    addRipple(world, 802, waterYAt(802), 0.5);
    state.message = 'It runs — ease off the reel!';
    state.messageT = 99;
  }

  if (name === 'catch') {
    // The counted catch: a shiny Ember Koi on the card, value and all.
    state.hour = 18.85;
    state.weather = 'breeze';
    state.time = 63.9;
    state.loop = 'caught';
    state.streak = 4;
    state.dayValue = 618;
    state.catchCardT = 1;
    state.lastCatch = record('koi', 52, 486, 'dusk', {
      shiny: true, perfectHook: true, perfectCast: true, streak: 4, isRecord: true,
    });
    sparkle(world, 640, 300, 40, '#ffe27a');
    splash(world, 392, waterYAt(392), 16, '#e8f4fa', 140);
  }

  if (name === 'log') {
    // End of day: the log counts the creel, the shop waits on the right.
    state.hour = 22;
    state.weather = 'fog';
    state.time = 120.4;
    state.mode = 'dayend';
    state.loop = 'idle';
    state.coins = 742;
    state.dayLog = [
      record('perch', 29, 21, 'dawn'),
      record('mackerel', 47, 44, 'dusk'),
      record('bass', 58, 71, 'dusk', { perfectHook: true }),
      record('gurnard', 39, 52, 'dusk'),
      record('koi', 44, 118, 'dusk', { shiny: false, isNew: true }),
      record('eel', 88, 96, 'night'),
      record('stargazer', 46, 128, 'night', { perfectCast: true }),
    ];
    // Creel total (530c) plus errand bonuses banked during the day.
    state.dayValue = state.dayLog.reduce((a, c) => a + c.value, 0) + 200;
    state.quests = [
      { id: 'dusk3', text: 'Land 3 fish at dusk', goal: 3, bonus: 60, progress: 3, done: true },
      { id: 'rare1', text: 'Land a rare-or-better fish', goal: 1, bonus: 120, progress: 1, done: true },
      { id: 'species4', text: 'Catch 4 different species', goal: 4, bonus: 80, progress: 4, done: true },
    ];
  }
  return state;
}
