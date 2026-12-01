// building.js — what the keeper raises on the moor: the hearth (fed wood or peat, its light is the
// only safe ground at night), palisade walls the hounds must chew through, stake traps, tallow
// lanterns and the peat rack that turns wet peat into the long-burning fuel. Then the cheaper
// answers that each cost something else: a thorn hedge (reed instead of a log, but it tears and
// breaks fast), a reed snare that catches hares for meat, fat and hide, a rain barrel that turns the
// rain that chills you into clean water, and a peat brazier, a small second fire that burns only
// dry peat.

import { countOf, takeItem, addItem } from './crafting.js';
import { damage } from './creatures.js';
import { popText } from './combat.js';

export const STRUCTURES = {
  palisade: { name: 'Palisade', key: '1', cost: { wood: 3 }, hp: 70, why: 'hounds must chew through' },
  stakes: { name: 'Stake trap', key: '2', cost: { wood: 2, stone: 1 }, hp: 1, why: '30 dmg to the first hound' },
  lantern: { name: 'Tallow lantern', key: '3', cost: { wood: 2, stone: 2 }, hp: 40, why: 'light past the fire' },
  rack: { name: 'Peat rack', key: '4', cost: { wood: 3, reed: 2 }, hp: 40, why: 'dries peat: 120 s fuel' },
  hearth: { name: 'Hearth', key: '5', cost: { stone: 4, wood: 2 }, hp: 999, why: 'a second fire' },
  thorns: { name: 'Thorn hedge', key: '6', cost: { wood: 2, reed: 2 }, hp: 30, why: 'tears hounds · frail' },
  snare: { name: 'Reed snare', key: '7', cost: { reed: 2, wood: 1 }, hp: 1, why: 'a hare: meat, fat, hide' },
  barrel: { name: 'Rain barrel', key: '8', cost: { wood: 3, stone: 1 }, hp: 40, why: 'rain fills 4 clean cups' },
  brazier: { name: 'Peat brazier', key: '', cost: { stone: 3, wood: 1 }, hp: 50, why: 'small fire on dry peat: 90 s' },
};
// digits 1–8 pick these in build mode; the brazier is defined but has no slot left
export const BUILD_ORDER = ['palisade', 'stakes', 'lantern', 'rack', 'hearth', 'thorns', 'snare', 'barrel'];

export const FUEL = { wood: 40, drypeat: 120, peat: 14, brick: 70, bundle: 150 };
export const HEARTH_MAX = 300;
export const BARREL_MAX = 4, BARREL_FILL = 12, BRAZIER_R = 95;

export function makeStructure(kind, x, y, angle = 0) {
  const s = { kind, x, y, angle, hp: STRUCTURES[kind].hp, max: STRUCTURES[kind].hp, hit: 0, t: 0 };
  if (kind === 'hearth') s.fuel = 90;
  if (kind === 'lantern') s.fuel = 0;
  if (kind === 'rack') { s.wet = 0; s.dry = 0; s.timer = 0; }
  if (kind === 'snare') s.caught = 0;
  if (kind === 'barrel') { s.water = 0; s.timer = 0; }
  if (kind === 'brazier') s.fuel = 0;
  return s;
}

/** Light radius a hearth throws for the fuel it holds: a low fire shrinks the safe ground. */
export function hearthRadius(h) {
  if (h.fuel <= 0) return 0;
  return 56 + Math.min(h.fuel, 200) * 0.6;
}

export function lightsOf(structures) {
  const out = [];
  for (const s of structures) {
    if (s.kind === 'hearth' && s.fuel > 0) out.push({ x: s.x, y: s.y - 6, r: hearthRadius(s), warm: 1, flicker: 1, src: s });
    if (s.kind === 'lantern' && s.fuel > 0) out.push({ x: s.x, y: s.y - 26, r: 92, warm: 0.7, flicker: 0.4, src: s });
    if (s.kind === 'brazier' && s.fuel > 0) out.push({ x: s.x, y: s.y - 14, r: BRAZIER_R, warm: 1, flicker: 0.8, src: s });
  }
  return out;
}

