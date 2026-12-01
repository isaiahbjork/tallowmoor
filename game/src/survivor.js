// survivor.js — the keeper: walking, sprinting and the dodge roll; health, hunger, thirst, warmth and
// stamina; and the swing that chops birch, cuts peat, scoops bog water or strikes whatever is closing in.
// A hide cloak in the pack takes 40% off the night-air and rain chill; bilberry tea quenches and warms.

import { ITEMS, addItem, selected, takeItem, countOf } from './crafting.js';
import { NODE_KINDS } from './moor.js';
import { solidPush } from './building.js';
import { hitCreature, popText, burst } from './combat.js';
import { sfx } from './sound.js';
import { warmthChill } from './frost.js';

const SPEED = 92, SPRINT = 1.55, ROLL_SPEED = 300;
const WORK = { birch: 2, stone: 3, peatbank: 2, reeds: 1, bilberry: 1 };

export function makeSurvivor(x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 0, aim: 0, r: 9,
    hp: 100, hunger: 82, thirst: 80, warmth: 90, stamina: 100,
    swing: 0, swingDir: 0, cool: 0, hurt: 0, roll: 0, rollDir: 0, step: 0,
    sick: 0, rates: { hunger: 0, thirst: 0, warmth: 0, hp: 0 }, cause: '', alive: true, lit: false,
  };
}

/** Is the keeper inside a light: a burning hearth, a lantern, or a lit torch in hand? */
export function inLight(game, x, y) {
  for (const l of game.lights) if (Math.hypot(l.x - x, l.y - y) < l.r * 0.82) return l;
  return null;
}

