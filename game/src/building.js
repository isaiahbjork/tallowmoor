// building.js — what the keeper raises on the moor: the hearth (fed wood or peat, its light is the
// only safe ground at night), palisade walls the hounds must chew through, stake traps, tallow
// lanterns and the peat rack that turns wet peat into the long-burning fuel.

import { countOf, takeItem, addItem } from './crafting.js';

export const STRUCTURES = {
  palisade: { name: 'Palisade', key: '1', cost: { wood: 3 }, hp: 70, why: 'hounds must chew through' },
  stakes: { name: 'Stake trap', key: '2', cost: { wood: 2, stone: 1 }, hp: 1, why: '30 dmg to the first hound' },
  lantern: { name: 'Tallow lantern', key: '3', cost: { wood: 2, stone: 2 }, hp: 40, why: 'light away from the fire' },
  rack: { name: 'Peat rack', key: '4', cost: { wood: 3, reed: 2 }, hp: 40, why: 'dries peat: 120 s fuel' },
  hearth: { name: 'Hearth', key: '5', cost: { stone: 4, wood: 2 }, hp: 999, why: 'a second fire' },
};
export const BUILD_ORDER = ['palisade', 'stakes', 'lantern', 'rack', 'hearth'];

export const FUEL = { wood: 40, drypeat: 120, peat: 14 };
export const HEARTH_MAX = 300;

export function makeStructure(kind, x, y, angle = 0) {
  const s = { kind, x, y, angle, hp: STRUCTURES[kind].hp, max: STRUCTURES[kind].hp, hit: 0, t: 0 };
  if (kind === 'hearth') s.fuel = 90;
  if (kind === 'lantern') s.fuel = 0;
  if (kind === 'rack') { s.wet = 0; s.dry = 0; s.timer = 0; }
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
  }
  return out;
}

export function canAfford(pack, kind) {
  return Object.entries(STRUCTURES[kind].cost).every(([id, n]) => countOf(pack, id) >= n);
}

export function payFor(pack, kind) {
  for (const [id, n] of Object.entries(STRUCTURES[kind].cost)) takeItem(pack, id, n);
}

/** Is this spot free to build on: not water, not on top of a node or another structure. */
export function placementOk(game, kind, x, y) {
  const t = game.terrain(x, y);
  if (t.band === 'water') return false;
  for (const s of game.structures) if (Math.hypot(s.x - x, s.y - y) < (kind === 'palisade' && s.kind === 'palisade' ? 20 : 26)) return false;
  for (const n of game.world.nodes) if (!n.dead && Math.hypot(n.x - x, n.y - y) < n.r + 12) return false;
  return Math.hypot(game.player.x - x, game.player.y - y) < 120;
}

/** Feed the nearest hearth from the pack: dry peat first (it burns longest), then wood, then wet peat. */
export function feedHearth(pack, h) {
  for (const id of ['drypeat', 'wood', 'peat']) {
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

/** Burn fuel, dry peat, wear lanterns; rain makes the hearth eat fuel faster. */
export function stepStructures(game, dt) {
  const rain = game.weather.rain;
  for (const s of game.structures) {
    s.t += dt;
    if (s.hit > 0) s.hit -= dt;
    if (s.kind === 'hearth' && s.fuel > 0) s.fuel = Math.max(0, s.fuel - dt * (1 + rain * 0.6));
    if (s.kind === 'lantern' && s.fuel > 0) s.fuel = Math.max(0, s.fuel - dt);
    if (s.kind === 'rack' && s.wet > 0) {
      s.timer += dt * (rain > 0.3 ? 0.4 : 1);
      if (s.timer >= 18) { s.timer = 0; s.wet--; s.dry++; }
    }
  }
  game.structures = game.structures.filter((s) => s.hp > 0);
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

export function solidPush(game, x, y, r) {
  let ox = 0, oy = 0, wall = null;
  for (const s of game.structures) {
    if (Math.abs(s.x - x) > 60 || Math.abs(s.y - y) > 60) continue;
    if (s.kind === 'palisade') {
      const p = wallPush(s, x + ox, y + oy, r);
      if (p) { ox += p.x; oy += p.y; wall = s; }
    } else if (s.kind !== 'stakes') {
      const d = Math.hypot(x + ox - s.x, y + oy - s.y), min = r + (s.kind === 'hearth' ? 14 : 9);
      if (d < min && d > 0.001) { ox += ((x + ox - s.x) / d) * (min - d); oy += ((y + oy - s.y) / d) * (min - d); }
    }
  }
  return { x: ox, y: oy, wall };
}
