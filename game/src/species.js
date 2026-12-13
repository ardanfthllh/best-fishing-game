// The fish of Lantern Tide: sixteen original species, each with a home zone,
// a favourite hour, weather it loves, a bait it cannot resist, and a fight
// personality. The catch table is a weighted draw over all of those at once,
// so *where, when and with what* you cast genuinely changes what bites.

export const SPECIES = [
  // id, name, rarity, zone, phases, weather love, bait love, cm range, base coins,
  // fight 0..1, pattern, body/fin/belly colours, one-line journal flavour
  { id: 'sprat', name: 'Silver Sprat', rarity: 'common', zone: 'near', phases: ['dawn', 'day', 'dusk'], weather: null, bait: 'worm', cm: [9, 18], value: 6, fight: 0.12, pattern: 'steady', colors: ['#c9d6e2', '#8fa8bd', '#eef4f8'], note: 'Travels in glittering schools under the pier.' },
  { id: 'mullet', name: 'Harbour Mullet', rarity: 'common', zone: 'near', phases: ['day', 'dusk'], weather: null, bait: 'worm', cm: [22, 41], value: 11, fight: 0.28, pattern: 'darter', colors: ['#9db3a8', '#5f7a6c', '#dfe8dd'], note: 'Jumps for no reason anyone has proven.' },
  { id: 'perch', name: 'Amber Perch', rarity: 'common', zone: 'mid', phases: ['dawn', 'day'], weather: 'breeze', bait: 'worm', cm: [18, 34], value: 14, fight: 0.34, pattern: 'steady', colors: ['#d9a05b', '#a86f35', '#f4dfba'], note: 'Stripes like late light through blinds.' },
  { id: 'dab', name: 'Pebble Dab', rarity: 'common', zone: 'near', phases: ['day', 'night'], weather: null, bait: 'shrimp', cm: [16, 30], value: 13, fight: 0.2, pattern: 'tank', colors: ['#a08b6d', '#6e5c44', '#cfc0a4'], note: 'A flat liar pretending to be the seabed.' },
  { id: 'mackerel', name: 'Comet Mackerel', rarity: 'uncommon', zone: 'mid', phases: ['dawn', 'dusk'], weather: 'breeze', bait: 'shrimp', cm: [28, 52], value: 26, fight: 0.55, pattern: 'darter', colors: ['#3f7fae', '#274f73', '#d7ecf5'], note: 'All engine. Hooks itself at speed.' },
  { id: 'bream', name: 'Copper Bream', rarity: 'uncommon', zone: 'mid', phases: ['day', 'dusk'], weather: null, bait: 'worm', cm: [26, 48], value: 30, fight: 0.48, pattern: 'tank', colors: ['#c47b4a', '#8a4f2c', '#f0d2ae'], note: 'Fights like a door in a storm.' },
  { id: 'gurnard', name: 'Lantern Gurnard', rarity: 'uncommon', zone: 'far', phases: ['dusk', 'night'], weather: 'fog', bait: 'glowgrub', cm: [24, 44], value: 38, fight: 0.5, pattern: 'steady', colors: ['#b85c48', '#7d3a2e', '#f2c9a8'], note: 'Fans glowing wings when it is annoyed. It is often annoyed.' },
  { id: 'bass', name: 'Dusk Bass', rarity: 'uncommon', zone: 'mid', phases: ['dusk'], weather: 'rain', bait: 'shrimp', cm: [34, 66], value: 44, fight: 0.66, pattern: 'jumper', colors: ['#5d7d8c', '#38525f', '#d9e6e2'], note: 'Only clocks in for the last light.' },
  { id: 'eel', name: 'Velvet Eel', rarity: 'rare', zone: 'far', phases: ['night'], weather: 'rain', bait: 'glowgrub', cm: [55, 110], value: 72, fight: 0.7, pattern: 'darter', colors: ['#4a4468', '#2c2847', '#8d84b8'], note: 'Ties itself, the line, and your plans in knots.' },
  { id: 'koi', name: 'Ember Koi', rarity: 'rare', zone: 'near', phases: ['dawn', 'dusk'], weather: 'clear', bait: 'starpaste', cm: [30, 58], value: 85, fight: 0.52, pattern: 'jumper', colors: ['#e86a3c', '#b8431f', '#ffe3c2'], note: 'An escaped garden ember, still warm.' },
  { id: 'stargazer', name: 'Stargazer', rarity: 'rare', zone: 'far', phases: ['night'], weather: 'clear', bait: 'glowgrub', cm: [28, 50], value: 96, fight: 0.62, pattern: 'tank', colors: ['#6a5a8e', '#423a63', '#c9bfe8'], note: 'Buried to the eyes, watching the sky it named itself for.' },
  { id: 'pike', name: 'Glass Pike', rarity: 'rare', zone: 'mid', phases: ['dawn', 'day'], weather: 'fog', bait: 'shrimp', cm: [48, 92], value: 104, fight: 0.82, pattern: 'darter', colors: ['#a8c8c0', '#5f8a80', '#eef7f2'], note: 'You see the teeth a half-second before the rest.' },
  { id: 'moonfish', name: 'Moonfish', rarity: 'epic', zone: 'far', phases: ['night'], weather: 'clear', bait: 'starpaste', cm: [40, 74], value: 210, fight: 0.78, pattern: 'jumper', colors: ['#d8dcf2', '#8d94c4', '#ffffff'], note: 'Round, silver, and quietly judging the moon back.' },
  { id: 'stormray', name: 'Storm Ray', rarity: 'epic', zone: 'far', phases: ['dusk', 'night'], weather: 'rain', bait: 'shrimp', cm: [70, 130], value: 260, fight: 0.9, pattern: 'tank', colors: ['#54627e', '#333f57', '#aebad2'], note: 'A kite that decided the sea was better.' },
  { id: 'goldfin', name: 'Goldfin Marlin', rarity: 'epic', zone: 'far', phases: ['day', 'dusk'], weather: 'breeze', bait: 'starpaste', cm: [90, 170], value: 340, fight: 0.95, pattern: 'jumper', colors: ['#3a6ea8', '#22486e', '#f4d98a'], note: 'The bill is ceremonial. The speed is not.' },
  { id: 'oldlight', name: 'Old Light', rarity: 'legendary', zone: 'far', phases: ['dusk', 'night'], weather: 'fog', bait: 'glowgrub', cm: [80, 140], value: 900, fight: 1.0, pattern: 'darter', colors: ['#f2c14e', '#b8832a', '#fff3cf'], note: 'The pier lantern, reflected, grew fins. Or so the log insists.' },
];

