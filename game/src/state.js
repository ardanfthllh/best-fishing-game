// Game state: one object the whole game reads and the fishing loop mutates.
// Days, coins, gear, bait, the collection journal, quests and the day log
// all live here; rendering never invents its own copy of the truth.

import { DAY, WEATHERS, phaseAt } from './config.js';
import { BAITS, GEAR, QUEST_POOL, SPECIES } from './species.js';
import { makeRng } from './random.js';

export function createState(seed) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    mode: 'title',        // title | play | paused | dayend
    overlay: null,        // null | 'shop' | 'log' | 'help'
    day: 1,
    hour: DAY.startHour + 11.5, // Day 1 opens at 17:30: dusk, the best fishing, is minutes away.
    weather: 'clear',
    coins: 60,
    totalEarned: 0,
    gear: { rod: 0, reel: 0, line: 0, lantern: 0 },
    bait: 'worm',
    baitStock: { worm: 24, shrimp: 6, glowgrub: 2, starpaste: 0 },
    // The loop: idle -> charging -> casting -> waiting -> bite -> fight -> caught
    loop: 'idle',
    aimX: 820,
    charge: 0,
    chargeDir: 1,
    bobber: null,         // {x, y, vx, vy, landed, sink}
    biteTimer: 0,
    biteWindow: 0,
    nibbles: 0,
    fight: null,          // see fishing.js startFight
    lastCatch: null,
    catchCardT: 0,
    message: '',
    messageT: 0,
    streak: 0,
    bestStreak: 0,
    casts: 0,
    landed: 0,
    escaped: 0,
    snapped: 0,
    perfectHooks: 0,
    dayLog: [],           // catches landed today, in order
    dayValue: 0,
    journal: {},          // speciesId -> {count, bestCm, shiny}
    quests: [],
    time: 0,              // scene clock for animation
    shot: null,           // screenshot scene name, when staged
    tutorialStep: 0,
    flash: 0,
  };
  rollWeather(state, true);
  rollQuests(state);
  return state;
}

export function phase(state) { return phaseAt(state.hour); }
export function weather(state) { return WEATHERS[state.weather]; }

export function gearTier(state, key) {
  return GEAR[key].tiers[state.gear[key]];
}

export function rollWeather(state, firstDay = false) {
  // Rain and fog are gifts (rarer fish), so they are uncommon but not rare.
  state.weather = firstDay
    ? 'breeze'
    : state.rng.weighted([[46, 'clear'], [26, 'breeze'], [17, 'rain'], [11, 'fog']]);
  return state.weather;
}

export function rollQuests(state) {
  const pool = [...QUEST_POOL];
  state.quests = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const idx = Math.floor(state.rng.next() * pool.length);
    const q = pool.splice(idx, 1)[0];
    state.quests.push({ ...q, progress: 0, done: false, paid: false });
  }
}

// Feed a landed catch into quests; returns quests completed by this catch.
export function advanceQuests(state, record) {
  const completed = [];
  const distinctToday = new Set(state.dayLog.map((c) => c.species.id)).size;
  for (const q of state.quests) {
    if (q.done) continue;
    if (q.distinct) q.progress = distinctToday;
    else if (q.value) q.progress = state.dayValue;
    else if (q.match && q.match(record)) {
      q.progress = q.id === 'streak4' ? Math.max(q.progress, record.streak) : q.progress + 1;
    }
    if (q.progress >= q.goal) {
      q.done = true;
      if (!q.paid) {
        q.paid = true;
        state.coins += q.bonus;
        state.totalEarned += q.bonus;
        state.dayValue += q.bonus;
      }
      completed.push(q);
    }
  }
  return completed;
}

export function recordCatch(state, record) {
  state.dayLog.push(record);
  state.dayValue += record.value;
  state.coins += record.value;
  state.totalEarned += record.value;
  state.landed += 1;
  const entry = state.journal[record.species.id] ?? { count: 0, bestCm: 0, shiny: false };
  entry.count += 1;
  entry.bestCm = Math.max(entry.bestCm, record.cm);
  entry.shiny = entry.shiny || record.shiny;
  state.journal[record.species.id] = entry;
  return advanceQuests(state, record);
}

export function journalProgress(state) {
  return { seen: Object.keys(state.journal).length, total: SPECIES.length };
}

// Spend the clock. Returns true when the day is over (past 22:00) so the
// caller can raise the day-end log & shop.
export function advanceClock(state, minutes) {
  state.hour += minutes / 60;
  if (state.hour >= DAY.endHour) {
    state.hour = DAY.endHour;
    return true;
  }
  return false;
}

export function startNextDay(state) {
  state.day += 1;
  state.hour = DAY.startHour;
  state.dayLog = [];
  state.dayValue = 0;
  state.streak = 0;
  state.loop = 'idle';
  state.bobber = null;
  state.fight = null;
  state.lastCatch = null;
  rollWeather(state);
  rollQuests(state);
  // A kindness: never start a day unable to fish at all.
  if (totalBait(state) === 0) state.baitStock.worm += 10;
  if (state.baitStock[state.bait] <= 0) {
    state.bait = Object.keys(BAITS).find((b) => state.baitStock[b] > 0) ?? 'worm';
  }
}

export function totalBait(state) {
  return Object.values(state.baitStock).reduce((a, b) => a + b, 0);
}

export function clockLabel(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function say(state, text, seconds = 2.6) {
  state.message = text;
  state.messageT = seconds;
}
