// moor.js — the wet moor itself: seeded noise, terrain bands (bog water, peat, heather, grass, rock),
// a painted ground layer baked once, and every gatherable node (birch, stone, peat bank, reeds, bilberry).

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const rng = () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (a, b) => a + (b - a) * rng();
  rng.int = (a, b) => Math.floor(a + (b - a + 1) * rng());
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  return rng;
}

function hash2(x, y, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, seed, oct = 4) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * valueNoise(x * f, y * f, seed + i * 17);
    norm += amp; amp *= 0.5; f *= 2.03;
  }
  return sum / norm;
}

export const WORLD = { w: 3200, h: 3200, groundScale: 2 };
export const CAMP = { x: 1600, y: 1600 };

const BANDS = {
  deep: [44, 62, 74], water: [78, 104, 112], peatWet: [70, 52, 40], peat: [96, 74, 52],
  grassLo: [118, 116, 66], grassHi: [150, 138, 78], heatherLo: [96, 64, 88], heatherHi: [128, 86, 112],
  rock: [128, 124, 116], track: [168, 150, 112],
};

function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

/** Terrain at a world point: elevation e, moisture m, and the band name used by gathering and spawning. */
export function terrainAt(world, x, y) {
  const s = world.seed;
  const dx = (x - CAMP.x) / 1600, dy = (y - CAMP.y) / 1600;
  const campLift = Math.max(0, 0.22 - Math.hypot(dx, dy) * 0.9);
  const e = fbm(x / 520, y / 520, s, 4) + campLift - Math.max(0, Math.hypot(dx, dy) - 0.92) * 0.6;
  const m = fbm(x / 380 + 40, y / 380 - 12, s + 99, 3);
  const r = fbm(x / 160 + 7, y / 160 + 3, s + 7, 2);
  let band = 'grass';
  if (e < 0.33) band = 'water';
  else if (e < 0.41) band = 'peat';
  else if (r > 0.72 && e > 0.5) band = 'rock';
  else if (m > 0.52) band = 'heather';
  return { e, m, r, band };
}

function trackDistance(world, x, y) {
  let best = 1e9;
  for (const seg of world.track) {
    const [ax, ay, bx, by] = seg;
    const vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    best = Math.min(best, Math.hypot(x - ax - vx * t, y - ay - vy * t));
  }
  return best;
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Heather where it is damp, ochre moor grass where it is not, blended across the moisture line. */
function uplandColor(m, r, grain) {
  const grass = mix(BANDS.grassLo, BANDS.grassHi, grain * 0.8 + r * 0.2);
  const t = smooth(0.48, 0.6, m);
  return t > 0 ? mix(grass, mix(BANDS.heatherLo, BANDS.heatherHi, grain), t) : grass;
}

/** Peat: brown turf, old cuttings with a lit lip, standing water in the wettest, sphagnum in the driest. */
function peatColor(x, y, e, grain, s) {
  const wet = Math.min(1, Math.max(0, (0.41 - e) / 0.08));
  let c = mix(BANDS.peat, BANDS.peatWet, wet);
  c = mix(c, [58, 42, 32], (grain - 0.5) * 0.6 + 0.2);
  const cut = ((x * 0.82 + y * 0.57) / 22 + valueNoise(x / 60, y / 60, s + 8) * 1.4) % 1;
  if (cut < 0.1) c = mix(c, [40, 29, 22], 0.6);
  else if (cut < 0.16) c = mix(c, [140, 110, 78], 0.3);
  if (wet > 0.55 && grain > 0.62) c = mix(c, [110, 128, 134], 0.5);
  if (wet < 0.4) c = mix(c, [116, 108, 58], 0.3 * (1 - wet));
  return c;
}

/** Bake the painted ground into an offscreen canvas at half resolution; the renderer scales it up smoothly. */
export function paintGround(world) {
  const sc = WORLD.groundScale;
  const W = Math.ceil(WORLD.w / sc), H = Math.ceil(WORLD.h / sc);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const img = g.createImageData(W, H);
  const d = img.data;
  const s = world.seed;
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const x = px * sc, y = py * sc;
      const { e, m, r, band } = terrainAt(world, x, y);
      const grain = valueNoise(x / 9, y / 9, s + 5) * 0.5 + valueNoise(x / 3.2, y / 3.2, s + 6) * 0.5;
      let c;
      if (band === 'water') {
        const depth = Math.min(1, (0.33 - e) / 0.08);
        c = mix(BANDS.water, BANDS.deep, depth);
        const glint = valueNoise(x / 40, y / 7, s + 3);
        if (glint > 0.7) c = mix(c, [168, 186, 190], (glint - 0.7) * 1.8);
        // a pale wet rim where the pool meets the peat, then the peat itself, so the shore has no hard line
        if (e > 0.312) c = mix(c, [150, 156, 140], smooth(0.312, 0.326, e) * 0.45);
        if (e > 0.322) c = mix(c, peatColor(x, y, e, grain, s), smooth(0.322, 0.33, e) * 0.7);
      } else if (band === 'peat') {
        c = peatColor(x, y, e, grain, s);
        if (e < 0.338) c = mix(c, [118, 132, 128], (1 - smooth(0.33, 0.338, e)) * 0.35);
        // the bog's edge fades up into the moor over a few metres instead of stopping at a line
        const up = smooth(0.392, 0.41, e);
        if (up > 0) c = mix(c, uplandColor(m, r, grain), up * 0.85);
      } else {
        c = band === 'rock' ? mix(mix(BANDS.rock, [96, 94, 90], grain), BANDS.grassLo, 0.25) : uplandColor(m, r, grain);
        // and the moor darkens and wets as it slopes down to the bog
        const down = 1 - smooth(0.41, 0.445, e);
        if (down > 0) c = mix(c, peatColor(x, y, e, grain, s), down * 0.45);
      }
      const shade = (fbm(x / 90, y / 90, s + 31, 2) - 0.5) * 26;
      const i = (py * W + px) * 4;
      d[i] = c[0] + shade; d[i + 1] = c[1] + shade; d[i + 2] = c[2] + shade * 0.8; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // The sheep track, worn pale through the heather, stroked over the baked ground in two soft passes.
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [width, alpha] of [[10, 0.2], [5, 0.34]]) {
    g.strokeStyle = `rgba(${BANDS.track.join(',')},${alpha})`;
    g.lineWidth = width;
    g.beginPath();
    world.track.forEach(([ax, ay, bx, by], i) => {
      if (i === 0) g.moveTo(ax / sc, ay / sc);
      g.lineTo(bx / sc, by / sc);
    });
    g.stroke();
  }
  // soften once: a painter's blur takes the stair-steps off the bog edges
  const soft = document.createElement('canvas');
  soft.width = W; soft.height = H;
  const sg = soft.getContext('2d');
  sg.filter = 'blur(1.4px)';
  sg.drawImage(cv, 0, 0);
  sg.filter = 'none';
  // half the sharp layer laid back over the blur keeps the grain of the heather
  sg.globalAlpha = 0.5;
  sg.drawImage(cv, 0, 0);
  sg.globalAlpha = 1;
  return soft;
}

