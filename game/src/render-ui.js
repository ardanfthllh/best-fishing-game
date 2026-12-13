// Interface layer: HUD, aim/power meters, the fight gauges, catch card,
// title, shop, journal log and the end-of-day reckoning. Panels share one
// visual language — deep navy, lantern gold, Georgia headings — and every
// clickable thing is declared in buttonsFor() so input and drawing can
// never disagree about where a button is.

import { PHASES, RARITY, TUNING, VIEW, WEATHERS, ZONES, zoneAt } from './config.js';
import { BAITS, GEAR, SPECIES } from './species.js';
import { clockLabel, gearTier, journalProgress, phase } from './state.js';
import { powerForAim } from './fishing.js';
import { drawFish } from './render-scene.js';
import { clamp, lerp } from './random.js';

const INK = '#f2ead8';
const DIM = '#a9b4cc';
const GOLD = '#ffcf7a';
const PANEL = 'rgba(13,18,42,0.92)';
const PANEL_EDGE = 'rgba(255,207,122,0.45)';

export function panel(ctx, x, y, w, h, r = 16) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 16, color = INK, font = 'Georgia, serif', weight = 400, align = 'left', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function coinIcon(ctx, x, y, r = 9) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  g.addColorStop(0, '#ffe9ae');
  g.addColorStop(1, '#d99a2b');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86f14';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, 'c', x, y + 0.5, { size: r * 1.15, color: '#7d5410', weight: 700, align: 'center' });
}

export function buttonsFor(state) {
  const buttons = [];
  if (state.mode === 'title') {
    buttons.push({ id: 'start', x: 490, y: 596, w: 300, h: 58 });
    return buttons;
  }
  // HUD buttons are always live during play.
  buttons.push({ id: 'open-shop', x: 1052, y: 16, w: 64, h: 40 });
  buttons.push({ id: 'open-log', x: 1124, y: 16, w: 64, h: 40 });
  buttons.push({ id: 'open-help', x: 1196, y: 16, w: 64, h: 40 });
  Object.keys(BAITS).forEach((b, i) => {
    buttons.push({ id: `bait:${b}`, x: 24 + i * 128, y: VIEW.h - 58, w: 118, h: 42 });
  });
  if (state.overlay === 'shop' || state.mode === 'dayend') {
    shopButtons(state, buttons);
  }
  if (state.overlay) buttons.push({ id: 'close-overlay', x: 1136, y: 84, w: 44, h: 44 });
  if (state.mode === 'dayend') {
    buttons.push({ id: 'next-day', x: 500, y: 706, w: 280, h: 52 });
  }
  return buttons;
}

function shopButtons(state, buttons) {
  Object.keys(GEAR).forEach((key, i) => {
    buttons.push({ id: `buy-gear:${key}`, x: 700, y: 196 + i * 78, w: 452, h: 66 });
  });
  Object.keys(BAITS).forEach((b, i) => {
    buttons.push({ id: `buy-bait:${b}`, x: 700 + (i % 2) * 232, y: 522 + Math.floor(i / 2) * 66, w: 220, h: 56 });
  });
}

export function drawUI(ctx, state, world) {
  if (state.mode === 'title') { drawTitle(ctx, state); return; }
  drawHud(ctx, state);
  if (state.mode === 'play' && !state.overlay) {
    if (state.loop === 'idle' || state.loop === 'charging') drawAim(ctx, state);
    if (state.loop === 'fight' && state.fight) drawFightGauges(ctx, state);
    if (state.loop === 'caught' && state.lastCatch) drawCatchCard(ctx, state);
    drawHint(ctx, state);
  }
  if (state.messageT > 0 && state.message) drawToast(ctx, state);
  if (state.overlay === 'shop') drawShop(ctx, state, 'The Tackle Shop');
  if (state.overlay === 'log') drawLog(ctx, state);
  if (state.overlay === 'help') drawHelp(ctx, state);
  if (state.mode === 'dayend') drawDayEnd(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx, state);
}

