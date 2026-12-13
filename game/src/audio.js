// All sound is synthesized with WebAudio — no audio files, no network.
// A soft filtered-noise sea bed under everything, and small pitched blips
// for the moments that matter: cast whoosh, splash, the bite alert, reel
// clicks under tension, and a little pentatonic chime arpeggio on a catch
// whose height follows the rarity of what you just landed.

let ctx = null;
let master = null;
let seaGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  startSea();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}
export const isMuted = () => muted;

function noiseBuffer(seconds = 2) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    // Brown-ish noise: waves, not static.
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  return buf;
}

function startSea() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  seaGain = ctx.createGain();
  seaGain.gain.value = 0.05;
  // Slow swell so the sea breathes.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.022;
  lfo.connect(lfoGain).connect(seaGain.gain);
  src.connect(filter).connect(seaGain).connect(master);
  src.start();
  lfo.start();
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.25, gain = 0.2, freq = 900, q = 0.8, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(1);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  cast() { noiseBurst({ dur: 0.32, gain: 0.1, freq: 1400, q: 1.4 }); },
  splash(big = false) {
    noiseBurst({ dur: big ? 0.5 : 0.28, gain: big ? 0.3 : 0.16, freq: big ? 620 : 840 });
    tone(big ? 180 : 260, { type: 'sine', dur: 0.22, gain: 0.08, slide: -90 });
  },
  nibble() { tone(880, { type: 'triangle', dur: 0.07, gain: 0.05 }); },
  bite() {
    tone(1320, { type: 'triangle', dur: 0.12, gain: 0.18 });
    tone(1760, { type: 'triangle', dur: 0.16, gain: 0.16, delay: 0.07 });
  },
  hook(perfect) {
    tone(perfect ? 1046 : 784, { type: 'triangle', dur: 0.16, gain: 0.18 });
    if (perfect) tone(1568, { type: 'triangle', dur: 0.22, gain: 0.16, delay: 0.08 });
    noiseBurst({ dur: 0.2, gain: 0.14, freq: 700 });
  },
  reelClick(tension) {
    // The click rate/pitch is driven by the fight loop; pitch rises as the
    // line approaches snapping, so you can play the meter by ear.
    tone(500 + tension * 9, { type: 'square', dur: 0.03, gain: 0.035 });
  },
  strain() { tone(190, { type: 'sawtooth', dur: 0.14, gain: 0.045, slide: 60 }); },
  snap() {
    noiseBurst({ dur: 0.16, gain: 0.26, freq: 2400, q: 2 });
    tone(320, { type: 'triangle', dur: 0.3, gain: 0.12, slide: -220 });
  },
  escape() { tone(520, { type: 'triangle', dur: 0.35, gain: 0.1, slide: -260 }); },
  catch(rarityStars = 1, shiny = false) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const notes = 3 + rarityStars;
    for (let i = 0; i < notes; i++) {
      tone(scale[Math.min(i, scale.length - 1)], { type: 'triangle', dur: 0.34, gain: 0.15, delay: i * 0.09 });
    }
    if (shiny) tone(2093, { type: 'sine', dur: 0.6, gain: 0.14, delay: notes * 0.09 });
    this.splash(true);
  },
  coin() {
    tone(1568, { type: 'square', dur: 0.07, gain: 0.05 });
    tone(2093, { type: 'square', dur: 0.12, gain: 0.05, delay: 0.06 });
  },
  quest() {
    [659.25, 783.99, 1046.5].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.3, gain: 0.13, delay: i * 0.1 }));
  },
  ui() { tone(740, { type: 'triangle', dur: 0.06, gain: 0.06 }); },
  denied() { tone(220, { type: 'triangle', dur: 0.16, gain: 0.1, slide: -60 }); },
  gull() {
    // Two-note cry, distant enough to stay scenery.
    tone(1180, { type: 'sine', dur: 0.28, gain: 0.035, slide: -420 });
    tone(1040, { type: 'sine', dur: 0.22, gain: 0.025, slide: -360, delay: 0.32 });
  },
};
