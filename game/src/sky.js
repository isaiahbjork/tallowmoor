// sky.js — the clock and the weather: dawn, day, dusk and night on a 5-minute day, seven nights to
// survive, and rain, fog banks and wind that change what is safe (rain chills, fog hides the hounds).

export const DAY_LENGTH = 300; // seconds of game time per full day
const PHASES = [
  { name: 'DAWN', from: 0.0, to: 0.06 },
  { name: 'DAY', from: 0.06, to: 0.5 },
  { name: 'DUSK', from: 0.5, to: 0.6 },
  { name: 'NIGHT', from: 0.6, to: 1.0 },
];
export const NIGHTS_TO_SURVIVE = 7;

export function makeClock(startDay = 1, startFrac = 0.12) {
  return { t: (startDay - 1 + startFrac) * DAY_LENGTH };
}

/** Everything the rest of the game asks of the clock at one instant. */
export function readClock(clock) {
  const days = clock.t / DAY_LENGTH;
  const day = Math.floor(days) + 1;
  const frac = days - Math.floor(days);
  const phase = PHASES.find((p) => frac >= p.from && frac < p.to) || PHASES[3];
  const isNight = phase.name === 'NIGHT';
  const nextEdge = phase.name === 'NIGHT' ? 1 : phase.name === 'DUSK' ? 0.6 : phase.name === 'DAY' ? 0.5 : 0.06;
  const secsToNext = (nextEdge - frac) * DAY_LENGTH;
  return { day, frac, phase: phase.name, isNight, secsToNext, dark: darknessAt(frac), tint: skyTintAt(frac) };
}

/** 0 at noon, ~0.7 at deep night (moonlit, never black); smooth through dusk and dawn. */
export const NIGHT_DARK = 0.64;
export function darknessAt(frac) {
  const k = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  if (frac < 0.06) return NIGHT_DARK * (1 - k(0, 0.06, frac));
  if (frac < 0.44) return 0;
  if (frac < 0.6) { const t = k(0.44, 0.6, frac); return NIGHT_DARK * t * t * (3 - 2 * t); }
  return NIGHT_DARK;
}

/** The colour the world is washed with: gold at dawn, none by day, ember-violet at dusk, ink-blue at night. */
export function skyTintAt(frac) {
  if (frac < 0.06) return { c: [255, 170, 120], a: 0.18 * (1 - frac / 0.06) };
  if (frac < 0.42) return { c: [255, 240, 210], a: 0.04 };
  if (frac < 0.6) { const t = (frac - 0.42) / 0.18; return { c: [255, 120 - 40 * t, 70 + 60 * t], a: 0.08 + 0.22 * Math.sin(t * Math.PI) }; }
  return { c: [40, 60, 130], a: 0.2 };
}

export function clockLabel(c) {
  const m = Math.floor(c.secsToNext / 60), s = Math.floor(c.secsToNext % 60);
  const mmss = `${m}:${String(s).padStart(2, '0')}`;
  if (c.phase === 'DAY') return `DUSK IN ${mmss}`;
  if (c.phase === 'DUSK') return `NIGHTFALL IN ${mmss}`;
  if (c.phase === 'NIGHT') return `DAWN IN ${mmss}`;
  return `FULL DAY IN ${mmss}`;
}

// ---- weather -------------------------------------------------------------------------------------

export function makeWeather(rng) {
  return {
    rain: 0, rainTarget: 0, fog: 0.15, fogTarget: 0.15,
    windA: -0.5, wind: 10, nextShift: 40, label: 'CLEAR',
    drops: Array.from({ length: 260 }, () => ({ x: rng(), y: rng(), z: rng() })),
    banks: Array.from({ length: 14 }, () => ({ x: rng() * 3200, y: rng() * 3200, r: 160 + rng() * 260, v: rng() })),
    clouds: Array.from({ length: 22 }, () => ({ x: rng() * 3600 - 200, y: rng() * 3600 - 200, r: 140 + rng() * 220, v: rng() })),
    splashes: [],
  };
}