function drawHud(ctx, state) {
  // Top-left: day, clock, phase, weather.
  panel(ctx, 16, 14, 430, 64, 14);
  text(ctx, `Day ${state.day}`, 36, 38, { size: 24, weight: 700 });
  text(ctx, clockLabel(state.hour), 128, 38, { size: 24, color: GOLD, weight: 700 });
  const ph = PHASES.find((p) => p.id === phase(state));
  text(ctx, ph.label, 214, 38, { size: 17, color: DIM });
  text(ctx, WEATHERS[state.weather].label, 36, 64, { size: 14, color: DIM, font: 'system-ui, sans-serif' });
  // Day progress arc: 06:00 -> 22:00.
  const t = clamp((state.hour - 6) / 16, 0, 1);
  ctx.strokeStyle = 'rgba(255,207,122,0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(398, 46, 20, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.beginPath(); ctx.arc(398, 46, 20, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * t)); ctx.stroke();

  // Top-centre: coins, day value, streak.
  panel(ctx, 466, 14, 330, 64, 14);
  coinIcon(ctx, 496, 38, 11);
  text(ctx, `${state.coins}`, 516, 38, { size: 25, weight: 700 });
  text(ctx, `today +${state.dayValue}`, 516, 64, { size: 14, color: DIM, font: 'system-ui, sans-serif' });
  if (state.streak >= 2) {
    text(ctx, `streak ×${state.streak}`, 700, 38, { size: 20, color: '#ffb84d', weight: 700, align: 'center' });
    text(ctx, `+${Math.round(Math.min(state.streak, TUNING.comboCap) * TUNING.comboStep * 100)}% value`, 700, 64, { size: 13, color: DIM, align: 'center', font: 'system-ui, sans-serif' });
  } else {
    text(ctx, `${state.landed} landed`, 700, 38, { size: 18, color: DIM, align: 'center' });
    text(ctx, `${journalProgress(state).seen}/${SPECIES.length} species`, 700, 64, { size: 13, color: DIM, align: 'center', font: 'system-ui, sans-serif' });
  }

  // Top-right buttons.
  for (const [id, label, key] of [['open-shop', 'Shop', 'B'], ['open-log', 'Log', 'L'], ['open-help', 'Help', 'H']]) {
    const b = buttonsFor(state).find((x) => x.id === id);
    const active = state.overlay === id.slice(5);
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = active ? 'rgba(255,207,122,0.9)' : PANEL;
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, label, b.x + b.w / 2, b.y + 15, { size: 15, weight: 700, align: 'center', color: active ? '#2a1e08' : INK });
    text(ctx, key, b.x + b.w / 2, b.y + 31, { size: 10, align: 'center', color: active ? '#5d4510' : DIM, font: 'system-ui, sans-serif' });
  }

  drawBaitBar(ctx, state);
  drawQuests(ctx, state);
}

function drawBaitBar(ctx, state) {
  Object.entries(BAITS).forEach(([id, bait], i) => {
    const x = 24 + i * 128;
    const y = VIEW.h - 58;
    const selected = state.bait === id;
    const stock = state.baitStock[id];
    ctx.beginPath(); ctx.roundRect(x, y, 118, 42, 10);
    ctx.fillStyle = selected ? 'rgba(255,207,122,0.92)' : 'rgba(13,18,42,0.78)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffe9ae' : PANEL_EDGE;
    ctx.lineWidth = selected ? 2.2 : 1.3;
    ctx.stroke();
    text(ctx, `${i + 1} ${bait.label}`, x + 10, y + 14, { size: 13.5, weight: 700, color: selected ? '#2a1e08' : INK, font: 'system-ui, sans-serif' });
    text(ctx, stock > 0 ? `× ${stock}` : 'empty — shop (B)', x + 10, y + 31, { size: 12, color: selected ? '#5d4510' : (stock > 0 ? DIM : '#ff9a8a'), font: 'system-ui, sans-serif' });
  });
}

// The errand board: three small jobs that quietly teach the species table.
function drawQuests(ctx, state) {
  if (!state.quests.length || state.overlay || state.mode === 'dayend') return;
  const w = 292;
  const x = VIEW.w - w - 16;
  const y = 92;
  panel(ctx, x, y, w, 34 + state.quests.length * 30, 12);
  text(ctx, "Today's errands", x + 16, y + 19, { size: 15, weight: 700, color: GOLD });
  state.quests.forEach((q, i) => {
    const yy = y + 46 + i * 30;
    text(ctx, q.done ? '✓' : '·', x + 16, yy, { size: 17, color: q.done ? '#7fd08c' : DIM, weight: 700 });
    text(ctx, q.text, x + 34, yy, { size: 13.5, color: q.done ? DIM : INK, font: 'system-ui, sans-serif' });
    text(ctx, `${Math.min(q.progress, q.goal)}/${q.goal}  +${q.bonus}c`, x + w - 14, yy, { size: 12.5, color: q.done ? '#7fd08c' : GOLD, align: 'right', font: 'system-ui, sans-serif' });
  });
}