export function canAfford(pack, kind) {
  return Object.entries(STRUCTURES[kind].cost).every(([id, n]) => countOf(pack, id) >= n);
}

export function payFor(pack, kind) {
  for (const [id, n] of Object.entries(STRUCTURES[kind].cost)) takeItem(pack, id, n);
}

const LINE = { palisade: 1, thorns: 1 };

/** Is this spot free to build on: not water, not on top of a node or another structure. */
export function placementOk(game, kind, x, y) {
  const t = game.terrain(x, y);
  if (t.band === 'water') return false;
  for (const s of game.structures) if (Math.hypot(s.x - x, s.y - y) < (LINE[kind] && LINE[s.kind] ? 20 : 26)) return false;
  for (const n of game.world.nodes) if (!n.dead && Math.hypot(n.x - x, n.y - y) < n.r + 12) return false;
  return Math.hypot(game.player.x - x, game.player.y - y) < 120;
}

/** Feed the nearest hearth from the pack: dry peat first (it burns longest), then wood, then wet peat. */
export function feedHearth(pack, h) {
  for (const id of ['drypeat', 'brick', 'wood', 'bundle', 'peat']) {
    if (countOf(pack, id) > 0 && h.fuel < HEARTH_MAX - 10) {
      takeItem(pack, id, 1);
      h.fuel = Math.min(HEARTH_MAX, h.fuel + FUEL[id]);
      return id;
    }
  }
  return null;
}

export function fillLantern(pack, l) {
  if (countOf(pack, 'tallow') < 1) return false;
  takeItem(pack, 'tallow', 1);
  l.fuel += 90;
  return true;
}

/** The brazier burns only dry peat: one block for 90 s of a small warm light. */
export function feedBrazier(pack, b) {
  if (countOf(pack, 'drypeat') < 1 || b.fuel > 240) return false;
  takeItem(pack, 'drypeat', 1);
  b.fuel += 90;
  return true;
}

export function loadRack(pack, r) {
  const n = Math.min(countOf(pack, 'peat'), 6 - r.wet - r.dry);
  if (n <= 0) return 0;
  takeItem(pack, 'peat', n);
  r.wet += n;
  return n;
}

export function emptyRack(pack, r) {
  if (r.dry <= 0) return 0;
  const left = addItem(pack, 'drypeat', r.dry);
  const got = r.dry - left;
  r.dry = left;
  return got;
}

/** Would all of these fit in the pack? Tried on a copy so a full pack loses nothing. */
function fits(pack, list) {
  const copy = { slots: pack.slots.map((s) => (s ? { ...s } : null)), sel: pack.sel };
  return list.every(([id, n]) => addItem(copy, id, n) === 0);
}

/** E on a snare: take the caught hare as meat, fat and hide, and the snare sets itself again. */
export function useSnare(pack, s) {
  if (!s.caught) return { ok: false, text: 'SNARE SET · NO HARE YET' };
  const catchList = [['meat', 1], ['fat', 1], ['hide', 1]];
  if (!fits(pack, catchList)) return { ok: false, text: 'PACK FULL' };
  for (const [id, n] of catchList) addItem(pack, id, n);
  s.caught = 0;
  return { ok: true, text: '+1 RAW · +1 FAT · +1 HIDE' };
}

/** E on a rain barrel: draw its clean water into horn cups, as good as boiled. */
export function useBarrel(pack, s) {
  if (s.water < 1) return { ok: false, text: 'BARREL DRY · IT FILLS IN THE RAIN' };
  const left = addItem(pack, 'water', s.water);
  const got = s.water - left;
  s.water = left;
  if (!got) return { ok: false, text: 'PACK FULL' };
  return { ok: true, text: `+${got} CLEAN WATER` };
}

/** Burn fuel, dry peat, wear lanterns; rain makes the hearth eat fuel faster and fills the barrels;
 *  snares take the hares that wander in; thorn hedges tear the hounds pressed against them. */