export function stepSurvivor(game, dt) {
  const p = game.player, inp = game.input;
  if (!p.alive) return;
  // --- movement
  let mx = 0, my = 0;
  if (inp.down('KeyW') || inp.down('ArrowUp')) my -= 1;
  if (inp.down('KeyS') || inp.down('ArrowDown')) my += 1;
  if (inp.down('KeyA') || inp.down('ArrowLeft')) mx -= 1;
  if (inp.down('KeyD') || inp.down('ArrowRight')) mx += 1;
  const len = Math.hypot(mx, my) || 1;
  mx /= len; my /= len;
  const sprinting = (inp.down('ShiftLeft') || inp.down('ShiftRight')) && p.stamina > 4 && (mx || my);
  if (inp.pressed('Space') && p.roll <= 0 && p.stamina >= 24) {
    p.roll = 0.26; p.stamina -= 24; p.rollDir = (mx || my) ? Math.atan2(my, mx) : p.aim; sfx('roll');
  }
  const terrain = game.terrain(p.x, p.y);
  const frozen = !!game.frost?.frozen;
  const bog = terrain.band === 'water' ? (frozen ? 1 : 0.45) : terrain.band === 'peat' ? 0.8 : 1;
  if (p.roll > 0) {
    p.roll -= dt;
    p.vx = Math.cos(p.rollDir) * ROLL_SPEED; p.vy = Math.sin(p.rollDir) * ROLL_SPEED;
  } else {
    const sp = SPEED * bog * (sprinting ? SPRINT : 1);
    p.vx += (mx * sp - p.vx) * Math.min(1, dt * 14);
    p.vy += (my * sp - p.vy) * Math.min(1, dt * 14);
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  const push = solidPush(game, p.x, p.y, p.r);
  p.x += push.x; p.y += push.y;
  p.x = Math.max(40, Math.min(3160, p.x)); p.y = Math.max(40, Math.min(3160, p.y));
  const moving = Math.hypot(p.vx, p.vy) > 20;
  if (moving) { p.step += dt * (sprinting ? 13 : 9); p.face = Math.atan2(p.vy, p.vx); }
  p.aim = Math.atan2(game.mouseWorld.y - p.y, game.mouseWorld.x - p.x);
  if (moving && Math.floor(p.step / Math.PI) !== Math.floor((p.step - dt * 9) / Math.PI)) sfx(terrain.band === 'peat' || terrain.band === 'water' ? 'squelch' : 'step');

  // --- stamina, hunger, warmth, health
  p.stamina = Math.min(100, Math.max(0, p.stamina + (sprinting ? -24 : 15) * dt));
  const clock = game.clockNow;
  const light = inLight(game, p.x, p.y);
  p.lit = !!light;
  const nearFire = game.lights.some((l) => l.warm >= 1 && Math.hypot(l.x - p.x, l.y - p.y) < l.r * 0.7);
  const hungerRate = -(0.2 + (sprinting ? 0.25 : 0));
  // the fire that warms you dries you out; rain in the open chills you but wets your mouth
  let thirstRate = -(0.24 + (sprinting ? 0.2 : 0)) - (nearFire ? 0.14 : 0);
  if (game.weather.rain > 0.3 && !nearFire) thirstRate += 0.3 * game.weather.rain;
  const air = clock.isNight ? -1.0 : clock.phase === 'DUSK' ? -0.4 : 0.35;
  // the hide cloak keeps out 40% of the air's chill and the rain's (not the bog's)
  p.cloaked = countOf(game.pack, 'cloak') > 0;
  const chill = Math.min(0, air) - game.weather.rain * 1.1;
  let warmRate = Math.max(0, air) + chill * (p.cloaked ? 0.6 : 1);
  if (terrain.band === 'water' && !frozen) warmRate -= 2.5;
  if (!nearFire) warmRate -= warmthChill(clock) * (p.cloaked ? 0.6 : 1);
  if (nearFire) warmRate = 6;
  else if (selected(game.pack)?.id === 'torch') warmRate += 0.8;
  let hpRate = 0;
  if (p.hunger <= 0) hpRate -= 1.1;
  if (p.warmth <= 0) hpRate -= 1.5;
  if (p.thirst <= 0) hpRate -= 1.3;
  if (p.sick > 0) { hpRate -= 0.8; p.sick -= dt; }
  if (p.hunger > 55 && p.thirst > 35 && p.warmth > 40 && p.sick <= 0) hpRate += 0.45;
  p.hunger = Math.max(0, Math.min(100, p.hunger + hungerRate * dt));
  p.thirst = Math.max(0, Math.min(100, p.thirst + thirstRate * dt));
  p.warmth = Math.max(0, Math.min(100, p.warmth + warmRate * dt));
  p.hp = Math.max(0, Math.min(100, p.hp + hpRate * dt));
  p.rates = { hunger: hungerRate, thirst: thirstRate, warmth: warmRate, hp: hpRate };
  if (p.hurt > 0) p.hurt -= dt;
  if (p.hp <= 0) { p.alive = false; p.cause = p.cause || (p.warmth <= 0 ? 'the cold took you' : p.thirst <= 0 ? 'thirst took you' : p.hunger <= 0 ? 'hunger took you' : 'the moor took you'); }

  // --- the held item: torches burn down while held
  const held = selected(game.pack);
  if (held && held.id === 'torch') {
    held.burn = (held.burn ?? ITEMS.torch.burn) - dt * (1 + game.weather.rain * 0.5);
    if (held.burn <= 0) { game.pack.slots[game.pack.sel] = null; popText(game, p.x, p.y - 30, 'TORCH OUT', '#ffb070'); sfx('fizzle'); }
  }

  // --- swing / use
  if (p.cool > 0) p.cool -= dt;
  if (p.swing > 0) p.swing -= dt;
  if (inp.mouseDown && p.cool <= 0 && !game.ui.buildKind && !game.ui.craftOpen && p.roll <= 0) useHeld(game);
}

function useHeld(game) {
  const p = game.player, held = selected(game.pack);
  const def = held ? ITEMS[held.id] : null;
  if (def && (def.food || def.heal || def.drink || def.warm)) {
    takeItem(game.pack, held.id, 1);
    if (def.food) { p.hunger = Math.min(100, p.hunger + def.food); popText(game, p.x, p.y - 30, `+${def.food} HUNGER`, '#f2c060'); }
    if (def.drink) { p.thirst = Math.min(100, p.thirst + def.drink); popText(game, p.x, p.y - 30, `+${def.drink} THIRST`, '#8fd0e8'); }
    if (def.warm) { p.warmth = Math.min(100, p.warmth + def.warm); popText(game, p.x, p.y - 44, `+${def.warm} WARMTH`, '#ffb070'); }
    if (def.harm) { p.sick = 6; popText(game, p.x + 18, p.y - 18, 'SICK', '#a8c060'); }
    if (def.heal) { p.hp = Math.min(100, p.hp + def.heal); popText(game, p.x, p.y - 30, `+${def.heal} HEALTH`, '#ff7a6a'); }
    sfx('eat'); p.cool = 0.5; return;
  }
  p.swing = 0.24; p.swingDir = p.aim; p.cool = held?.id === 'spear' ? 0.5 : 0.4;
  const reach = 34 * (def?.reach || 1);
  const dmg = def?.dmg || 7;
  // creatures first: they are the danger
  let best = null, bd = 1e9;
  for (const c of game.creatures) {
    if (c.dead) continue;
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    const da = Math.abs(angleDiff(Math.atan2(c.y - p.y, c.x - p.x), p.aim));
    if (d < reach + c.r && da < 1.1 && d < bd) { best = c; bd = d; }
  }
  if (best) { hitCreature(game, best, dmg, p.aim, held?.id); sfx('hit'); return; }
  // then the moor: the node in front of the keeper
  let node = null; bd = 1e9;
  for (const n of game.world.nodes) {
    if (n.dead) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    const da = Math.abs(angleDiff(Math.atan2(n.y - p.y, n.x - p.x), p.aim));
    if (d < 30 + n.r && (da < 1.2 || d < n.r + 10) && d < bd) { node = n; bd = d; }
  }
  if (!node) { if (!scoopWater(game, held)) sfx('whiff'); return; }
  gatherFrom(game, node, held);
}

/** A blow at the bog's edge fills a horn cup: water to drink raw (and sicken) or boil at the hearth. */
export function scoopWater(game, held) {
  const p = game.player;
  const wx = p.x + Math.cos(p.aim) * 30, wy = p.y + Math.sin(p.aim) * 30;
  if (game.terrain(wx, wy).band !== 'water' && game.terrain(p.x, p.y).band !== 'water') return false;
  // frozen pools give nothing to a bare hand or a spear: the axe breaks the ice
  if (game.frost?.frozen) {
    if (held?.id !== 'axe') { popText(game, wx, wy - 24, 'FROZEN · BREAK IT WITH THE AXE', '#bfe0ff'); sfx('clink'); return true; }
    burst(game, wx, wy, 'stone', 6); sfx('clink');
  }
  sfx('squelch');
  if (addItem(game.pack, 'bogwater', 1)) { popText(game, wx, wy - 24, 'PACK FULL', '#ff8c6a'); return true; }
  popText(game, wx, wy - 24, '+1 BOG WATER', '#a8dcef');
  burst(game, wx, wy, 'reeds', 4);
  game.stats.gathered++;
  return true;
}

/** One blow on a node: work accrues, and every WORK blows the node gives its yield. */
export function gatherFrom(game, node, held) {
  const p = game.player;
  const kind = NODE_KINDS[node.kind];
  const power = held?.id === 'axe' && (node.kind === 'birch' || node.kind === 'stone') ? 2 : 1;
  node.work = (node.work || 0) + power;
  node.shake = 0.25;
  burst(game, node.x, node.y - (node.kind === 'birch' ? 18 : 4), node.kind, 6);
  sfx(node.kind === 'birch' ? 'chop' : node.kind === 'stone' ? 'clink' : node.kind === 'bilberry' || node.kind === 'reeds' ? 'rustle' : 'squelch');
  if (node.work < WORK[node.kind]) return;
  node.work = 0;
  const id = kind.yield, n = kind.per;
  const left = addItem(game.pack, id, n);
  if (left === n) { popText(game, node.x, node.y - 34, 'PACK FULL', '#ff8c6a'); return; }
  popText(game, node.x, node.y - 34, `+${n - left} ${id === 'peat' ? 'WET PEAT' : ITEMS[id].short}`, '#fff1c8');
  game.stats.gathered += n - left;
  sfx('pickup');
  node.left -= n;
  if (node.left <= 0) { node.dead = true; node.regrowAt = game.clock.t + 300 * kind.regrow; if (!kind.regrow) node.regrowAt = Infinity; }
}

export function hurtSurvivor(game, dmg, fromX, fromY, cause) {
  const p = game.player;
  if (p.roll > 0 || p.hurt > 0 || !p.alive) return false;
  p.hp = Math.max(0, p.hp - dmg);
  p.hurt = 0.5;
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  p.vx += Math.cos(a) * 220; p.vy += Math.sin(a) * 220;
  game.shake = Math.max(game.shake, 7);
  popText(game, p.x, p.y - 34, `−${dmg} HEALTH`, '#ff6a5a');
  if (p.hp <= 0) p.cause = cause;
  sfx('hurt');
  return true;
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
