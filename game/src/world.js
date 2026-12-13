// The living water: ambient fish shadows drifting under the surface (the
// "spots" you aim at), ripples, splash particles, gulls, stars, rain and
// fog banks. Purely presentational — but the shadow you cast onto is the
// same one the bite timer reads, so looking carefully pays.

import { HORIZON_Y, VIEW, WATER } from './config.js';
import { clamp, lerp } from './random.js';

export function createWorld(rng) {
  const world = {
    shadows: [],   // fish silhouettes under the surface
    ripples: [],   // expanding rings {x, y, r, alpha}
    particles: [], // splash droplets / sparkles {x,y,vx,vy,life,max,color,size,grav}
    birds: [],
    stars: [],
    rainDrops: [],
    fogBanks: [],
    spawnT: 0,
  };
  for (let i = 0; i < 7; i++) world.shadows.push(newShadow(rng, true));
  for (let i = 0; i < 130; i++) {
    world.stars.push({ x: rng.range(0, VIEW.w), y: rng.range(0, HORIZON_Y - 60), r: rng.range(0.6, 1.9), tw: rng.range(0, Math.PI * 2) });
  }
  for (let i = 0; i < 3; i++) {
    world.birds.push({ x: rng.range(200, 1200), y: rng.range(90, 220), vx: rng.range(14, 26) * (rng.chance(0.5) ? 1 : -1), flap: rng.range(0, 9) });
  }
  for (let i = 0; i < 5; i++) {
    world.fogBanks.push({ x: rng.range(-200, VIEW.w), y: rng.range(HORIZON_Y - 70, HORIZON_Y + 130), w: rng.range(340, 640), vx: rng.range(4, 11) });
  }
  return world;
}

function newShadow(rng, anywhere = false) {
  const depth = rng.next(); // 0 surface .. 1 deep: size + speed + darkness
  return {
    x: anywhere ? rng.range(WATER.nearX, WATER.farX) : (rng.chance(0.5) ? WATER.nearX - 60 : WATER.farX + 60),
    y: lerp(HORIZON_Y + 46, 712, Math.pow(depth, 1.25)),
    depth,
    size: lerp(16, 46, depth) * rng.range(0.8, 1.25),
    vx: rng.range(9, 26) * (rng.chance(0.5) ? 1 : -1) * (0.6 + depth),
    wobble: rng.range(0, Math.PI * 2),
    curious: 0, // rises when a bobber lands nearby
  };
}

export function updateWorld(world, state, dt) {
  const t = state.time;
  for (const s of world.shadows) {
    s.x += s.vx * dt;
    s.wobble += dt * 2.2;
    if (s.x < WATER.nearX - 110) s.vx = Math.abs(s.vx);
    if (s.x > WATER.farX + 110) s.vx = -Math.abs(s.vx);
    // A landed bobber draws the nearest shadows in — visible feedback that
    // your cast landed somewhere alive.
    const bob = state.bobber;
    if (bob && bob.landed && state.loop === 'waiting') {
      const dx = bob.x - s.x;
      if (Math.abs(dx) < 190) {
        s.x += clamp(dx, -1, 1) * dt * 16;
        s.curious = Math.min(1, s.curious + dt * 0.8);
      } else s.curious = Math.max(0, s.curious - dt * 0.4);
    } else s.curious = Math.max(0, s.curious - dt * 0.4);
  }
  world.spawnT -= dt;
  if (world.spawnT <= 0) {
    world.spawnT = state.rng.range(2.5, 5);
    // Occasional surface rise: a ring where something just fed — and a
    // free hint about where to aim the next cast.
    const x = state.rng.range(WATER.nearX + 30, WATER.farX - 20);
    const y = state.rng.range(HORIZON_Y + 40, 700);
    addRipple(world, x, y, 0.35);
    if (state.rng.chance(0.4)) splash(world, x, y, 5, '#cfe8f2', 60);
  }
  for (const r of world.ripples) { r.r += dt * 34; r.alpha -= dt * 0.5; }
  world.ripples = world.ripples.filter((r) => r.alpha > 0);
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.grav ?? 520) * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const b of world.birds) {
    b.x += b.vx * dt;
    b.flap += dt * 7;
    b.y += Math.sin(t * 0.7 + b.flap * 0.1) * dt * 4;
    if (b.x < -60) b.x = VIEW.w + 60;
    if (b.x > VIEW.w + 60) b.x = -60;
  }
  if (state.weather === 'rain') {
    while (world.rainDrops.length < 150) {
      world.rainDrops.push({ x: state.rng.range(-40, VIEW.w), y: state.rng.range(-40, VIEW.h), v: state.rng.range(620, 900) });
    }
    for (const d of world.rainDrops) {
      d.y += d.v * dt;
      d.x -= d.v * 0.18 * dt;
      if (d.y > VIEW.h) { d.y = -20; d.x = state.rng.range(0, VIEW.w + 80); }
    }
  } else world.rainDrops.length = 0;
  if (state.weather === 'fog') {
    for (const f of world.fogBanks) {
      f.x += f.vx * dt;
      if (f.x - f.w > VIEW.w) f.x = -f.w;
    }
  }
}

export function addRipple(world, x, y, alpha = 0.6) {
  world.ripples.push({ x, y, r: 4, alpha });
}

export function splash(world, x, y, count, color = '#e8f4fa', power = 130) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
    const v = power * (0.4 + Math.random() * 0.9);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.45 + Math.random() * 0.4, max: 0.85, color,
      size: 1.4 + Math.random() * 2.4, grav: 560,
    });
  }
}

export function sparkle(world, x, y, count, color = '#ffd98a') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 24 + Math.random() * 90;
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 36,
      life: 0.6 + Math.random() * 0.7, max: 1.3, color,
      size: 1.6 + Math.random() * 2.6, grav: -30,
    });
  }
}

// How alive is the water right where the bobber landed? 0..1, feeds the
// bite timer: casting onto a shadow is a skill the game rewards.
export function shadowScore(world, x, y) {
  let best = 0;
  for (const s of world.shadows) {
    const d = Math.hypot(s.x - x, (s.y - y) * 1.6);
    best = Math.max(best, clamp(1 - d / 210, 0, 1));
  }
  return best;
}
