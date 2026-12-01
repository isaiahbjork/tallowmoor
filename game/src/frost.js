// frost.js — THE LONG COLD, the second clock: every night is colder than the last. From night four rime
// whitens the heather and the keeper loses warmth faster; from night five the Black Pools freeze hard,
// so the keeper and the hounds cross them at a walk and the water must be broken out with the axe.

import { terrainAt, valueNoise, fbm, makeRng, WORLD } from './moor.js';

/** The seven nights' lows, for the almanac calendar. rime / frozen say what the night brings. */
export const FROST_NIGHTS = [
  { n: 1, temp: 5, rime: false, frozen: false, note: '' },
  { n: 2, temp: 3, rime: false, frozen: false, note: '' },
  { n: 3, temp: 1, rime: false, frozen: false, note: '' },
  { n: 4, temp: -2, rime: true, frozen: false, note: 'rime on the heather. The cold bites faster.' },
  { n: 5, temp: -4, rime: true, frozen: true, note: 'the pools freeze. Hounds cross the ice.' },
  { n: 6, temp: -7, rime: true, frozen: true, note: 'hard frost. Break the ice with the axe to drink.' },
  { n: 7, temp: -9, rime: true, frozen: true, note: 'the long cold. Out of the light, you freeze.' },
];

const SWING = 6; // how much warmer the afternoon is than the night's low
const COLDEST = 0.97; // the coldest hour is just before dawn
const FREEZE_FROM = 4.52, FREEZE_AT = 4.6; // in days: the pools skin over at dusk on day five, hard by nightfall
// the day's warmth 0..1 by fraction of the day: cold at dawn, warmest in the early afternoon, falling fast at dusk
const WARM_KEYS = [[0, 0.03], [0.06, 0.12], [0.2, 0.6], [0.38, 1], [0.5, 0.82], [0.6, 0.42], [0.7, 0.2], [0.85, 0.06], [COLDEST, 0], [1, 0.03]];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
function smooth(a, b, x) { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }

function warmthOfDay(frac) {
  for (let i = 1; i < WARM_KEYS.length; i++) {
    const [f1, w1] = WARM_KEYS[i];
    if (frac <= f1) {
      const [f0, w0] = WARM_KEYS[i - 1];
      return w0 + (w1 - w0) * smooth(f0, f1, frac);
    }
  }
  return WARM_KEYS[WARM_KEYS.length - 1][1];
}

/** The night's low as a smooth trend over the whole run: night n's low lands at its coldest hour. */
function lowAt(T) {
  const L = FROST_NIGHTS;
  const k0 = COLDEST; // night 1's coldest hour, in days since the start
  if (T <= k0) return L[0].temp;
  const i = Math.floor(T - k0);
  if (i >= L.length - 1) return L[L.length - 1].temp;
  return L[i].temp + (L[i + 1].temp - L[i].temp) * (T - k0 - i);
}

/** The night whose frost is on the ground now: tonight from dusk on, last night until then. */
function frostNight(c) {
  return c.phase === 'NIGHT' || c.phase === 'DUSK' ? c.day : c.day - 1;
}

/** Everything the cold is doing at one instant of the clock. */
export function frostOf(clockNow) {
  const c = clockNow;
  const T = (c.day - 1) + c.frac;
  const temp = lowAt(T) + SWING * warmthOfDay(c.frac);
  const n = frostNight(c);
  const rime = n >= 4 ? clamp01((3 - temp) / 10) : 0;
  const ice = smooth(FREEZE_FROM, FREEZE_AT, T);
  const frozen = ice >= 0.5;
  let label = '';
  if (frozen) label = temp <= -3 ? 'HARD FROST · POOLS FROZEN' : 'POOLS FROZEN';
  else if (c.day === 5 && c.frac >= 0.3) label = 'POOLS FREEZE TONIGHT';
  else if (rime > 0.05) label = 'RIME ON THE HEATHER';
  else if (c.day === 4 && c.frac >= 0.3) label = 'FROST TONIGHT';
  return { temp, rime, ice, frozen, label };
}

