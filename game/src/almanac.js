// almanac.js — the keeper's almanac (J): one page that holds the whole moor. Every creature drawn with
// its habits and what answers it, every recipe and building with its cost, and what each of the seven
// nights sends, so a player can plan the fire-or-wall trade before the dark makes it for them.

import { ITEMS, RECIPES, costText } from './crafting.js';
import { STRUCTURES, BUILD_ORDER, FUEL } from './building.js';
import { drawHound, drawWraith, drawAdder, drawHare, drawIcon } from './art.js';
import { panel } from './hud.js';
import { FROST_NIGHTS } from './frost.js';

const CREAM = '#f3e8d2', DIM = 'rgba(243,232,210,0.6)', GOLD = '#e9b45c', GREEN = '#a9d38a';
const F = (w, s) => `${w} ${s}px "Barlow Condensed"`;
const SERIF = (w, s, it = false) => `${it ? 'italic ' : ''}${w} ${s}px "Fraunces"`;

const BESTIARY = [
  { kind: 'hound', name: 'MOORHOUND', col: '#ff7a5e', meta: 'NIGHT 1 ON · 34 HP · BITE 12 · PACKS OF 2–8', habit: 'Circles the edge of the light, winds up, lunges.', answers: ['TORCH TURNS IT', 'PALISADE', 'STAKES −30'] },
  { kind: 'wraith', name: 'PEAT WRAITH', col: '#bcd6ff', meta: 'NIGHT 2 ON · 60 HP · DRINKS FUEL', habit: 'Drifts to the nearest flame and drinks it dry.', answers: ['TORCH ×3 DMG', 'A FED FIRE'] },
  { kind: 'adder', name: 'BOG ADDER', col: '#d8e07a', meta: 'BY DAY · IN HEATHER · BITE 8 + POISON', habit: 'Coils unseen, rears at seven metres, strikes at three.', answers: ['SPEAR REACH', 'ROLL CLEAR'] },
  { kind: 'hare', name: 'MOOR HARE', col: '#dcc8a4', meta: 'BY DAY · 8 HP · BOLTS', habit: 'Meat to roast at the hearth, fat to render to tallow.', answers: ['SPEAR', 'AXE'] },
  { kind: 'alpha', name: 'OLD BLACKMUZZLE', col: '#ff5a3a', meta: 'NIGHT 7 · 140 HP · BITE 22', habit: 'Howls up the pack, then charges in a line.', answers: ['ROLL ASIDE', 'LURE HIM TO A WALL', 'STAKES'] },
];

// creatures from beasts.js join the page through this list (set by main.js once the module loads)
export const EXTRA_BEASTS = [];

const NIGHTS = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
  n, hounds: Math.min(8, 1 + n), wraiths: n >= 5 ? 2 : n >= 2 ? 1 : 0, boss: n === 7,
}));

function text(g, s, x, y, font, color = CREAM, align = 'left') {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(s, x, y);
}

function rule(g, x, y, w) {
  const grd = g.createLinearGradient(x, 0, x + w, 0);
  grd.addColorStop(0, 'rgba(233,180,92,0)'); grd.addColorStop(0.15, 'rgba(233,180,92,0.6)'); grd.addColorStop(0.85, 'rgba(233,180,92,0.6)'); grd.addColorStop(1, 'rgba(233,180,92,0)');
  g.fillStyle = grd; g.fillRect(x, y, w, 1);
}

function heading(g, s, x, y, w) {
  text(g, s, x, y, F(700, 11), GOLD);
  g.fillStyle = 'rgba(233,180,92,0.35)'; g.fillRect(x, y + 4, w, 1);
}

function chip(g, s, x, y, col) {
  g.font = F(700, 8.5);
  const w = g.measureText(s).width + 10;
  g.fillStyle = 'rgba(169,211,138,0.12)'; g.beginPath(); g.roundRect(x, y - 9, w, 12, 6); g.fill();
  g.strokeStyle = col; g.globalAlpha = 0.7; g.lineWidth = 0.8; g.beginPath(); g.roundRect(x + 0.5, y - 8.5, w - 1, 11, 5.5); g.stroke(); g.globalAlpha = 1;
  text(g, s, x + 5, y, F(700, 8.5), col);
  return w + 4;
}