export const BAITS = {
  worm:      { id: 'worm', label: 'Garden worm', price: 2, blurb: 'Honest. Everything nibbles.' },
  shrimp:    { id: 'shrimp', label: 'Brine shrimp', price: 6, blurb: 'Predators notice.' },
  glowgrub:  { id: 'glowgrub', label: 'Glow grub', price: 12, blurb: 'For the dark-water oddities.' },
  starpaste: { id: 'starpaste', label: 'Star paste', price: 22, blurb: 'Smells like a clear night. Rare fish agree.' },
};

// Gear ladders. Each rung is a real mechanical change, not a number going up
// for its own sake: the rod widens the perfect-cast band, the line raises the
// tension you may hold, the lantern pulls rare night fish toward your light.
export const GEAR = {
  rod: {
    label: 'Rod', icon: 'rod',
    tiers: [
      { name: 'Bamboo cane', price: 0, perfect: 0.07, power: 1.0 },
      { name: 'Cork & carbon', price: 120, perfect: 0.1, power: 1.08 },
      { name: 'Tideglass rod', price: 340, perfect: 0.14, power: 1.16 },
      { name: 'Last Light rod', price: 850, perfect: 0.19, power: 1.25 },
    ],
  },
  reel: {
    label: 'Reel', icon: 'reel',
    tiers: [
      { name: 'Tin reel', price: 0, rate: 1.0 },
      { name: 'Brass spinner', price: 110, rate: 1.22 },
      { name: 'Harbour winch', price: 320, rate: 1.45 },
      { name: 'Silent tide reel', price: 780, rate: 1.7 },
    ],
  },
  line: {
    label: 'Line', icon: 'line',
    tiers: [
      { name: 'Twine', price: 0, strength: 1.0 },
      { name: 'Braided silk', price: 100, strength: 1.3 },
      { name: 'Spiderwire', price: 300, strength: 1.65 },
      { name: 'Moonthread', price: 720, strength: 2.1 },
    ],
  },
  lantern: {
    label: 'Lantern', icon: 'lantern',
    tiers: [
      { name: 'Candle jar', price: 0, rare: 0, radius: 90 },
      { name: 'Oil lantern', price: 90, rare: 0.25, radius: 140 },
      { name: 'Storm lantern', price: 260, rare: 0.55, radius: 200 },
      { name: 'The Last Light', price: 640, rare: 1.0, radius: 280 },
    ],
  },
};

// Daily quests: three drawn each morning from this pool. They steer you to
// fish hours and zones you would otherwise skip, which is where the rare
// species live.
export const QUEST_POOL = [
  { id: 'dusk3', text: 'Land 3 fish at dusk', goal: 3, bonus: 60, match: (c) => c.phase === 'dusk' },
  { id: 'night2', text: 'Land 2 fish after dark', goal: 2, bonus: 70, match: (c) => c.phase === 'night' },
  { id: 'far3', text: 'Land 3 fish in deep water', goal: 3, bonus: 65, match: (c) => c.zone === 'far' },
  { id: 'rare1', text: 'Land a rare-or-better fish', goal: 1, bonus: 120, match: (c) => ['rare', 'epic', 'legendary'].includes(c.species.rarity) },
  { id: 'species4', text: 'Catch 4 different species', goal: 4, bonus: 80, match: null, distinct: true },
  { id: 'big50', text: 'Land a fish over 50 cm', goal: 1, bonus: 75, match: (c) => c.cm > 50 },
  { id: 'perfect2', text: 'Hook 2 fish perfectly', goal: 2, bonus: 70, match: (c) => c.perfectHook },
  { id: 'value300', text: 'Earn 300 coins in a day', goal: 300, bonus: 90, match: null, value: true },
  { id: 'streak4', text: 'Build a streak of 4', goal: 4, bonus: 85, match: (c) => c.streak >= 4 },
  { id: 'dawn2', text: 'Land 2 fish at dawn', goal: 2, bonus: 55, match: (c) => c.phase === 'dawn' },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) ?? SPECIES[0];
}