export function stepStructures(game, dt) {
  const rain = game.weather.rain;
  for (const s of game.structures) {
    s.t += dt;
    if (s.hit > 0) s.hit -= dt;
    if (s.kind === 'hearth' && s.fuel > 0) s.fuel = Math.max(0, s.fuel - dt * (1 + rain * 0.6));
    if (s.kind === 'lantern' && s.fuel > 0) s.fuel = Math.max(0, s.fuel - dt);
    if (s.kind === 'brazier' && s.fuel > 0) s.fuel = Math.max(0, s.fuel - dt * (1 + rain * 0.4));
    if (s.kind === 'rack' && s.wet > 0) {
      s.timer += dt * (rain > 0.3 ? 0.4 : 1);
      if (s.timer >= 18) { s.timer = 0; s.wet--; s.dry++; }
    }
    if (s.kind === 'barrel' && rain > 0.3 && s.water < BARREL_MAX) {
      s.timer += dt * Math.min(1.5, rain + 0.3);
      if (s.timer >= BARREL_FILL) { s.timer = 0; s.water++; }
    }
    if (s.kind === 'snare' && !s.caught) stepSnare(game, s, dt);
    if (s.kind === 'thorns') stepThorns(game, s, dt);
  }
  game.structures = game.structures.filter((s) => s.hp > 0);
}

/** A grazing hare is drawn to the snare's bait; one that comes within 14 is caught. */
function stepSnare(game, s, dt) {
  for (const c of game.creatures) {
    if (c.kind !== 'hare' || c.dead) continue;
    const d = Math.hypot(c.x - s.x, c.y - s.y);
    if (d < 14) {
      c.dead = true; c.deadAt = c.t; s.caught = 1;
      popText(game, s.x, s.y - 26, 'HARE SNARED', '#fff1c8');
      return;
    }
    if (d < 110 && c.state !== 'flee') {
      c.vx += ((s.x - c.x) / d) * 90 * dt;
      c.vy += ((s.y - c.y) / d) * 90 * dt;
    }
  }
}

/** A hound pressed against the thorns is torn: 3 damage every half second (6/s). */
function stepThorns(game, s, dt) {
  for (const c of game.creatures) {
    if (c.kind !== 'hound' || c.dead) continue;
    if (Math.abs(c.x - s.x) > 50 || Math.abs(c.y - s.y) > 50) continue;
    if (!wallPush(s, c.x, c.y, c.r + 12)) continue;
    c.thornT = (c.thornT || 0) + dt;
    if (c.thornT >= 0.5) {
      c.thornT = 0;
      s.hit = 0.15;
      damage(game, c, 3, Math.atan2(c.y - s.y, c.x - s.x), 'thorns');
    }
  }
}

/** Circle against a palisade's stake line: returns the push-out vector or null. */
export function wallPush(s, x, y, r) {
  const half = 20;
  const cx = Math.cos(s.angle), cy = Math.sin(s.angle);
  const t = Math.max(-half, Math.min(half, (x - s.x) * cx + (y - s.y) * cy));
  const px = s.x + cx * t, py = s.y + cy * t;
  const d = Math.hypot(x - px, y - py);
  const min = r + 6;
  if (d >= min) return null;
  const nx = d > 0.001 ? (x - px) / d : -cy, ny = d > 0.001 ? (y - py) / d : cx;
  return { x: nx * (min - d), y: ny * (min - d) };
}

/** Palisades and thorn hedges block along their line (and are what a hound chews); stakes and snares
 *  lie flat; everything else is a small round solid. */
export function solidPush(game, x, y, r) {
  let ox = 0, oy = 0, wall = null;
  for (const s of game.structures) {
    if (Math.abs(s.x - x) > 60 || Math.abs(s.y - y) > 60) continue;
    if (LINE[s.kind]) {
      const p = wallPush(s, x + ox, y + oy, r);
      if (p) { ox += p.x; oy += p.y; wall = s; }
    } else if (s.kind !== 'stakes' && s.kind !== 'snare') {
      const d = Math.hypot(x + ox - s.x, y + oy - s.y), min = r + (s.kind === 'hearth' ? 14 : s.kind === 'barrel' ? 11 : 9);
      if (d < min && d > 0.001) { ox += ((x + ox - s.x) / d) * (min - d); oy += ((y + oy - s.y) / d) * (min - d); }
    }
  }
  return { x: ox, y: oy, wall };
}