/** Extra warmth lost per second to the cold, on top of the night air: none until night four. */
export function warmthChill(clockNow) {
  if (frostNight(clockNow) < 4) return 0;
  const { temp } = frostOf(clockNow);
  return Math.min(0.9, Math.max(0, (2 - temp) * 0.08));
}

const deg = (t) => `${t < 0 ? '−' : ''}${Math.abs(Math.round(t))}°C`;

/** One line for the almanac or the HUD about the night that is coming (or here). */
export function frostNote(clockNow) {
  const n = Math.min(7, Math.max(1, clockNow.day));
  const N = FROST_NIGHTS[n - 1];
  return N.note ? `Night ${n}: ${N.note}` : `Night ${n}: a low of ${deg(N.temp)}.`;
}

// ---- the frozen ground -----------------------------------------------------------------------------

const STEP = 4; // ground pixels per sample in the low-res pass (8 world units)

function canvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return cv;
}

/**
 * One low-res pass over the moor (8 world units a sample): the ice layer (pale where shallow, a darker
 * glassy blue over the deep pools, snow dusting the shore) and the rime layer (frost on everything that
 * is not water, heaviest on the heather and grass and in a snowy rim around the pools). Cached on world.
 */
function bakeLayers(world) {
  if (world._frostLayers) return world._frostLayers;
  const sc = WORLD.groundScale, s = world.seed;
  const W = Math.ceil(WORLD.w / sc), H = Math.ceil(WORLD.h / sc);
  const LW = Math.ceil(W / STEP), LH = Math.ceil(H / STEP);
  const ice = canvas(LW, LH), rime = canvas(LW, LH);
  const ig = ice.getContext('2d'), rg = rime.getContext('2d');
  const id = ig.createImageData(LW, LH), rd = rg.createImageData(LW, LH);
  const mask = new Float32Array(LW * LH);
  const u = STEP * sc;
  for (let py = 0; py < LH; py++) {
    for (let px = 0; px < LW; px++) {
      const x = (px + 0.5) * u, y = (py + 0.5) * u;
      const { e, m, band } = terrainAt(world, x, y);
      const i = py * LW + px, o = i * 4;
      const a = 1 - smooth(0.322, 0.338, e); // ice amount, soft across the shore
      mask[i] = a;
      if (a > 0) {
        const depth = clamp01((0.33 - e) / 0.08);
        const mott = valueNoise(x / 70, y / 70, s + 41);
        const streak = valueNoise(x / 110, y / 16, s + 43);
        // shallow ice is milky white-blue; over the deep pools it goes clear and dark like black ice
        let r = 212 - depth * 58, gr = 226 - depth * 46, b = 236 - depth * 30;
        r += (mott - 0.5) * 34; gr += (mott - 0.5) * 26; b += (mott - 0.5) * 16;
        // patches of clear black ice where the wind swept the snow off, darkest over deep water
        const clear = smooth(0.5, 0.66, fbm(x / 210, y / 210, s + 59, 3)) * (0.45 + 0.55 * depth);
        r += (104 - r) * clear * 0.7; gr += (138 - gr) * clear * 0.7; b += (166 - b) * clear * 0.7;
        if (streak > 0.62) { const k = (streak - 0.62) * 1.6; r += 34 * k; gr += 28 * k; b += 18 * k; }
        // snow blown onto the ice at the shore and in drifts
        const drift = fbm(x / 150, y / 150, s + 47, 2);
        const snow = Math.max(smooth(0.305, 0.33, e) * (0.55 + mott * 0.45), smooth(0.6, 0.72, drift) * 0.8);
        r += (240 - r) * snow; gr += (244 - gr) * snow; b += (248 - b) * snow;
        id.data[o] = r; id.data[o + 1] = gr; id.data[o + 2] = b; id.data[o + 3] = 255 * a;
      }
      // rime: frost on the vegetation, a snowy rim around the pools, thin on peat and rock
      const patch = valueNoise(x / 46, y / 46, s + 53);
      let ra = band === 'heather' ? 0.36 : band === 'grass' ? 0.3 : 0.2;
      ra *= 0.2 + smooth(0.3, 0.75, patch) * 0.9; // in patches, so the heather and the grass still show
      if (band === 'heather') ra *= 0.85 + m * 0.3;
      ra = Math.max(ra, (1 - smooth(0.33, 0.35, e)) * 0.6); // snow on the shore
      ra *= 1 - a;
      rd.data[o] = 232; rd.data[o + 1] = 240; rd.data[o + 2] = 250; rd.data[o + 3] = 255 * clamp01(ra);
    }
  }
  ig.putImageData(id, 0, 0);
  rg.putImageData(rd, 0, 0);
  world._frostLayers = { ice, rime, mask, LW, LH, W, H };
  return world._frostLayers;
}