/** A creature drawn small inside a brass-ringed plate, the same sprite the moor uses. */
function portrait(g, e, x, y, t) {
  g.save();
  g.fillStyle = 'rgba(8,6,10,0.55)'; g.beginPath(); g.roundRect(x, y, 50, 50, 4); g.fill();
  g.strokeStyle = e.kind === 'alpha' ? 'rgba(255,90,58,0.7)' : 'rgba(233,180,92,0.5)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x + 0.5, y + 0.5, 49, 49, 4); g.stroke();
  g.beginPath(); g.roundRect(x + 1, y + 1, 48, 48, 4); g.clip();
  const glow = g.createRadialGradient(x + 25, y + 34, 2, x + 25, y + 34, 30);
  glow.addColorStop(0, 'rgba(255,150,70,0.22)'); glow.addColorStop(1, 'rgba(255,150,70,0)');
  g.fillStyle = glow; g.fillRect(x, y, 50, 50);
  const c = { x: 0, y: 0, vx: 0, vy: 0, t, face: Math.PI, state: 'windup', flash: 0, dead: false, seed: 0.3, hp: 1, max: 1 };
  if (e.draw) { g.translate(x + 25, y + 38); g.scale(e.scale || 1, e.scale || 1); e.draw(g, { ...c, kind: e.kind, state: e.state || 'idle' }, t); }
  else if (e.kind === 'hound' || e.kind === 'alpha') {
    const k = e.kind === 'alpha' ? 0.66 : 0.92;
    g.translate(x + 21, y + 40); g.scale(k, k); drawHound(g, { ...c, face: 0, alpha: e.kind === 'alpha' }, t);
  } else if (e.kind === 'wraith') { g.translate(x + 25, y + 47); g.scale(0.72, 0.72); drawWraith(g, c, t); }
  else if (e.kind === 'adder') { g.translate(x + 33, y + 31); g.scale(1.55, 1.55); drawAdder(g, { ...c, state: 'rear', face: Math.PI }, t); }
  else { g.translate(x + 25, y + 36); g.scale(1.35, 1.35); drawHare(g, { ...c, state: 'graze', face: 0 }, t); }
  g.restore();
}

