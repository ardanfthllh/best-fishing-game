// Lantern Tide — layout constants and the day-cycle palette system.
//
// The scene is drawn in a fixed 1280x800 logical space and letterboxed to
// whatever the window is, so a cast feels the same on every monitor and the
// screenshot scenes frame identically everywhere.

export const VIEW = { w: 1280, h: 800 };
export const HORIZON_Y = 452;          // where sky meets water
export const PIER = { x: 0, deckY: 560, endX: 330 }; // wooden pier, left side
export const ANGLER = { x: 252, feetY: 560 };
export const ROD_TIP = { x: 356, y: 452 };           // resting rod tip
export const WATER = { nearX: 400, farX: 1210 };     // castable band

// One fishing day runs 06:00 -> 22:00. Every cast costs time, so choosing
// *when* to fish for a dusk-only species is a real decision, not flavour.
export const DAY = { startHour: 6, endHour: 22, castMinutes: 18, fightMinutes: 7 };

export const PHASES = [
  { id: 'dawn',  label: 'Dawn',  from: 6,  to: 9 },
  { id: 'day',   label: 'Day',   from: 9,  to: 16.5 },
  { id: 'dusk',  label: 'Dusk',  from: 16.5, to: 19.5 },
  { id: 'night', label: 'Night', from: 19.5, to: 22.01 },
];

export function phaseAt(hour) {
  for (const p of PHASES) if (hour >= p.from && hour < p.to) return p.id;
  return 'night';
}

// Keyframed sky/water palettes. The renderer interpolates between the two
// nearest keyframes, so dawn melts into day and dusk into lantern-lit night
// with no visible seams. Weather then greys/desaturates on top.
export const SKY_KEYS = [
  { hour: 6,    top: '#2e3a67', mid: '#7a6a9e', low: '#f2a56b', sun: '#ffd9a0', waterTop: '#4a5f8a', waterDeep: '#1d2c4e', glow: '#ffb877' },
  { hour: 8,    top: '#3d6fb4', mid: '#7fb2dd', low: '#cfe8f2', sun: '#fff3c4', waterTop: '#3f7fa8', waterDeep: '#17425f', glow: '#ffe9b0' },
  { hour: 13,   top: '#2f6fc2', mid: '#6db3e8', low: '#d8f0f7', sun: '#fff8d6', waterTop: '#2e86b8', waterDeep: '#124a6e', glow: '#fff2bb' },
  { hour: 16.5, top: '#3a5a9e', mid: '#8d7bb8', low: '#f7c873', sun: '#ffdf9e', waterTop: '#3d6d9e', waterDeep: '#173a5e', glow: '#ffc98a' },
  { hour: 18.6, top: '#2b2a5e', mid: '#8a4a7d', low: '#ff8c5a', sun: '#ffb36b', waterTop: '#4a4a86', waterDeep: '#1a1e46', glow: '#ff9e66' },
  { hour: 20,   top: '#0d1233', mid: '#232a5e', low: '#4a3a72', sun: '#e8ecff', waterTop: '#232c5e', waterDeep: '#0a0f2e', glow: '#ffd28a' },
  { hour: 22,   top: '#080d28', mid: '#1a2150', low: '#33295e', sun: '#dfe6ff', waterTop: '#1a2350', waterDeep: '#070b24', glow: '#ffc978' },
];

export const WEATHERS = {
  clear: { id: 'clear', label: 'Clear', icon: 'sun', biteBonus: 0, rareBonus: 0 },
  breeze: { id: 'breeze', label: 'Sea breeze', icon: 'wind', biteBonus: 0.08, rareBonus: 0.1 },
  rain: { id: 'rain', label: 'Rain', icon: 'rain', biteBonus: 0.18, rareBonus: 0.35 },
  fog: { id: 'fog', label: 'Fog', icon: 'fog', biteBonus: 0.05, rareBonus: 0.55 },
};

export const RARITY = {
  common:    { label: 'Common',    color: '#b8c7d9', stars: 1, weight: 100 },
  uncommon:  { label: 'Uncommon',  color: '#7fd08c', stars: 2, weight: 46 },
  rare:      { label: 'Rare',      color: '#5ab0ff', stars: 3, weight: 11 },
  epic:      { label: 'Epic',      color: '#c07dff', stars: 4, weight: 3.2 },
  legendary: { label: 'Legendary', color: '#ffb84d', stars: 5, weight: 0.8 },
};

export const ZONES = [
  { id: 'near', label: 'Shallows', x0: 400, x1: 640 },
  { id: 'mid', label: 'The shelf', x0: 640, x1: 920 },
  { id: 'far', label: 'Deep water', x0: 920, x1: 1210 },
];

export function zoneAt(x) {
  for (const z of ZONES) if (x >= z.x0 && x < z.x1) return z.id;
  return x < ZONES[0].x0 ? 'near' : 'far';
}

// Tuning for the cast -> bite -> fight loop. Kept in one place so the bot
// play-test and the human game share exactly the same numbers; the values
// below survived two bot-driven balance passes (see GATE.md).
export const TUNING = {
  chargeSeconds: 1.15,       // hold time to full power (then it ping-pongs)
  perfectBand: 0.07,         // power window that counts as a perfect cast
  biteWaitMin: 1.6,
  biteWaitMax: 5.5,
  hookWindow: 0.85,          // seconds to react when the bobber dives
  perfectHookWindow: 0.28,   // react this fast for a perfect hook
  tensionSnap: 100,
  tensionSafe: 62,           // above this the line sings; below, you gain
  reelRate: 46,              // px/s of line recovered while holding
  runRate: 58,               // px/s a surging fish steals back
  shinyChance: 0.02,
  comboStep: 0.08,           // +8% value per streak step, capped
  comboCap: 5,
};