/**
 * The ground as it lies frozen: the painted moor, lightly rimed, with the pools turned to pale cracked
 * ice and snow on their shores. Same size as world.ground; painted once and cached on world.frozenGround.
 */
export function frozenGround(world) {
  if (world.frozenGround) return world.frozenGround;
  const L = bakeLayers(world);
  const { W, H, LW, LH, mask } = L;
  const out = canvas(W, H);
  const og = out.getContext('2d');
  og.imageSmoothingEnabled = true;
  og.imageSmoothingQuality = 'high';
  og.drawImage(world.ground, 0, 0, W, H);
  og.globalAlpha = 0.4;
  og.drawImage(L.rime, 0, 0, LW, LH, 0, 0, LW * STEP, LH * STEP);
  og.globalAlpha = 1;
  og.drawImage(L.ice, 0, 0, LW, LH, 0, 0, LW * STEP, LH * STEP);

  // cracks and trapped bubbles, drawn on their own sheet and then clipped to the ice
  const rng = makeRng(world.seed * 13 + 5);
  const cr = canvas(W, H);
  const cg = cr.getContext('2d');
  cg.lineCap = 'round'; cg.lineJoin = 'round';
  const iceAt = (gx, gy) => {
    const px = Math.floor(gx / STEP), py = Math.floor(gy / STEP);
    return px < 0 || py < 0 || px >= LW || py >= LH ? 0 : mask[py * LW + px];
  };
  const walk = (x, y, a, n, len) => {
    const pts = [[x, y]];
    for (let k = 0; k < n; k++) {
      a += rng.range(-0.55, 0.55);
      x += Math.cos(a) * len * rng.range(0.6, 1.3); y += Math.sin(a) * len * rng.range(0.6, 1.3);
      pts.push([x, y]);
    }
    return pts;
  };
  const cracks = [];
  let water = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i] > 0.9) water++;
  const want = Math.floor(water / 120);
  for (let t = 0, made = 0; t < want * 6 && made < want; t++) {
    const x = rng() * W, y = rng() * H;
    if (iceAt(x, y) < 0.9) continue;
    made++;
    const a = rng() * Math.PI * 2;
    const main = walk(x, y, a, 4 + Math.floor(rng() * 6), rng.range(5, 11));
    cracks.push(main);
    // one or two branches off the main crack, the way a sheet splits under weight
    const nb = rng() < 0.7 ? 1 + Math.floor(rng() * 2) : 0;
    for (let b = 0; b < nb; b++) {
      const [bx, by] = main[1 + Math.floor(rng() * (main.length - 1))];
      cracks.push(walk(bx, by, a + (rng() < 0.5 ? 1 : -1) * rng.range(0.7, 1.4), 2 + Math.floor(rng() * 3), rng.range(3, 7)));
    }
  }
  const strokeAll = (style, width, dx, dy) => {
    cg.strokeStyle = style; cg.lineWidth = width;
    cg.beginPath();
    for (const pts of cracks) {
      cg.moveTo(pts[0][0] + dx, pts[0][1] + dy);
      for (let k = 1; k < pts.length; k++) cg.lineTo(pts[k][0] + dx, pts[k][1] + dy);
    }
    cg.stroke();
  };
  strokeAll('rgba(250,253,255,0.5)', 1.1, 0.5, 0.6); // the lit lip of each crack
  strokeAll('rgba(40,66,98,0.55)', 0.65, 0, 0); // the dark split itself
  // a fine craze of hairline cracks between the big ones
  const main = cracks.length;
  for (let i = 0; i < want * 3; i++) {
    const x = rng() * W, y = rng() * H;
    if (iceAt(x, y) < 0.9) continue;
    cracks.push(walk(x, y, rng() * Math.PI * 2, 2 + Math.floor(rng() * 2), rng.range(2, 4)));
  }
  cracks.splice(0, main);
  strokeAll('rgba(52,80,112,0.35)', 0.45, 0, 0);
  for (let i = 0; i < want * 4; i++) {
    const x = rng() * W, y = rng() * H;
    if (iceAt(x, y) < 0.8) continue;
    cg.fillStyle = `rgba(245,250,255,${rng.range(0.3, 0.7)})`;
    cg.beginPath(); cg.arc(x, y, rng.range(0.4, 1.2), 0, Math.PI * 2); cg.fill();
  }
  cg.globalCompositeOperation = 'destination-in';
  cg.imageSmoothingEnabled = true;
  cg.drawImage(L.ice, 0, 0, LW, LH, 0, 0, LW * STEP, LH * STEP);
  og.drawImage(cr, 0, 0);
  world.frozenGround = out;
  return out;
}