export function drawAlmanac(g, game, view) {
  const W = view.w, H = view.h, t = game.time;
  g.fillStyle = 'rgba(8,6,12,0.62)'; g.fillRect(0, 0, W, H);
  const x0 = 22, y0 = 20, w0 = W - 44, h0 = H - 40;
  panel(g, x0, y0, w0, h0, 0.94);
  text(g, 'The Keeper\'s Almanac', x0 + 18, y0 + 32, SERIF(900, 25), CREAM);
  text(g, 'what walks the wet moor, what answers it, and what each night sends', x0 + 18, y0 + 48, SERIF(500, 10.5, true), GOLD);
  const c = game.clockNow;
  text(g, `${c.isNight ? 'NIGHT' : 'DAY'} ${c.day} OF 7 · J CLOSES · THE MOOR WAITS`, x0 + w0 - 18, y0 + 30, F(700, 10), DIM, 'right');
  rule(g, x0 + 10, y0 + 58, w0 - 20);

  // ---- bestiary
  const bx = x0 + 18, by = y0 + 78, bw = 262;
  const beasts = BESTIARY.concat(EXTRA_BEASTS);
  heading(g, `BESTIARY · ${beasts.length} THINGS THAT WALK THE MOOR`, bx, by, bw);
  // the rows close up as the bestiary grows, so every creature keeps its plate on the one page
  const bh = Math.min(65, Math.floor((y0 + h0 - by - 16) / beasts.length)), k = Math.min(1, (bh - 6) / 50);
  beasts.forEach((e, i) => {
    const y = by + 10 + i * bh;
    g.save(); g.translate(bx, y); g.scale(k, k); portrait(g, e, 0, 0, t); g.restore();
    const tx = bx + 50 * k + 9;
    text(g, e.name, tx, y + 10, F(700, 12), e.col);
    text(g, e.meta, tx, y + 20, F(600, 8.5), DIM);
    text(g, e.habit, tx, y + 31, SERIF(500, 8.5, true), CREAM);
    let cx = tx;
    for (const a of e.answers) cx += chip(g, a, cx, y + Math.min(49, bh - 6), e.kind === 'hare' ? '#dcc8a4' : GREEN);
  });

  // ---- recipes and buildings, one line each so the whole economy fits beside the bestiary
  const rx = bx + bw + 16, rw = 214;
  const rows = RECIPES.length + BUILD_ORDER.length;
  const rh = Math.min(26, Math.floor((y0 + h0 - by - 46) / rows));
  const line = (id, name, why, cost, y) => {
    drawIcon(g, id, rx + 8, y + 7, Math.min(10, rh * 0.45));
    text(g, name, rx + 21, y + 9, F(700, 10), CREAM);
    text(g, cost, rx + rw, y + 9, F(600, 8.5), DIM, 'right');
    if (rh >= 24) text(g, why, rx + 21, y + 19, SERIF(500, 8, true), GOLD);
    else {
      g.font = F(700, 10); const nw = g.measureText(name).width;
      g.font = F(600, 8.5); const cw = g.measureText(cost).width;
      g.font = SERIF(500, 8, true); const ww = g.measureText(why).width;
      if (27 + nw + ww + 8 + cw <= rw) text(g, why, rx + 27 + nw, y + 9, SERIF(500, 8, true), GOLD);
    }
  };
  heading(g, `CRAFT · ${RECIPES.length} RECIPES, EACH SPENDS TO SAVE`, rx, by, rw);
  RECIPES.forEach((r, i) => line(r.out, ITEMS[r.out].name, r.why, costText(r.cost) + (r.hearth ? ' @ FIRE' : ''), by + 10 + i * rh));
  const sy = by + 10 + RECIPES.length * rh + 16;
  heading(g, `BUILD · ${BUILD_ORDER.length} WORKS · WOOD HERE IS NOT BURNED`, rx, sy, rw);
  BUILD_ORDER.forEach((s, i) => line(s, STRUCTURES[s].name, STRUCTURES[s].why, costText(STRUCTURES[s].cost), sy + 10 + i * rh));

  // ---- the seven nights, then the fuel ledger and the weather
  const nx = rx + rw + 16, nw = x0 + w0 - 18 - nx;
  heading(g, 'THE SEVEN NIGHTS · THE LONG COLD', nx, by, nw);
  NIGHTS.forEach((n, i) => {
    const y = by + 12 + i * 25;
    const past = c.day > n.n, now = c.day === n.n;
    g.fillStyle = now ? 'rgba(233,180,92,0.16)' : 'rgba(0,0,0,0)'; g.fillRect(nx - 4, y - 1, nw + 8, 23);
    g.beginPath(); g.arc(nx + 9, y + 10, 8.5, 0, Math.PI * 2);
    g.fillStyle = n.boss ? 'rgba(255,90,58,0.25)' : past ? 'rgba(169,211,138,0.2)' : 'rgba(0,0,0,0.4)'; g.fill();
    g.strokeStyle = n.boss ? '#ff5a3a' : now ? GOLD : 'rgba(233,180,92,0.45)'; g.lineWidth = 1; g.stroke();
    text(g, String(n.n), nx + 9, y + 13.5, SERIF(800, 10), n.boss ? '#ffb090' : CREAM, 'center');
    text(g, `${n.hounds} hounds${n.wraiths ? ` · ${n.wraiths} wraith${n.wraiths > 1 ? 's' : ''}` : ''}`, nx + 24, y + 9, F(700, 10), CREAM);
    // the second clock: each night colder, rime from the fourth, the pools frozen from the fifth
    const fr = FROST_NIGHTS[n.n - 1];
    text(g, `${fr.temp < 0 ? '−' : ''}${Math.abs(fr.temp)}°C`, nx + nw, y + 9, F(700, 9.5), fr.temp <= 0 ? '#bfe0ff' : DIM, 'right');
    const note = n.boss ? 'and Old Blackmuzzle' : fr.frozen ? 'the pools freeze: hounds cross' : fr.rime ? 'rime: the cold bites faster' : n.n === 1 ? 'learn the edge of the light' : n.n === 2 ? 'the first wraith walks' : 'they come sooner each night';
    text(g, note, nx + 24, y + 19, SERIF(500, 8, true), n.boss ? '#ff8a6a' : fr.rime ? '#bfe0ff' : GOLD);
  });
  // every thing the moor gives has two uses, and the keeper gets only one of them
  const fy = by + 12 + 7 * 25 + 14;
  heading(g, 'TWO USES · YOU GET ONE', nx, fy, nw);
  [
    ['wood', 'Birch log', `${FUEL.wood} s of fire`, '⅓ of a wall'],
    ['peat', 'Wet peat', `${FUEL.peat} s now`, `dry it: ${FUEL.drypeat} s`],
    ['tallow', 'Tallow', '90 s of lantern', 'a bandage, +32'],
    ['meat', 'Raw hare', '+12 now, sickens', 'roast it: +38'],
  ].forEach(([id, name, a, b], i) => {
    const y = fy + 12 + i * 26;
    drawIcon(g, id, nx + 6, y + 6, 7);
    text(g, name, nx + 18, y + 9, F(700, 10), CREAM);
    text(g, a, nx + 18, y + 20, F(600, 8.5), '#ffcf8a');
    g.font = F(600, 8.5); const aw = g.measureText(a).width;
    text(g, 'or', nx + 24 + aw, y + 20, SERIF(500, 8, true), DIM);
    text(g, b, nx + 36 + aw, y + 20, F(600, 8.5), '#a9d38a');
  });
  text(g, 'Rain burns the fire faster and chills the keeper.', nx, fy + 12 + 4 * 26 + 8, SERIF(500, 8, true), GOLD);
  text(g, 'Frozen pools give water only to the axe.', nx, fy + 12 + 4 * 26 + 20, SERIF(500, 8, true), '#bfe0ff');
}