function drawAim(ctx, state) {
  const aimX = clamp(state.aimX, 400, 1210);
  const zone = ZONES.find((z) => z.id === zoneAt(aimX));
  // Zone guides on the water.
  ctx.save();
  ctx.setLineDash([5, 9]);
  ctx.strokeStyle = 'rgba(255,240,210,0.28)';
  ctx.lineWidth = 1.6;
  for (const z of ZONES.slice(1)) {
    ctx.beginPath();
    ctx.moveTo(z.x0, 500);
    ctx.lineTo(z.x0 - 26, 700);
    ctx.stroke();
  }
  ctx.restore();
  // Aim marker: a lantern-gold ring where you mean to land.
  const y = lerp(648, 510, clamp((aimX - 400) / 810, 0, 1));
  const pulse = 1 + Math.sin(state.time * 4) * 0.08;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(aimX, y, 26 * pulse, 8.5 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(aimX, y, 9, 3.2, 0, 0, Math.PI * 2); ctx.stroke();
  text(ctx, zone.label, aimX, y - 26, { size: 14, color: GOLD, align: 'center', weight: 700 });

  if (state.loop === 'charging') {
    // Power meter with the perfect band marked for this aim.
    const x = 470, w = 440, yy = VIEW.h - 118;
    panel(ctx, x - 18, yy - 40, w + 36, 84, 14);
    text(ctx, 'CAST POWER — release in the gold', x + w / 2, yy - 20, { size: 14, color: DIM, align: 'center', font: 'system-ui, sans-serif', weight: 700 });
    const wanted = powerForAim(state, state.aimX);
    const band = gearTier(state, 'rod').perfect;
    ctx.beginPath(); ctx.roundRect(x, yy, w, 22, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#5ab0ff');
    grad.addColorStop(0.65, '#7fd08c');
    grad.addColorStop(1, '#ff8c5a');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(x, yy, w * state.charge, 22, 8); ctx.fill();
    // The perfect band stays visible above the fill, outlined in gold.
    ctx.fillStyle = 'rgba(255,207,122,0.45)';
    ctx.fillRect(x + (wanted - band) * w, yy, band * 2 * w, 22);
    ctx.strokeStyle = '#ffcf7a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + (wanted - band) * w, yy, band * 2 * w, 22);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + w * state.charge - 2, yy - 4, 4, 30);
  }
}

function drawFightGauges(ctx, state) {
  const f = state.fight;
  const x = 390, w = 500, y = VIEW.h - 156;
  panel(ctx, x - 20, y - 46, w + 40, 140, 16);
  const rar = RARITY[f.species.rarity];
  text(ctx, f.shiny ? `✦ Shiny ${f.species.name} ✦` : f.species.name, x + w / 2, y - 26, { size: 21, weight: 700, align: 'center', color: f.shiny ? '#ffe27a' : rar.color });
  // Tension bar with safe / singing / snap zones.
  text(ctx, 'TENSION', x, y + 2, { size: 12, color: DIM, font: 'system-ui, sans-serif', weight: 700 });
  const bx = x + 92, bw = w - 92;
  ctx.beginPath(); ctx.roundRect(bx, y - 8, bw, 20, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  ctx.fillStyle = 'rgba(127,208,140,0.5)';
  ctx.fillRect(bx, y - 8, bw * (TUNING.tensionSafe / 100), 20);
  ctx.fillStyle = 'rgba(255,184,77,0.55)';
  ctx.fillRect(bx + bw * (TUNING.tensionSafe / 100), y - 8, bw * ((86 - TUNING.tensionSafe) / 100), 20);
  ctx.fillStyle = 'rgba(255,92,72,0.65)';
  ctx.fillRect(bx + bw * 0.86, y - 8, bw * 0.14, 20);
  const tx = bx + bw * clamp(f.tension / 100, 0, 1);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(tx, y - 14); ctx.lineTo(tx - 7, y - 26); ctx.lineTo(tx + 7, y - 26);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(tx - 2, y - 10, 4, 24);
  // Fish stamina + line remaining.
  text(ctx, 'FISH', x, y + 34, { size: 12, color: DIM, font: 'system-ui, sans-serif', weight: 700 });
  ctx.beginPath(); ctx.roundRect(bx, y + 25, bw, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  ctx.fillStyle = '#5ab0ff';
  ctx.beginPath(); ctx.roundRect(bx, y + 25, bw * f.stamina, 13, 6); ctx.fill();
  text(ctx, 'LINE OUT', x, y + 60, { size: 12, color: DIM, font: 'system-ui, sans-serif', weight: 700 });
  ctx.beginPath(); ctx.roundRect(bx, y + 51, bw, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.roundRect(bx, y + 51, bw * clamp(f.dist / f.maxDist, 0, 1), 13, 6); ctx.fill();
  text(ctx, f.surging ? 'IT RUNS — ease off!' : 'Hold mouse / SPACE to reel', x + w / 2, y + 84, {
    size: 16, align: 'center', weight: 700,
    color: f.surging ? '#ff9a8a' : '#7fd08c', font: 'system-ui, sans-serif',
  });
}

function drawCatchCard(ctx, state) {
  const c = state.lastCatch;
  const t = clamp(state.catchCardT / 0.45, 0, 1);
  const scale = 0.86 + 0.14 * (1 - Math.pow(1 - t, 3));
  const w = 560, h = 400;
  ctx.save();
  ctx.translate(VIEW.w / 2, 372);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);
  panel(ctx, 0, 0, w, h, 22);
  const rar = RARITY[c.species.rarity];
  ctx.strokeStyle = c.shiny ? '#ffe27a' : rar.color;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(6, 6, w - 12, h - 12, 18); ctx.stroke();
  text(ctx, c.isNew ? 'NEW SPECIES!' : c.isRecord ? 'NEW RECORD!' : 'LANDED', w / 2, 42, { size: 17, color: GOLD, align: 'center', weight: 700, font: 'system-ui, sans-serif' });
  // The fish, big and proud, gently swimming in place.
  const swim = Math.sin(state.time * 3.2) * 0.35;
  drawFish(ctx, w / 2, 148, clamp(120 + c.cm * 1.5, 150, 330), c.species.colors, { shiny: c.shiny, swing: swim });
  text(ctx, c.shiny ? `✦ Shiny ${c.species.name} ✦` : c.species.name, w / 2, 238, { size: 34, weight: 700, align: 'center', color: c.shiny ? '#ffe27a' : INK });
  text(ctx, `${'★'.repeat(rar.stars)}${'☆'.repeat(5 - rar.stars)}  ${rar.label}`, w / 2, 270, { size: 16, color: rar.color, align: 'center', font: 'system-ui, sans-serif', weight: 700 });
  text(ctx, `${c.cm} cm · ${c.kg.toFixed(1)} kg${c.perfectHook ? ' · perfect hook' : ''}${c.perfectCast ? ' · perfect cast' : ''}`, w / 2, 298, { size: 16, color: DIM, align: 'center', font: 'system-ui, sans-serif' });
  coinIcon(ctx, w / 2 - 58, 336, 13);
  text(ctx, `+${c.value} coins`, w / 2 - 38, 336, { size: 26, weight: 700, color: GOLD });
  text(ctx, `streak ×${c.streak} · today ${state.dayValue}c · click to cast again`, w / 2, 372, { size: 14, color: DIM, align: 'center', font: 'system-ui, sans-serif' });
  ctx.restore();
}

function drawHint(ctx, state) {
  const hints = [
    'Move the mouse to aim at a fish shadow. Hold mouse / SPACE to charge, release in the gold.',
    'Wait for the bobber to dive — then click fast! A perfect hook tires the fish.',
    'Hold to reel while it rests. When it runs, let go or the line snaps.',
    'B shop · L log · 1–4 bait · M mute · P pause. Dusk and night hide the rare ones.',
  ];
  const hint = hints[Math.min(state.tutorialStep, hints.length - 1)];
  if (state.loop === 'caught' || state.loop === 'fight' || state.loop === 'charging') return;
  const w = ctx.measureText(hint).width;
  panel(ctx, VIEW.w / 2 - 380, VIEW.h - 104, 760, 34, 17);
  text(ctx, hint, VIEW.w / 2, VIEW.h - 87, { size: 14.5, color: INK, align: 'center', font: 'system-ui, sans-serif' });
  void w;
}

function drawToast(ctx, state) {
  const a = clamp(state.messageT / 0.5, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  panel(ctx, VIEW.w / 2 - 310, 96, 620, 44, 22);
  text(ctx, state.message, VIEW.w / 2, 118, { size: 18, align: 'center', weight: 700 });
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,8,24,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'LANTERN TIDE', VIEW.w / 2, 196, { size: 92, weight: 700, align: 'center', color: '#ffe9ae' });
  text(ctx, '— The Last Light Pier —', VIEW.w / 2, 262, { size: 30, align: 'center', color: GOLD });
  panel(ctx, 340, 308, 600, 252, 18);
  const lines = [
    'Fish the pier from dawn to lantern-light. Aim at the shadows,',
    'cast in the gold, strike when the bobber dives, and play the',
    'tension meter like an instrument — ease off when it runs.',
    '',
    'Sixteen species keep their own hours: dusk bass, fog pike,',
    'rain eels, and one old light that may not be a fish at all.',
    'Sell the day, upgrade the tackle, fill the journal.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW.w / 2, 348 + i * 27, { size: 17.5, align: 'center', color: i === 3 ? INK : DIM, font: 'system-ui, sans-serif' });
  });
  const b = buttonsFor(state)[0];
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14);
  const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  grad.addColorStop(0, '#ffd98a');
  grad.addColorStop(1, '#e8a83c');
  ctx.fillStyle = grad;
  ctx.fill();
  text(ctx, 'Cast off  →', VIEW.w / 2, b.y + b.h / 2, { size: 24, weight: 700, align: 'center', color: '#2a1e08' });
  text(ctx, `mouse + keyboard · seed ${state.seed} · M mute`, VIEW.w / 2, 692, { size: 14, color: DIM, align: 'center', font: 'system-ui, sans-serif' });
}

function drawShopRows(ctx, state) {
  text(ctx, 'TACKLE', 700, 172, { size: 15, color: GOLD, weight: 700, font: 'system-ui, sans-serif' });
  Object.entries(GEAR).forEach(([key, gear], i) => {
    const y = 196 + i * 78;
    const tier = state.gear[key];
    const current = gear.tiers[tier];
    const next = gear.tiers[tier + 1];
    ctx.beginPath(); ctx.roundRect(700, y, 452, 66, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,122,0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, gear.label, 720, y + 20, { size: 14, color: DIM, font: 'system-ui, sans-serif', weight: 700 });
    text(ctx, current.name, 720, y + 44, { size: 19, weight: 700 });
    text(ctx, '●'.repeat(tier + 1) + '○'.repeat(gear.tiers.length - tier - 1), 880, y + 20, { size: 13, color: GOLD, font: 'system-ui, sans-serif' });
    if (next) {
      const afford = state.coins >= next.price;
      text(ctx, `→ ${next.name}`, 880, y + 44, { size: 16, color: afford ? INK : DIM });
      coinIcon(ctx, 1052, y + 33, 10);
      text(ctx, `${next.price}`, 1068, y + 33, { size: 19, weight: 700, color: afford ? GOLD : '#ff9a8a' });
    } else {
      text(ctx, 'finest there is', 1020, y + 33, { size: 15, color: GOLD, align: 'center' });
    }
  });
  text(ctx, 'BAIT  (click buys ×5)', 700, 502, { size: 15, color: GOLD, weight: 700, font: 'system-ui, sans-serif' });
  Object.entries(BAITS).forEach(([id, bait], i) => {
    const x = 700 + (i % 2) * 232;
    const y = 522 + Math.floor(i / 2) * 66;
    ctx.beginPath(); ctx.roundRect(x, y, 220, 56, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,207,122,0.25)';
    ctx.stroke();
    text(ctx, bait.label, x + 14, y + 18, { size: 15.5, weight: 700, font: 'system-ui, sans-serif' });
    text(ctx, `stock ×${state.baitStock[id]}`, x + 14, y + 39, { size: 12.5, color: DIM, font: 'system-ui, sans-serif' });
    coinIcon(ctx, x + 158, y + 28, 9);
    text(ctx, `${bait.price * 5}`, x + 172, y + 28, { size: 16, weight: 700, color: state.coins >= bait.price * 5 ? GOLD : '#ff9a8a' });
  });
}

function drawShop(ctx, state, title) {
  ctx.fillStyle = 'rgba(5,7,20,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 96, 74, 1088, 648, 20);
  text(ctx, title, 140, 122, { size: 36, weight: 700, color: '#ffe9ae' });
  coinIcon(ctx, 150, 162, 11);
  text(ctx, `${state.coins} coins`, 170, 162, { size: 20, weight: 700, color: GOLD });
  // Left column explains what the gear actually does.
  const notes = [
    ['Rod', 'Widens the perfect-cast gold band.'],
    ['Reel', 'Recovers line faster in a fight.'],
    ['Line', 'Holds more tension before snapping.'],
    ['Lantern', 'Rare dusk & night fish drift to light.'],
    ['', ''],
    ['Bait', 'Each species has a weakness.'],
    ['', 'Glow grubs for the dark oddities,'],
    ['', 'star paste when the sky is clear.'],
  ];
  notes.forEach(([head, body], i) => {
    text(ctx, head, 140, 232 + i * 44, { size: 17, weight: 700, color: GOLD });
    text(ctx, body, 140, 254 + i * 44, { size: 15, color: DIM, font: 'system-ui, sans-serif' });
  });
  drawShopRows(ctx, state);
  drawClose(ctx);
}

function drawClose(ctx) {
  ctx.beginPath(); ctx.roundRect(1136, 84, 44, 44, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  text(ctx, '×', 1158, 107, { size: 26, align: 'center', weight: 700 });
}

function drawLog(ctx, state) {
  ctx.fillStyle = 'rgba(5,7,20,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 96, 74, 1088, 648, 20);
  text(ctx, 'The Pier Journal', 140, 122, { size: 36, weight: 700, color: '#ffe9ae' });
  const prog = journalProgress(state);
  text(ctx, `${prog.seen} of ${prog.total} species · ${state.landed} landed all-time · best streak ×${state.bestStreak}`, 140, 158, { size: 16, color: DIM, font: 'system-ui, sans-serif' });
  // Species grid: colour if known, silhouette + hint if not.
  SPECIES.forEach((s, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 140 + col * 262;
    const y = 196 + row * 108;
    const entry = state.journal[s.id];
    ctx.beginPath(); ctx.roundRect(x, y, 246, 94, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = entry ? RARITY[s.rarity].color : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    if (entry) {
      drawFish(ctx, x + 62, y + 38, 92, s.colors, { shiny: entry.shiny, swing: 0.2 });
      text(ctx, s.name, x + 122, y + 26, { size: 16.5, weight: 700 });
      text(ctx, `${RARITY[s.rarity].label} · ×${entry.count}`, x + 122, y + 48, { size: 13, color: RARITY[s.rarity].color, font: 'system-ui, sans-serif' });
      text(ctx, `best ${entry.bestCm} cm${entry.shiny ? ' · ✦ shiny' : ''}`, x + 122, y + 68, { size: 13, color: DIM, font: 'system-ui, sans-serif' });
    } else {
      drawFish(ctx, x + 62, y + 38, 92, ['#232a48', '#1a2040', '#2c3454'], { swing: 0.2 });
      text(ctx, '???', x + 122, y + 26, { size: 16.5, weight: 700, color: DIM });
      text(ctx, `${s.zone === 'near' ? 'shallows' : s.zone === 'mid' ? 'the shelf' : 'deep water'} · ${s.phases.join('/')}`, x + 122, y + 48, { size: 12.5, color: DIM, font: 'system-ui, sans-serif' });
      text(ctx, s.weather ? `loves ${s.weather}` : 'any weather', x + 122, y + 68, { size: 12.5, color: DIM, font: 'system-ui, sans-serif' });
    }
  });
  drawClose(ctx);
}

function drawDayEnd(ctx, state) {
  ctx.fillStyle = 'rgba(5,7,20,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 96, 60, 1088, 700, 20);
  text(ctx, `Day ${state.day} — what the tide brought`, 140, 108, { size: 34, weight: 700, color: '#ffe9ae' });
  coinIcon(ctx, 150, 146, 11);
  text(ctx, `${state.coins} coins in the tin`, 170, 146, { size: 19, weight: 700, color: GOLD });
  // Left: the day's log, every catch counted.
  text(ctx, "TODAY'S LOG", 140, 188, { size: 15, color: GOLD, weight: 700, font: 'system-ui, sans-serif' });
  const rows = state.dayLog.slice(-9);
  if (!rows.length) {
    text(ctx, 'An empty creel. The lanterns', 140, 226, { size: 16, color: DIM, font: 'system-ui, sans-serif' });
    text(ctx, 'were company enough. Mostly.', 140, 250, { size: 16, color: DIM, font: 'system-ui, sans-serif' });
  }
  rows.forEach((c, i) => {
    const y = 220 + i * 40;
    drawFish(ctx, 176, y, 58, c.species.colors, { shiny: c.shiny, swing: 0.15 });
    text(ctx, c.shiny ? `✦ ${c.species.name}` : c.species.name, 222, y - 8, { size: 16.5, weight: 700, color: c.shiny ? '#ffe27a' : INK });
    text(ctx, `${c.cm} cm · ${RARITY[c.species.rarity].label} · ${c.phase}`, 222, y + 13, { size: 12.5, color: DIM, font: 'system-ui, sans-serif' });
    text(ctx, `+${c.value}c`, 640, y, { size: 17, weight: 700, color: GOLD, align: 'right' });
  });
  if (state.dayLog.length > 9) {
    text(ctx, `…and ${state.dayLog.length - 9} more in the creel`, 140, 220 + 9 * 40, { size: 13, color: DIM, font: 'system-ui, sans-serif' });
  }
  const totalY = 596;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath(); ctx.moveTo(140, totalY - 24); ctx.lineTo(640, totalY - 24); ctx.stroke();
  text(ctx, `${state.dayLog.length} fish landed`, 140, totalY, { size: 18, color: DIM });
  text(ctx, `day worth ${state.dayValue}c`, 640, totalY, { size: 24, weight: 700, color: GOLD, align: 'right' });
  const doneQuests = state.quests.filter((q) => q.done);
  text(ctx, doneQuests.length ? `errands done: ${doneQuests.map((q) => q.text).join(' · ')}` : 'no errands finished today', 140, totalY + 34, { size: 13.5, color: DIM, font: 'system-ui, sans-serif' });
  // Right: spend it before tomorrow.
  drawShopRows(ctx, state);
  const b = buttonsFor(state).find((x) => x.id === 'next-day');
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14);
  const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  grad.addColorStop(0, '#ffd98a');
  grad.addColorStop(1, '#e8a83c');
  ctx.fillStyle = grad;
  ctx.fill();
  text(ctx, `Sleep → Day ${state.day + 1}`, b.x + b.w / 2, b.y + b.h / 2, { size: 21, weight: 700, align: 'center', color: '#2a1e08' });
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(5,7,20,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 290, 96, 700, 600, 20);
  text(ctx, 'How to fish the Last Light', 640, 146, { size: 30, weight: 700, align: 'center', color: '#ffe9ae' });
  const rows = [
    ['Aim', 'Mouse over the water. Fish shadows are real spots —'],
    ['', 'casting onto one makes bites come faster.'],
    ['Cast', 'Hold mouse / SPACE, release in the gold band'],
    ['', 'for a perfect cast (+15% value).'],
    ['Strike', 'Click the instant the bobber dives. Fast = perfect'],
    ['', 'hook: the fish starts tired (+20% value).'],
    ['Fight', 'Hold to reel, release when it runs. Red tension'],
    ['', 'snaps the line; patience lands legends.'],
    ['Hours', 'Dawn, day, dusk, night each keep different fish.'],
    ['', 'Rain and fog stir up the rare ones.'],
    ['Keys', '1–4 bait · B shop · L log · M mute · P pause'],
  ];
  rows.forEach(([head, body], i) => {
    text(ctx, head, 360, 206 + i * 38, { size: 17, weight: 700, color: GOLD });
    text(ctx, body, 470, 206 + i * 38, { size: 16.5, color: INK, font: 'system-ui, sans-serif' });
  });
  drawClose(ctx);
  void state;
}

function drawPaused(ctx, state) {
  ctx.fillStyle = 'rgba(5,7,20,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'Paused', VIEW.w / 2, 360, { size: 52, weight: 700, align: 'center', color: '#ffe9ae' });
  text(ctx, 'P or click to keep fishing', VIEW.w / 2, 412, { size: 18, color: DIM, align: 'center', font: 'system-ui, sans-serif' });
  void state;
}