function laySheepTrack(rng) {
  const segs = [];
  let x = CAMP.x - 900, y = CAMP.y + 420, a = -0.25;
  for (let i = 0; i < 40; i++) {
    const nx = x + Math.cos(a) * 60, ny = y + Math.sin(a) * 60;
    segs.push([x, y, nx, ny]);
    x = nx; y = ny; a += rng.range(-0.28, 0.24);
    if (Math.hypot(x - CAMP.x, y - CAMP.y) < 60) a -= 0.4;
  }
  return segs;
}

const NODE_KINDS = {
  birch: { yield: 'wood', hp: 4, per: 1, radius: 13, regrow: 1 },
  stone: { yield: 'stone', hp: 6, per: 1, radius: 15, regrow: 0 },
  peatbank: { yield: 'peat', hp: 4, per: 1, radius: 16, regrow: 1 },
  reeds: { yield: 'reed', hp: 3, per: 1, radius: 11, regrow: 1 },
  bilberry: { yield: 'berries', hp: 2, per: 2, radius: 12, regrow: 1 },
};
export { NODE_KINDS };

/** Generate the moor: ground, track, and the scattered resource nodes and standing stones. */
export function generateMoor(seed) {
  const rng = makeRng(seed * 7 + 3);
  const world = { seed, track: [], nodes: [], stones: [], tufts: [], ground: null };
  world.track = laySheepTrack(rng);
  const tries = 5200;
  for (let i = 0; i < tries; i++) {
    const x = rng.range(80, WORLD.w - 80), y = rng.range(80, WORLD.h - 80);
    if (Math.hypot(x - CAMP.x, y - CAMP.y) < 95) continue;
    if (trackDistance(world, x, y) < 16) continue;
    const t = terrainAt(world, x, y);
    let kind = null;
    const roll = rng();
    if (t.band === 'water') { if (t.e > 0.30 && roll < 0.22) kind = 'reeds'; }
    else if (t.band === 'peat') { kind = roll < 0.30 ? 'peatbank' : roll < 0.40 ? 'reeds' : null; }
    else if (t.band === 'rock') { kind = roll < 0.30 ? 'stone' : null; }
    else if (t.band === 'heather') { kind = roll < 0.07 ? 'birch' : roll < 0.15 ? 'bilberry' : roll < 0.18 ? 'stone' : null; }
    else { kind = roll < 0.11 ? 'birch' : roll < 0.15 ? 'bilberry' : roll < 0.17 ? 'stone' : null; }
    if (!kind) continue;
    const def = NODE_KINDS[kind];
    if (world.nodes.some((n) => Math.abs(n.x - x) < 30 && Math.abs(n.y - y) < 30)) continue;
    world.nodes.push({ kind, x, y, hp: def.hp, max: def.hp, left: def.hp * def.per, r: def.radius, var: rng(), dead: false, regrowAt: 0, shake: 0 });
  }
  // Standing stones: a broken ring on the high ground north of camp, a landmark and the wraiths' door.
  for (let i = 0; i < 9; i++) {
    if (i === 3 || i === 6) continue;
    const a = (i / 9) * Math.PI * 2;
    world.stones.push({ x: CAMP.x + 520 + Math.cos(a) * 90, y: CAMP.y - 620 + Math.sin(a) * 62, h: rng.range(30, 46), lean: rng.range(-0.12, 0.12) });
  }
  for (let i = 0; i < 9000; i++) {
    const x = rng.range(0, WORLD.w), y = rng.range(0, WORLD.h);
    const t = terrainAt(world, x, y);
    if (t.band === 'water') continue;
    world.tufts.push({ x, y, band: t.band, v: rng() });
  }
  world.tufts.sort((a, b) => a.y - b.y);
  world.ground = paintGround(world);
  return world;
}

export function nodesNear(world, x, y, r) {
  return world.nodes.filter((n) => !n.dead && Math.abs(n.x - x) < r + n.r && Math.abs(n.y - y) < r + n.r && Math.hypot(n.x - x, n.y - y) < r + n.r);
}