/** Crossfade the frozen ground over the moor as the pools freeze (call right after drawGround). */
export function drawIce(g, game, cam, view) {
  const f = game.frost || frostOf(game.clockNow);
  if (f.ice <= 0.01) return;
  const fg = frozenGround(game.world);
  const sc = WORLD.groundScale;
  const x0 = cam.x - view.w / 2, y0 = cam.y - view.h / 2;
  g.save();
  g.globalAlpha = f.ice;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(fg, x0 / sc, y0 / sc, view.w / sc, view.h / sc, x0, y0, view.w, view.h);
  g.restore();
}

// ---- the rime pass ----------------------------------------------------------------------------------

const BUCKET = 200;

/** Frost crystals scattered over the dry ground, bucketed by area so a frame only walks what it sees. */
function rimeSpecks(world) {
  if (world._rimeSpecks) return world._rimeSpecks;
  const rng = makeRng(world.seed * 31 + 17);
  const n = Math.ceil(WORLD.w / BUCKET);
  const buckets = Array.from({ length: n * n }, () => []);
  for (let i = 0; i < 12000; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (terrainAt(world, x, y).e < 0.336) continue;
    buckets[Math.floor(y / BUCKET) * n + Math.floor(x / BUCKET)].push({
      x, y, v: rng(), s: rng.range(0.9, 2.2), ph: rng() * Math.PI * 2, glint: rng() < 0.14,
    });
  }
  world._rimeSpecks = { buckets, n };
  return world._rimeSpecks;
}

let edgeCv = null;
/** Breath-frost for the screen edges: a pale rim with frost ferns growing in from the borders. Built once. */
function edgeFrost() {
  if (edgeCv) return edgeCv;
  const W = 512, H = 320;
  edgeCv = canvas(W, H);
  const eg = edgeCv.getContext('2d');
  const grd = eg.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.52);
  grd.addColorStop(0, 'rgba(214,232,250,0)');
  grd.addColorStop(0.6, 'rgba(214,232,250,0.07)');
  grd.addColorStop(1, 'rgba(230,242,255,0.42)');
  eg.fillStyle = grd; eg.fillRect(0, 0, W, H);
  const rng = makeRng(9001);
  eg.lineCap = 'round';
  const fern = (x, y, a, len, w, depth) => {
    let px = x, py = y;
    eg.lineWidth = w;
    for (let k = 0; k < len; k += 3) {
      a += rng.range(-0.18, 0.18);
      const nx = px + Math.cos(a) * 3, ny = py + Math.sin(a) * 3;
      eg.beginPath(); eg.moveTo(px, py); eg.lineTo(nx, ny); eg.stroke();
      if (depth > 0 && k % 9 === 0 && k > 0) {
        for (const side of [-1, 1]) {
          if (rng() < 0.75) fern(nx, ny, a + side * rng.range(0.8, 1.2), len * rng.range(0.25, 0.45), w * 0.7, depth - 1);
        }
      }
      px = nx; py = ny;
    }
  };
  for (let i = 0; i < 46; i++) {
    // seeds along the four borders, crowded toward the corners where frost grows first
    const side = i % 4, u = rng(), cu = u < 0.5 ? Math.pow(u * 2, 2.2) / 2 : 1 - Math.pow((1 - u) * 2, 2.2) / 2;
    const x = side === 0 ? cu * W : side === 1 ? W : side === 2 ? cu * W : 0;
    const y = side === 0 ? 0 : side === 1 ? cu * H : side === 2 ? H : cu * H;
    const a = Math.atan2(H / 2 - y, W / 2 - x) + rng.range(-0.5, 0.5);
    const corner = Math.min(cu, 1 - cu) < 0.2;
    eg.strokeStyle = `rgba(240,248,255,${rng.range(0.25, 0.5)})`;
    fern(x, y, a, (corner ? 40 : 18) + rng() * (corner ? 50 : 22), 1.1, 2);
  }
  return edgeCv;
}

