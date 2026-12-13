// The painted scene: a pier at the edge of a small harbour, drawn entirely
// with canvas paths. Sky and water palettes are keyframed by the hour and
// interpolated, so the same pier is a different painting at dawn, noon,
// dusk and lantern-lit night — which is the whole mood of Lantern Tide.

import { ANGLER, HORIZON_Y, PIER, ROD_TIP, SKY_KEYS, VIEW } from './config.js';
import { gearTier, phase } from './state.js';
import { clamp, lerp, mixHex, rgba } from './random.js';

export function paletteAt(hour) {
  let a = SKY_KEYS[0];
  let b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (hour >= SKY_KEYS[i].hour && hour <= SKY_KEYS[i + 1].hour) {
      a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break;
    }
  }
  const t = clamp((hour - a.hour) / Math.max(0.001, b.hour - a.hour), 0, 1);
  const out = {};
  for (const k of ['top', 'mid', 'low', 'sun', 'waterTop', 'waterDeep', 'glow']) {
    out[k] = mixHex(a[k], b[k], t);
  }
  return out;
}

// Sun by day, moon by night, both travelling an arc over the water.
function celestial(hour) {
  if (hour < 19.2) {
    const t = clamp((hour - 6) / 13.2, 0, 1);
    return { x: lerp(240, 1080, t), y: 400 - Math.sin(t * Math.PI) * 300, r: 34, moon: false, t };
  }
  const t = clamp((hour - 19.2) / 3.4, 0, 1);
  return { x: lerp(880, 1140, t), y: 300 - Math.sin(t * Math.PI) * 170, r: 26, moon: true, t };
}

// The rod tip moves: pulled back while charging, bowed toward a fighting
// fish. The line is drawn from here, so the bend sells the tension.
export function rodTip(state) {
  let { x, y } = ROD_TIP;
  if (state.loop === 'charging') {
    x -= state.charge * 46;
    y -= state.charge * 34;
  } else if (state.loop === 'fight' && state.fight) {
    const bend = state.fight.tension / 100;
    x += bend * 34;
    y += bend * 52;
  } else if (state.loop === 'casting') {
    x += 30; y -= 18;
  }
  return { x, y };
}