/** Advance the weather; nights after the second always bring rain or fog in. */
export function stepWeather(w, dt, clock, rng) {
  w.nextShift -= dt;
  if (w.nextShift <= 0) {
    const c = readClock(clock);
    const roll = rng();
    const stormy = c.day >= 2 && (c.phase === 'DUSK' || c.phase === 'NIGHT');
    w.rainTarget = stormy ? (roll < 0.65 ? 0.55 + rng() * 0.45 : 0) : (roll < 0.25 ? 0.4 : 0);
    w.fogTarget = stormy ? 0.35 + rng() * 0.4 : 0.1 + rng() * 0.25;
    w.windA += rng.range(-0.6, 0.6);
    w.wind = 6 + rng() * 16 + w.rainTarget * 10;
    w.nextShift = 35 + rng() * 40;
  }
  w.rain += (w.rainTarget - w.rain) * Math.min(1, dt * 0.25);
  w.fog += (w.fogTarget - w.fog) * Math.min(1, dt * 0.15);
  for (const b of w.banks) {
    b.x += Math.cos(w.windA) * w.wind * dt * 0.9;
    b.y += Math.sin(w.windA) * w.wind * dt * 0.9;
    if (b.x > 3400) b.x -= 3600; if (b.x < -200) b.x += 3600;
    if (b.y > 3400) b.y -= 3600; if (b.y < -200) b.y += 3600;
  }
  for (const c of w.clouds) {
    c.x += Math.cos(w.windA) * w.wind * dt * 2.2;
    c.y += Math.sin(w.windA) * w.wind * dt * 2.2;
    if (c.x > 3500) c.x -= 3800; if (c.x < -300) c.x += 3800;
    if (c.y > 3500) c.y -= 3800; if (c.y < -300) c.y += 3800;
  }
  w.label = w.rain > 0.5 ? 'DRIVING RAIN' : w.rain > 0.15 ? 'RAIN' : w.fog > 0.4 ? 'MOOR FOG' : w.fog > 0.25 ? 'MIST' : 'CLEAR';
}

export function windCompass(w) {
  const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const a = ((w.windA % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return dirs[Math.round(a / (Math.PI / 4)) % 8];
}

/** Rain streaks and puddle splashes over the view, slanted by the wind. */
export function drawRain(g, w, view, t) {
  if (w.rain < 0.03) return;
  const n = Math.floor(w.drops.length * w.rain);
  const slant = Math.cos(w.windA) * 0.35;
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const d = w.drops[i];
    const speed = 420 + d.z * 380;
    const len = 9 + d.z * 13;
    const x = ((d.x * view.w + t * speed * slant + 10000) % (view.w + 40)) - 20;
    const y = ((d.y * view.h + t * speed) % (view.h + 40)) - 20;
    g.strokeStyle = `rgba(200,214,236,${0.16 + d.z * 0.28})`;
    g.lineWidth = 0.6 + d.z * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - slant * len, y - len); g.stroke();
    if (d.z > 0.8 && ((t * 3 + d.x * 10) % 1) < 0.08) {
      g.strokeStyle = 'rgba(210,225,245,0.35)';
      g.beginPath(); g.ellipse(x, y + 4, 4, 1.6, 0, 0, Math.PI * 2); g.stroke();
    }
  }
  g.restore();
}

/** Cloud shadows sliding over the moor by day: the light moves, so the land never sits still. */
export function drawClouds(g, game, cam, view) {
  const w = game.weather, day = 1 - game.clockNow.dark / NIGHT_DARK;
  if (day < 0.08) return;
  g.save();
  for (const c of w.clouds) {
    const sx = c.x - cam.x + view.w / 2, sy = c.y - cam.y + view.h / 2;
    if (sx < -c.r * 1.6 || sy < -c.r || sx > view.w + c.r * 1.6 || sy > view.h + c.r) continue;
    const a = (0.07 + c.v * 0.05 + w.rain * 0.05) * day;
    const grd = g.createRadialGradient(sx, sy, 0, sx, sy, c.r);
    grd.addColorStop(0, `rgba(40,36,70,${a})`);
    grd.addColorStop(0.55, `rgba(40,36,70,${a * 0.7})`);
    grd.addColorStop(1, 'rgba(40,36,70,0)');
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(sx, sy, c.r * 1.6, c.r * 0.9, 0.3, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

/** Drifting fog banks in world space: soft pale lobes that hide whatever walks in them. */
export function drawFog(g, w, cam, view, dark) {
  if (w.fog < 0.05) return;
  g.save();
  for (const b of w.banks) {
    const sx = b.x - cam.x + view.w / 2, sy = b.y - cam.y + view.h / 2;
    if (sx < -b.r || sy < -b.r || sx > view.w + b.r || sy > view.h + b.r) continue;
    const a = w.fog * (0.32 + b.v * 0.25);
    const col = dark > 0.4 ? '150,165,190' : '226,224,214';
    const grd = g.createRadialGradient(sx, sy, 0, sx, sy, b.r);
    grd.addColorStop(0, `rgba(${col},${a})`);
    grd.addColorStop(0.6, `rgba(${col},${a * 0.45})`);
    grd.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(sx, sy, b.r * 1.5, b.r * 0.8, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
