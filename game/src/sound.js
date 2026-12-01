// sound.js — every sound is synthesised here in WebAudio (no sample files): chops, clinks, squelches,
// pickups, hits, the hounds' snarl and yelp, wraith tones, wind and rain beds, fire crackle, and a
// slow two-note drone with a pentatonic moor theme over it.

let ctx = null, master = null, noiseBuf = null, beds = null;
let muted = false;

export function initSound() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  beds = startBeds();
}

export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.55; return muted; }

function noise(dur, freq, q, gain, type = 'bandpass', at = 0) {
  const t0 = ctx.currentTime + at;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
}

function tone(freq, dur, gain, type = 'sine', slide = 0, at = 0) {
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t0 + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}

const SFX = {
  step: () => noise(0.07, 900, 0.8, 0.05),
  squelch: () => { noise(0.14, 320, 2.5, 0.12); tone(140, 0.1, 0.04, 'sine', 0.6); },
  chop: () => { noise(0.09, 1800, 1.2, 0.3); tone(170, 0.12, 0.18, 'triangle', 0.55); },
  clink: () => { tone(1900, 0.18, 0.08, 'triangle', 0.98); tone(2650, 0.12, 0.05, 'sine'); noise(0.05, 4000, 2, 0.12); },
  rustle: () => noise(0.18, 2600, 0.7, 0.12, 'highpass'),
  pickup: () => { tone(660, 0.09, 0.09, 'triangle'); tone(990, 0.14, 0.08, 'triangle', 1, 0.07); },
  whiff: () => noise(0.12, 1200, 0.6, 0.06, 'bandpass'),
  hit: () => { noise(0.1, 700, 1, 0.35); tone(110, 0.15, 0.25, 'square', 0.5); },
  hurt: () => { tone(220, 0.25, 0.18, 'sawtooth', 0.5); noise(0.18, 500, 1, 0.2); },
  roll: () => noise(0.22, 600, 0.5, 0.12, 'lowpass'),
  eat: () => { noise(0.06, 1500, 3, 0.12); noise(0.06, 1300, 3, 0.1, 'bandpass', 0.1); },
  craft: () => { tone(392, 0.12, 0.1, 'triangle'); tone(523, 0.12, 0.1, 'triangle', 1, 0.09); tone(784, 0.3, 0.09, 'triangle', 1, 0.18); },
  build: () => { noise(0.12, 260, 1, 0.35); tone(90, 0.25, 0.25, 'sine', 0.7); },
  feed: () => { noise(0.5, 900, 0.4, 0.2); tone(80, 0.4, 0.12, 'sine', 1.6); },
  fizzle: () => noise(0.6, 3000, 0.4, 0.12, 'highpass'),
  snarl: () => { tone(95, 0.35, 0.22, 'sawtooth', 1.4); noise(0.3, 400, 3, 0.15); },
  yelp: () => tone(900, 0.2, 0.12, 'triangle', 1.7),
  gnaw: () => noise(0.08, 1400, 4, 0.12),
  houndDie: () => { tone(500, 0.6, 0.12, 'triangle', 0.4); },
  wraithDie: () => { tone(880, 1.2, 0.08, 'sine', 0.25); tone(1320, 1.0, 0.05, 'sine', 0.3); },
  howl: () => { tone(330, 1.6, 0.08, 'sine', 1.5); tone(495, 1.4, 0.05, 'sine', 1.33, 0.4); },
  dawn: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 1.4, 0.05, 'sine', 1, i * 0.18)),
  deny: () => tone(160, 0.16, 0.12, 'square', 0.8),
};

export function sfx(name) {
  if (!ctx || muted) return;
  const f = SFX[name];
  if (f) f();
}

function startBeds() {
  const mk = (freq, type) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(master); src.start();
    return { f, g };
  };
  const drone = ctx.createGain(); drone.gain.value = 0; drone.connect(master);
  for (const [fq, det] of [[55, 0], [82.4, 4]]) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fq; o.detune.value = det; o.connect(drone); o.start();
  }
  return { wind: mk(420, 'lowpass'), rain: mk(2200, 'highpass'), fire: mk(700, 'bandpass'), drone, next: 0, step: 0 };
}

const THEME = [293.7, 349.2, 392, 440, 523.3, 440, 392, 349.2, 293.7, 261.6];

/** Every frame: wind follows the weather, rain hisses, the fire crackles by its distance, the theme plays at dusk and night. */
export function stepSound(game) {
  if (!ctx || !beds) return;
  const now = ctx.currentTime;
  const w = game.weather, c = game.clockNow;
  beds.wind.g.gain.setTargetAtTime(0.02 + w.wind * 0.003, now, 0.5);
  beds.wind.f.frequency.setTargetAtTime(260 + w.wind * 22, now, 0.8);
  beds.rain.g.gain.setTargetAtTime(w.rain * 0.06, now, 0.5);
  const fire = game.lights.find((l) => l.warm >= 1);
  const fd = fire ? Math.hypot(fire.x - game.player.x, fire.y - game.player.y) : 999;
  const crackle = fire ? Math.max(0, 1 - fd / 260) : 0;
  beds.fire.g.gain.setTargetAtTime(crackle * (0.02 + Math.random() * 0.06), now, 0.05);
  beds.drone.gain.setTargetAtTime(c.isNight ? 0.05 : c.phase === 'DUSK' ? 0.035 : 0.012, now, 2);
  if (now > beds.next && (c.isNight || c.phase === 'DUSK' || c.phase === 'DAWN')) {
    const f = THEME[beds.step % THEME.length];
    tone(f, 2.2, 0.035, 'triangle');
    if (beds.step % 4 === 0) tone(f / 2, 3, 0.02, 'sine');
    beds.step++;
    beds.next = now + (beds.step % 5 === 0 ? 2.6 : 1.3);
  }
}