export function drawScene(ctx, state, world) {
  const pal = paletteAt(state.hour);
  const t = state.time;
  const ph = phase(state);
  const dark = ph === 'night' ? 1 : ph === 'dusk' ? 0.55 : ph === 'dawn' ? 0.3 : 0;

  drawSky(ctx, state, pal, dark);
  drawHeadland(ctx, state, pal, dark);
  drawWater(ctx, state, world, pal, dark);
  drawShadows(ctx, state, world);
  drawPier(ctx, state, pal, dark);
  drawAngler(ctx, state, dark);
  drawLineAndBobber(ctx, state, t);
  if (state.loop === 'fight' && state.fight) drawFightFish(ctx, state);
  drawParticles(ctx, world);
  if (state.weather === 'rain') drawRain(ctx, world);
  if (state.weather === 'fog') drawFog(ctx, world, dark);
  // Vignette to seat the painting.
  const vg = ctx.createRadialGradient(640, 400, 420, 640, 400, 860);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(4,6,20,${0.22 + dark * 0.18})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawSky(ctx, state, pal, dark) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  g.addColorStop(0, pal.top);
  g.addColorStop(0.55, pal.mid);
  g.addColorStop(1, pal.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, HORIZON_Y + 2);

  // Stars fade in with darkness.
  if (dark > 0.05) {
    for (const s of state._stars ?? []) {
      const a = dark * (0.45 + 0.55 * Math.abs(Math.sin(state.time * 0.8 + s.tw)));
      ctx.fillStyle = `rgba(255,250,230,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const c = celestial(state.hour);
  const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.moon ? 130 : 240);
  glow.addColorStop(0, rgba('#ffd9a0', c.moon ? 0.16 : 0.5));
  glow.addColorStop(1, 'rgba(255,217,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - 260, c.y - 260, 520, 520);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
  ctx.fill();
  if (c.moon) {
    ctx.fillStyle = 'rgba(160,170,210,0.5)';
    for (const [dx, dy, r] of [[-8, -4, 6], [9, 7, 4.5], [3, -12, 3.5]]) {
      ctx.beginPath(); ctx.arc(c.x + dx, c.y + dy, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Drifting cloud bands, tinted by the hour.
  ctx.fillStyle = rgba('#ffffff', 0.1 + (1 - dark) * 0.14);
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + state.time * (4 + i)) % (VIEW.w + 420)) - 210;
    const cy = 66 + i * 44 + Math.sin(i * 2.1) * 12;
    cloud(ctx, cx, cy, 90 + i * 16);
  }
  if (state.weather === 'rain') {
    ctx.fillStyle = 'rgba(38,46,72,0.34)';
    ctx.fillRect(0, 0, VIEW.w, HORIZON_Y);
  }

  // Gulls, only while there is light to see them by.
  if (dark < 0.8) {
    ctx.strokeStyle = `rgba(30,36,58,${0.75 - dark * 0.6})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (const b of state._birds ?? []) {
      const f = Math.sin(b.flap) * 6;
      ctx.beginPath();
      ctx.moveTo(b.x - 13, b.y + f);
      ctx.quadraticCurveTo(b.x - 4, b.y - 5, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 4, b.y - 5, b.x + 13, b.y + f);
      ctx.stroke();
    }
  }
}

function cloud(ctx, x, y, w) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.22, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.45, y + 6, w * 0.6, w * 0.16, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.5, y + 5, w * 0.55, w * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHeadland(ctx, state, pal, dark) {
  // Two mountain layers and a lighthouse on the far point.
  ctx.fillStyle = mixHex('#5a6ea8', '#141a3d', dark);
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.lineTo(0, 372); ctx.lineTo(180, 318); ctx.lineTo(360, 386);
  ctx.lineTo(560, 330); ctx.lineTo(760, 398); ctx.lineTo(1280, 404);
  ctx.lineTo(1280, HORIZON_Y);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = mixHex('#3d4f80', '#0d1230', dark);
  ctx.beginPath();
  ctx.moveTo(700, HORIZON_Y);
  ctx.lineTo(880, 356); ctx.lineTo(1020, 392); ctx.lineTo(1140, 352);
  ctx.lineTo(1280, 398); ctx.lineTo(1280, HORIZON_Y);
  ctx.closePath(); ctx.fill();

  // Lighthouse, far right, beam sweeping once it is dark enough to matter.
  const lx = 1176, ly = 352;
  ctx.fillStyle = mixHex('#e8e2d4', '#8d94b8', dark);
  ctx.beginPath();
  ctx.moveTo(lx - 11, ly + 58); ctx.lineTo(lx - 7, ly); ctx.lineTo(lx + 7, ly); ctx.lineTo(lx + 11, ly + 58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = mixHex('#c4503c', '#6e2f3a', dark);
  ctx.fillRect(lx - 9, ly + 16, 18, 11);
  ctx.fillRect(lx - 10, ly + 38, 20, 11);
  ctx.fillStyle = '#2c3350';
  ctx.fillRect(lx - 8, ly - 12, 16, 12);
  ctx.beginPath(); ctx.moveTo(lx - 11, ly - 12); ctx.lineTo(lx, ly - 24); ctx.lineTo(lx + 11, ly - 12); ctx.closePath(); ctx.fill();
  if (dark > 0.25) {
    const a = Math.sin(state.time * 0.35) * 0.5;
    const beam = ctx.createRadialGradient(lx, ly - 6, 0, lx, ly - 6, 430);
    beam.addColorStop(0, `rgba(255,232,170,${0.34 * dark})`);
    beam.addColorStop(1, 'rgba(255,232,170,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 6);
    ctx.lineTo(lx - Math.cos(a) * 430, ly - 6 + Math.sin(a) * 430 - 46);
    ctx.lineTo(lx - Math.cos(a) * 430, ly - 6 + Math.sin(a) * 430 + 46);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9ae';
    ctx.beginPath(); ctx.arc(lx, ly - 6, 5, 0, Math.PI * 2); ctx.fill();
  }

  // A moored boat silhouette bobbing at anchor.
  const bx = 1006, by = HORIZON_Y + 26 + Math.sin(state.time * 0.9) * 3;
  ctx.fillStyle = mixHex('#33415e', '#0a0f28', dark);
  ctx.beginPath();
  ctx.moveTo(bx - 52, by); ctx.lineTo(bx + 56, by); ctx.lineTo(bx + 38, by + 20); ctx.lineTo(bx - 34, by + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(bx - 2, by - 62, 4, 62);
  ctx.beginPath();
  ctx.moveTo(bx + 3, by - 60); ctx.lineTo(bx + 3, by - 4); ctx.lineTo(bx + 40, by - 4);
  ctx.closePath();
  ctx.fillStyle = mixHex('#e6ddc8', '#5d6488', dark);
  ctx.fill();
}

function drawWater(ctx, state, world, pal, dark) {
  const g = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW.h);
  g.addColorStop(0, pal.waterTop);
  g.addColorStop(0.35, mixHex(pal.waterTop.startsWith('#') ? pal.waterTop : '#3d6d9e', '#101c3d', 0.45));
  g.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON_Y, VIEW.w, VIEW.h - HORIZON_Y);

  // Sun/moon glitter path.
  const c = celestial(state.hour);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const yy = HORIZON_Y + 8 + i * 7.4;
    const spread = 14 + i * 2.6;
    const wob = Math.sin(state.time * 1.7 + i * 1.93) * spread * 0.55;
    const w = spread * (0.5 + 0.5 * Math.abs(Math.sin(i * 12.9898)));
    ctx.fillStyle = rgba('#ffcf92', (c.moon ? 0.1 : 0.2) * (1 - i / 52));
    ctx.beginPath();
    ctx.ellipse(c.x + wob, yy, w, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Layered wave strokes, nearer rows longer and slower.
  ctx.lineCap = 'round';
  for (let row = 0; row < 15; row++) {
    const y = HORIZON_Y + 16 + row * 22 + Math.sin(state.time * 0.8 + row) * 2;
    const alpha = 0.05 + row * 0.012;
    ctx.strokeStyle = `rgba(220,238,250,${alpha})`;
    ctx.lineWidth = 1.6 + row * 0.16;
    for (let i = 0; i < 9; i++) {
      const x = ((i * 173 + row * 67 + state.time * (6 + row * 1.6)) % (VIEW.w + 160)) - 80;
      const len = 34 + row * 7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y - 3.4, x + len, y);
      ctx.stroke();
    }
  }

  // Ripples from rises, casts and fights.
  for (const r of world.ripples) {
    ctx.strokeStyle = `rgba(230,244,252,${clamp(r.alpha, 0, 1) * 0.65})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.weather === 'rain') {
    ctx.fillStyle = 'rgba(30,40,70,0.16)';
    ctx.fillRect(0, HORIZON_Y, VIEW.w, VIEW.h - HORIZON_Y);
  }
}

function drawShadows(ctx, state, world) {
  // Fish under the surface: the spots worth casting onto.
  for (const s of world.shadows) {
    const dir = s.vx >= 0 ? 1 : -1;
    const alpha = 0.16 + s.depth * 0.3 + s.curious * 0.22;
    ctx.save();
    ctx.translate(s.x, s.y + Math.sin(s.wobble) * 3);
    ctx.scale(dir, 1);
    ctx.fillStyle = `rgba(8,18,38,${alpha})`;
    fishPath(ctx, s.size, Math.sin(s.wobble * 2) * 0.16);
    ctx.fill();
    ctx.restore();
  }
}

// One fish silhouette/body path, centred on origin, facing +x. Shared by
// shadows, the fight, and the catch card (which fills it with colour).
export function fishPath(ctx, size, tailSwing = 0, bodyRatio = 0.37) {
  const L = size;
  const H = size * bodyRatio;
  ctx.beginPath();
  ctx.moveTo(L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.18, -H * 0.62, -L * 0.3, -H * 0.3);
  ctx.quadraticCurveTo(-L * 0.44, -H * 0.1, -L * 0.42, 0);
  ctx.quadraticCurveTo(-L * 0.44, H * 0.1, -L * 0.3, H * 0.3);
  ctx.quadraticCurveTo(L * 0.18, H * 0.62, L * 0.52, 0);
  ctx.closePath();
  // Tail fin.
  const tx = -L * 0.4;
  const swing = tailSwing * L * 0.16;
  ctx.moveTo(tx, 0);
  ctx.quadraticCurveTo(tx - L * 0.2, -H * 0.55 + swing, tx - L * 0.3, -H * 0.72 + swing);
  ctx.quadraticCurveTo(tx - L * 0.16, swing * 0.4, tx - L * 0.3, H * 0.72 + swing);
  ctx.quadraticCurveTo(tx - L * 0.2, H * 0.55 + swing, tx, 0);
}

export function drawFish(ctx, x, y, size, colors, { flip = false, shiny = false, swing = 0, angle = 0, alpha = 1 } = {}) {
  const [body, fin, belly] = shiny ? ['#f4c542', '#c98f1d', '#fff0bc'] : colors;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  const grad = ctx.createLinearGradient(0, -size * 0.3, 0, size * 0.3);
  grad.addColorStop(0, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  fishPath(ctx, size, swing);
  ctx.fill();
  // Dorsal + pectoral fins.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-size * 0.1, -size * 0.17);
  ctx.quadraticCurveTo(size * 0.06, -size * 0.38, size * 0.24, -size * 0.15);
  ctx.quadraticCurveTo(size * 0.05, -size * 0.11, -size * 0.1, -size * 0.17);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size * 0.12, size * 0.08);
  ctx.quadraticCurveTo(size * 0.02, size * 0.34, -size * 0.12, size * 0.3);
  ctx.quadraticCurveTo(size * 0.02, size * 0.12, size * 0.12, size * 0.08);
  ctx.fill();
  // Gill curve, lateral line, eye.
  ctx.strokeStyle = 'rgba(10,16,34,0.35)';
  ctx.lineWidth = Math.max(1.4, size * 0.03);
  ctx.beginPath();
  ctx.arc(size * 0.3, 0, size * 0.17, -1.1, 1.1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(size * 0.34, size * 0.02);
  ctx.quadraticCurveTo(0, size * 0.08, -size * 0.36, 0);
  ctx.stroke();
  ctx.fillStyle = '#10182e';
  ctx.beginPath(); ctx.arc(size * 0.38, -size * 0.06, Math.max(1.8, size * 0.036), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(size * 0.395, -size * 0.085, Math.max(0.8, size * 0.016), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPier(ctx, state, pal, dark) {
  const deckY = PIER.deckY;
  const wood = mixHex('#7a5a3d', '#2e2438', dark * 0.8);
  const woodDark = mixHex('#5b4230', '#201a30', dark * 0.8);
  // Posts down into the water, with reflections.
  for (const px of [36, 128, 220, 306]) {
    ctx.fillStyle = woodDark;
    ctx.fillRect(px, deckY, 17, 190);
    ctx.fillStyle = 'rgba(10,16,36,0.35)';
    ctx.fillRect(px - 3, deckY + 118, 23, 66);
  }
  // Deck planks.
  ctx.fillStyle = wood;
  ctx.fillRect(0, deckY, PIER.endX + 26, 17);
  ctx.fillStyle = woodDark;
  ctx.fillRect(0, deckY + 17, PIER.endX + 26, 9);
  ctx.strokeStyle = 'rgba(20,12,8,0.4)';
  ctx.lineWidth = 2;
  for (let x = 14; x < PIER.endX + 20; x += 34) {
    ctx.beginPath(); ctx.moveTo(x, deckY + 1); ctx.lineTo(x, deckY + 16); ctx.stroke();
  }
  // Rail + tall posts the lanterns hang from.
  ctx.fillStyle = woodDark;
  for (const px of [24, 150, 318]) ctx.fillRect(px, deckY - 134, 9, 134);
  ctx.fillRect(16, deckY - 88, 318, 7);
  // Crates, a bait bucket, coiled rope: a working pier, not a stage set.
  ctx.fillStyle = mixHex('#8a6a45', '#332a40', dark * 0.8);
  ctx.fillRect(52, deckY - 44, 46, 44);
  ctx.fillRect(66, deckY - 78, 38, 34);
  ctx.strokeStyle = 'rgba(24,16,10,0.5)';
  ctx.strokeRect(52, deckY - 44, 46, 44);
  ctx.strokeRect(66, deckY - 78, 38, 34);
  ctx.beginPath(); ctx.moveTo(52, deckY - 44); ctx.lineTo(98, deckY); ctx.moveTo(98, deckY - 44); ctx.lineTo(52, deckY); ctx.stroke();
  ctx.fillStyle = mixHex('#9aa7b4', '#3d4460', dark * 0.8);
  ctx.beginPath();
  ctx.moveTo(288, deckY - 30); ctx.lineTo(322, deckY - 30); ctx.lineTo(317, deckY); ctx.lineTo(293, deckY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = mixHex('#c9b18a', '#5d5470', dark * 0.8);
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(196, deckY - 4 - i * 3, 26 - i * 5, 7 - i, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawLanterns(ctx, state, dark);
}

function drawLanterns(ctx, state, dark) {
  const lantern = gearTier(state, 'lantern');
  const lit = 0.35 + dark * 0.65;
  const spots = [
    { x: 28, y: PIER.deckY - 106, r: lantern.radius * 0.62 },
    { x: 154, y: PIER.deckY - 106, r: lantern.radius * 0.8 },
    { x: 322, y: PIER.deckY - 108, r: lantern.radius },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of spots) {
    const flicker = 1 + Math.sin(state.time * 7 + s.x) * 0.05 + Math.sin(state.time * 13.7 + s.x * 2) * 0.03;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * flicker);
    g.addColorStop(0, `rgba(255,196,110,${0.5 * lit})`);
    g.addColorStop(0.4, `rgba(255,170,84,${0.2 * lit})`);
    g.addColorStop(1, 'rgba(255,160,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
    // Lantern light spilling onto the water below the pier end.
    if (s.x > 300) {
      const wg = ctx.createRadialGradient(s.x + 60, PIER.deckY + 90, 0, s.x + 60, PIER.deckY + 90, s.r * 1.15);
      wg.addColorStop(0, `rgba(255,190,105,${0.26 * lit})`);
      wg.addColorStop(1, 'rgba(255,170,84,0)');
      ctx.fillStyle = wg;
      ctx.save();
      ctx.translate(s.x + 60, PIER.deckY + 90);
      ctx.scale(1, 0.42);
      ctx.beginPath(); ctx.arc(0, 0, s.r * 1.15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
  // The lantern bodies themselves.
  for (const s of spots) {
    ctx.strokeStyle = 'rgba(24,20,34,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(s.x, s.y - 26); ctx.lineTo(s.x, s.y - 12); ctx.stroke();
    ctx.fillStyle = '#232038';
    ctx.fillRect(s.x - 9, s.y - 13, 18, 5);
    ctx.fillRect(s.x - 9, s.y + 11, 18, 5);
    const flame = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 13);
    flame.addColorStop(0, '#fff3cf');
    flame.addColorStop(0.55, '#ffc46e');
    flame.addColorStop(1, 'rgba(255,150,60,0.15)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawAngler(ctx, state, dark) {
  const { x, feetY } = ANGLER;
  const bob = Math.sin(state.time * 1.4) * 1.6;
  const coat = mixHex('#31556e', '#141c36', dark * 0.75);
  const coatDark = mixHex('#24404f', '#0e152c', dark * 0.75);
  const skin = mixHex('#e8b48c', '#8a6a58', dark * 0.6);
  const tip = rodTip(state);
  const handX = x + 34, handY = feetY - 92 + bob;

  // Legs + boots.
  ctx.fillStyle = mixHex('#3a3f52', '#121830', dark * 0.8);
  ctx.fillRect(x - 13, feetY - 58, 11, 54);
  ctx.fillRect(x + 3, feetY - 58, 11, 54);
  ctx.fillStyle = '#1c1a26';
  ctx.fillRect(x - 15, feetY - 7, 16, 7);
  ctx.fillRect(x + 2, feetY - 7, 16, 7);
  // Coat with a lantern-lit rim on the water side.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 19, feetY - 52);
  ctx.quadraticCurveTo(x - 22, feetY - 118 + bob, x - 6, feetY - 128 + bob);
  ctx.lineTo(x + 15, feetY - 128 + bob);
  ctx.quadraticCurveTo(x + 24, feetY - 100 + bob, x + 19, feetY - 52);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = `rgba(255,196,110,${0.25 + dark * 0.55})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x + 15, feetY - 126 + bob);
  ctx.quadraticCurveTo(x + 24, feetY - 100 + bob, x + 19, feetY - 54);
  ctx.stroke();
  // Scarf.
  ctx.fillStyle = mixHex('#c4503c', '#6e2f3a', dark * 0.7);
  ctx.fillRect(x - 8, feetY - 134 + bob, 26, 10);
  ctx.beginPath();
  ctx.moveTo(x - 6, feetY - 126 + bob);
  ctx.quadraticCurveTo(x - 20 - Math.sin(state.time * 2.2) * 4, feetY - 104 + bob, x - 13, feetY - 88 + bob);
  ctx.lineTo(x - 2, feetY - 92 + bob);
  ctx.closePath(); ctx.fill();
  // Head + sou'wester hat.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x + 5, feetY - 146 + bob, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = mixHex('#e0a83c', '#7d5a26', dark * 0.7);
  ctx.beginPath();
  ctx.ellipse(x + 4, feetY - 156 + bob, 23, 6.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 4, feetY - 157 + bob, 13.5, Math.PI, 0);
  ctx.fill();
  // Arms to the rod grip; the far arm braces lower.
  ctx.strokeStyle = coatDark;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 8, feetY - 116 + bob); ctx.lineTo(handX - 8, handY + 12); ctx.stroke();
  ctx.strokeStyle = coat;
  ctx.beginPath(); ctx.moveTo(x + 12, feetY - 118 + bob); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(handX, handY, 6, 0, Math.PI * 2); ctx.fill();
  // Rod: a tapered curve from grip to the (bending) tip.
  const midX = (handX + tip.x) / 2;
  const midY = (handY + tip.y) / 2 - 16;
  ctx.strokeStyle = mixHex('#6e4a2e', '#241c30', dark * 0.7);
  ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(handX - 14, handY + 10); ctx.quadraticCurveTo(midX, midY, tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,150,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(handX - 14, handY + 8); ctx.quadraticCurveTo(midX, midY - 2, tip.x, tip.y - 1); ctx.stroke();
  // Reel.
  ctx.fillStyle = '#c9a24d';
  ctx.beginPath(); ctx.arc(handX - 4, handY + 13, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7d6428';
  ctx.beginPath(); ctx.arc(handX - 4, handY + 13, 3.2, 0, Math.PI * 2); ctx.fill();
}

function drawLineAndBobber(ctx, state, t) {
  const tip = rodTip(state);
  const bob = state.bobber;
  const fight = state.loop === 'fight' ? state.fight : null;
  if (!bob && !fight) {
    // Idle: line hangs slack from the tip, lure dangling.
    const sway = Math.sin(t * 1.8) * 5;
    ctx.strokeStyle = 'rgba(240,246,252,0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 8 + sway, tip.y + 44, tip.x + 4 + sway, tip.y + 78);
    ctx.stroke();
    ctx.fillStyle = '#e84c3c';
    ctx.beginPath(); ctx.arc(tip.x + 4 + sway, tip.y + 82, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6f2e8';
    ctx.beginPath(); ctx.arc(tip.x + 4 + sway, tip.y + 79, 4.6, Math.PI, 0); ctx.fill();
    return;
  }
  const target = fight ? { x: fight.fishX, y: fight.fishY } : bob;
  const tension = fight ? fight.tension / 100 : 0;
  const sag = fight ? lerp(46, 4, tension) : 30;
  ctx.strokeStyle = fight && fight.tension > 78
    ? 'rgba(255,120,100,0.95)'
    : 'rgba(240,246,252,0.8)';
  ctx.lineWidth = fight ? 1.7 : 1.3;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag * 0.4, target.x, target.y);
  ctx.stroke();

  if (bob && state.loop !== 'fight') {
    const sinkY = bob.landed ? bob.sink * 9 + Math.sin(t * 2.6) * 2.2 : 0;
    if (bob.landed) {
      ctx.strokeStyle = 'rgba(230,244,252,0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(bob.x, bob.y + 2, 15 + Math.sin(t * 2.6) * 3, 4.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#e84c3c';
    ctx.beginPath(); ctx.arc(bob.x, bob.y + sinkY, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6f2e8';
    ctx.beginPath(); ctx.arc(bob.x, bob.y + sinkY, 7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(bob.x - 1.4, bob.y + sinkY - 15, 2.8, 9);
    if (state.loop === 'bite') {
      // The universal fishing exclamation.
      const pop = 1 + Math.sin(t * 22) * 0.12;
      ctx.save();
      ctx.translate(bob.x, bob.y - 52);
      ctx.scale(pop, pop);
      ctx.font = '900 44px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23c';
      ctx.strokeStyle = 'rgba(60,30,4,0.9)';
      ctx.lineWidth = 6;
      ctx.strokeText('!', 0, 0);
      ctx.fillText('!', 0, 0);
      ctx.restore();
    }
  }
}

function drawFightFish(ctx, state) {
  const f = state.fight;
  const size = clamp(46 + f.cm * 0.85, 56, 168);
  const swing = Math.sin(f.t * (7 + f.tension * 0.06)) * (0.5 + f.tension / 130);
  const angle = f.leap > 0
    ? Math.sin(clamp(f.leap, 0, 1) * Math.PI) * -0.38
    : Math.sin(f.t * 3.1) * 0.14;
  // Underwater glow so the fish reads even at night.
  const g = ctx.createRadialGradient(f.fishX, f.fishY, 0, f.fishX, f.fishY, size * 1.15);
  g.addColorStop(0, f.shiny ? 'rgba(255,210,90,0.4)' : 'rgba(140,200,240,0.22)');
  g.addColorStop(1, 'rgba(140,200,240,0)');
  ctx.fillStyle = g;
  ctx.fillRect(f.fishX - size * 1.2, f.fishY - size * 1.2, size * 2.4, size * 2.4);
  drawFish(ctx, f.fishX, f.fishY, size, f.species.colors, {
    flip: true, shiny: f.shiny, swing, angle,
  });
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, world) {
  ctx.strokeStyle = 'rgba(190,215,245,0.4)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const d of world.rainDrops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 4, d.y + 17);
  }
  ctx.stroke();
}

function drawFog(ctx, world, dark) {
  for (const f of world.fogBanks) {
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.w / 2);
    g.addColorStop(0, `rgba(205,216,238,${0.24 + dark * 0.1})`);
    g.addColorStop(1, 'rgba(205,216,238,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(1, 0.24);
    ctx.beginPath(); ctx.arc(0, 0, f.w / 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