/**
 * World-space frost pass, after the ground and tufts and before the entities: a white rime wash over the
 * dry ground, frost crystals that glint as you pass, and breath-frost creeping in at the screen edges.
 */
export function drawRime(g, game, cam, view) {
  const f = game.frost || frostOf(game.clockNow);
  const rime = f.rime;
  if (rime <= 0.01) return;
  const world = game.world, t = game.time;
  const L = bakeLayers(world);
  const u = STEP * WORLD.groundScale;
  const x0 = cam.x - view.w / 2, y0 = cam.y - view.h / 2;
  g.save();
  g.imageSmoothingEnabled = true;
  // the wash: frost lies white on the heather and grass and thick at the pools' shore
  g.globalAlpha = Math.min(0.8, rime * 0.8);
  g.drawImage(L.rime, x0 / u, y0 / u, view.w / u, view.h / u, x0, y0, view.w, view.h);
  // the crystals: more of them the harder the frost, a few catching the light at any moment
  const sp = rimeSpecks(world), n = sp.n;
  const bx0 = Math.max(0, Math.floor(x0 / BUCKET)), bx1 = Math.min(n - 1, Math.floor((x0 + view.w) / BUCKET));
  const by0 = Math.max(0, Math.floor(y0 / BUCKET)), by1 = Math.min(n - 1, Math.floor((y0 + view.h) / BUCKET));
  g.fillStyle = '#eef6ff';
  for (let by = by0; by <= by1; by++) {
    for (let bx = bx0; bx <= bx1; bx++) {
      for (const c of sp.buckets[by * n + bx]) {
        if (c.v > rime) continue;
        if (c.x < x0 || c.y < y0 || c.x > x0 + view.w || c.y > y0 + view.h) continue;
        const tw = Math.sin(t * 1.6 + c.ph);
        g.globalAlpha = 0.45 + 0.35 * rime + 0.2 * tw;
        const s = c.s;
        g.fillRect(c.x - s, c.y - 0.45, s * 2, 0.9);
        g.fillRect(c.x - 0.45, c.y - s, 0.9, s * 2);
        if (c.glint && tw > 0.55) {
          // a glint: a long four-point star with a soft core
          const k = (tw - 0.55) / 0.45, L2 = s * (2 + 3 * k);
          g.globalAlpha = 0.5 + 0.5 * k;
          g.fillRect(c.x - L2, c.y - 0.35, L2 * 2, 0.7);
          g.fillRect(c.x - 0.35, c.y - L2, 0.7, L2 * 2);
          g.globalAlpha = 0.35 * k;
          g.beginPath(); g.arc(c.x, c.y, s * 1.3, 0, Math.PI * 2); g.fill();
        }
      }
    }
  }
  // breath-frost on the edges of the view, growing with the cold
  g.globalAlpha = Math.min(1, rime * 0.75);
  g.drawImage(edgeFrost(), x0, y0, view.w, view.h);
  g.restore();
}
