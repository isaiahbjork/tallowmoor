// creatures.js — who else lives on the moor: hares by day (meat and fat), moorhounds by night (they
// circle the edge of the firelight and lunge at a keeper who leaves it), and from the second night
// the peat wraith, which drifts to the nearest flame and drinks its fuel.

import { solidPush, hearthRadius } from './building.js';
import { hurtSurvivor, angleDiff } from './survivor.js';
import { popText, burst } from './combat.js';
import { sfx } from './sound.js';
import { stepBlackmuzzle, bossDamageScale } from './blackmuzzle.js';
import { BEASTS, stepBeast, beastHit, beastKilled } from './beasts.js';

export const KINDS = {
  hare: { name: 'HARE', hp: 8, r: 7, speed: 120 },
  hound: { name: 'MOORHOUND', hp: 34, r: 10, speed: 104, dmg: 12 },
  wraith: { name: 'PEAT WRAITH', hp: 60, r: 13, speed: 36, dmg: 0 },
  adder: { name: 'BOG ADDER', hp: 12, r: 8, speed: 30, dmg: 8 },
};

export function makeCreature(kind, x, y, rng) {
  const k = KINDS[kind];
  return { kind, x, y, vx: 0, vy: 0, hp: k.hp, max: k.hp, r: k.r, state: 'prowl', t: 0, timer: 0, face: rng() * 6.28, orbit: rng() < 0.5 ? 1 : -1, flash: 0, dead: false, seed: rng(), intent: '' };
}

function nearestLight(game, x, y) {
  let best = null, bd = 1e9;
  for (const l of game.lights) { const d = Math.hypot(l.x - x, l.y - y); if (d < bd) { bd = d; best = l; } }
  return best ? { l: best, d: bd } : null;
}

function steer(c, tx, ty, speed, dt, k = 6) {
  const a = Math.atan2(ty - c.y, tx - c.x);
  c.vx += (Math.cos(a) * speed - c.vx) * Math.min(1, dt * k);
  c.vy += (Math.sin(a) * speed - c.vy) * Math.min(1, dt * k);
}

export function stepCreatures(game, dt) {
  const p = game.player;
  for (const c of game.creatures) {
    if (c.dead) continue;
    c.t += dt;
    if (c.flash > 0) c.flash -= dt;
    if (c.kind === 'hare') stepHare(game, c, dt);
    else if (c.kind === 'hound' && c.alpha) stepBlackmuzzle(game, c, dt);
    else if (c.kind === 'hound') stepHound(game, c, dt);
    else if (c.kind === 'adder') stepAdder(game, c, dt);
    else if (BEASTS[c.kind]) stepBeast(game, c, dt);
    else stepWraith(game, c, dt);
    // open water drags at a hound; once it freezes the pools are a road for them
    if (c.kind === 'hound' && !game.frost?.frozen && game.terrain(c.x, c.y).band === 'water') { c.vx *= 0.5; c.vy *= 0.5; }
    c.x += c.vx * dt; c.y += c.vy * dt;
    if (c.kind !== 'wraith') {
      const push = solidPush(game, c.x, c.y, c.r);
      c.x += push.x; c.y += push.y;
      if (push.wall && c.kind === 'hound' && c.state !== 'flee' && !c.alpha) {
        push.wall.hp -= 9 * dt; push.wall.hit = 0.15; c.intent = 'CHEWING THE WALL';
        if (Math.random() < dt * 2) sfx('gnaw');
      }
      for (const s of game.structures) {
        if (s.kind === 'stakes' && c.kind === 'hound' && Math.hypot(s.x - c.x, s.y - c.y) < 15) {
          s.hp = 0; damage(game, c, 30, Math.atan2(c.vy, c.vx) + Math.PI, 'stakes');
        }
      }
    }
    if (Math.hypot(c.vx, c.vy) > 8) c.face = Math.atan2(c.vy, c.vx);
  }
  game.creatures = game.creatures.filter((c) => !c.dead || c.t < c.deadAt + 0.6);
  void p;
}

function stepHare(game, c, dt) {
  const p = game.player;
  const d = Math.hypot(p.x - c.x, p.y - c.y);
  if (d < 95) { c.state = 'flee'; steer(c, c.x - (p.x - c.x), c.y - (p.y - c.y), KINDS.hare.speed, dt, 8); c.intent = 'BOLTING'; }
  else {
    c.timer -= dt;
    if (c.timer <= 0) { c.timer = 1 + c.seed * 2; c.face += (Math.random() - 0.5) * 2.4; c.state = Math.random() < 0.5 ? 'graze' : 'hop'; }
    const sp = c.state === 'hop' ? 40 : 0;
    c.vx += (Math.cos(c.face) * sp - c.vx) * Math.min(1, dt * 5);
    c.vy += (Math.sin(c.face) * sp - c.vy) * Math.min(1, dt * 5);
    c.intent = 'GRAZING';
  }
  if (game.terrain(c.x + c.vx * 0.2, c.y + c.vy * 0.2).band === 'water' && !game.frost?.frozen) { c.vx *= -1; c.vy *= -1; }
}

function stepHound(game, c, dt) {
  const p = game.player, k = KINDS.hound;
  const d = Math.hypot(p.x - c.x, p.y - c.y);
  const near = nearestLight(game, c.x, c.y);
  const clock = game.clockNow;
  if (!clock.isNight && clock.phase !== 'DUSK') c.state = 'leave';
  if (c.state === 'leave') {
    steer(c, c.x + (c.x - 1600), c.y + (c.y - 1600), k.speed * 1.2, dt);
    c.intent = 'SLINKING OFF';
    if (d > 700) { c.dead = true; c.deadAt = c.t; }
    return;
  }
  const inFire = near && near.d < near.l.r * 0.78;
  const playerLit = game.player.lit;
  if (c.state === 'flee') {
    c.timer -= dt;
    steer(c, c.x - (p.x - c.x), c.y - (p.y - c.y), k.speed * 1.35, dt, 8);
    c.intent = 'FLEEING THE FLAME';
    if (c.timer <= 0) c.state = 'prowl';
    return;
  }
  // the light turns an ordinary hound; Old Blackmuzzle walks into it
  if (inFire && c.state !== 'lunge' && !c.alpha) { c.state = 'flee'; c.timer = 1.2; sfx('yelp'); return; }
  if (c.state === 'windup') {
    c.timer -= dt; c.vx *= 0.8; c.vy *= 0.8; c.intent = 'ABOUT TO LUNGE';
    if (c.timer <= 0) { c.state = 'lunge'; c.timer = 0.38; const a = Math.atan2(p.y - c.y, p.x - c.x); c.vx = Math.cos(a) * 330; c.vy = Math.sin(a) * 330; sfx('snarl'); }
    return;
  }
  if (c.state === 'lunge') {
    c.timer -= dt; c.intent = 'LUNGING';
    if (d < c.r + p.r + 6) { if (hurtSurvivor(game, c.alpha ? 22 : k.dmg, c.x, c.y, c.alpha ? 'Old Blackmuzzle took you' : 'a moorhound took you')) { c.state = 'circle'; c.timer = 1.6; } }
    if (c.timer <= 0) { c.state = 'circle'; c.timer = 1.4 + c.seed; }
    return;
  }
  // prowl in, then circle the light's edge; strike when the keeper is outside it or the fire is low
  if (d > 260) { steer(c, p.x, p.y, k.speed, dt); c.state = 'prowl'; c.intent = 'HUNTING YOU'; return; }
  c.state = 'circle';
  c.timer -= dt;
  const pl = nearestLight(game, p.x, p.y);
  if (playerLit && pl) {
    const ring = pl.l.r * 0.95 + 16;
    const a = Math.atan2(c.y - pl.l.y, c.x - pl.l.x) + c.orbit * 0.6;
    steer(c, pl.l.x + Math.cos(a) * ring, pl.l.y + Math.sin(a) * ring, k.speed * 0.7, dt, 4);
    c.intent = `CIRCLING · ${Math.round(pl.l.r / 10)} m OF LIGHT`;
    const ringPull = pl.l.src && pl.l.src.kind === 'hearth' && hearthRadius(pl.l.src) < 80;
    if (ringPull && c.timer <= 0 && d < 140) { c.state = 'windup'; c.timer = 0.4; }
  } else {
    const a = Math.atan2(c.y - p.y, c.x - p.x) + c.orbit * 0.9;
    steer(c, p.x + Math.cos(a) * 70, p.y + Math.sin(a) * 70, k.speed, dt, 5);
    c.intent = 'STALKING';
    if (c.timer <= 0 && d < 120) { c.state = 'windup'; c.timer = 0.42; }
  }
  void angleDiff;
}

/** The bog adder lies coiled in the heather by day, rears when you come close, and strikes: a bite that sickens. */
function stepAdder(game, c, dt) {
  const p = game.player;
  const d = Math.hypot(p.x - c.x, p.y - c.y);
  if (game.clockNow.isNight) { c.dead = true; c.deadAt = c.t; return; }
  c.vx *= 0.85; c.vy *= 0.85;
  if (c.state === 'strike') {
    c.timer -= dt; c.intent = 'STRIKING';
    if (d < 24 && hurtSurvivor(game, KINDS.adder.dmg, c.x, c.y, 'an adder\'s bite took you')) { p.sick = Math.max(p.sick, 5); popText(game, p.x + 16, p.y - 20, 'POISONED', '#c8e06a'); }
    if (c.timer <= 0) { c.state = 'coil'; c.timer = 1.6; }
    return;
  }
  if (d < 70) {
    c.state = 'rear'; c.face = Math.atan2(p.y - c.y, p.x - c.x);
    c.intent = 'REARED · KEEP OFF';
    c.timer -= dt;
    if (d < 34 && c.timer <= 0) { c.state = 'strike'; c.timer = 0.25; c.vx = Math.cos(c.face) * 220; c.vy = Math.sin(c.face) * 220; sfx('snarl'); }
  } else {
    c.state = 'coil'; c.intent = 'COILED IN THE HEATHER'; c.timer = Math.min(c.timer, 0.5);
    if (Math.random() < dt * 0.3) { c.face += (Math.random() - 0.5) * 2; c.vx = Math.cos(c.face) * 18; c.vy = Math.sin(c.face) * 18; }
  }
}

function stepWraith(game, c, dt) {
  const p = game.player;
  const clock = game.clockNow;
  if (!clock.isNight) { c.hp -= dt * 20; c.intent = 'BURNING OFF'; if (c.hp <= 0) kill(game, c); return; }
  let target = null, bd = 1e9;
  for (const l of game.lights) { const d = Math.hypot(l.x - c.x, l.y - c.y); if (d < bd) { bd = d; target = l; } }
  const tx = target ? target.x : p.x, ty = target ? target.y : p.y;
  const drift = Math.sin(c.t * 0.9 + c.seed * 9) * 30;
  steer(c, tx + drift, ty - drift, KINDS.wraith.speed, dt, 1.5);
  c.intent = 'DRINKS LIGHT';
  if (target && bd < 70 && target.src) {
    target.src.fuel = Math.max(0, (target.src.fuel || 0) - dt * 4);
    c.intent = 'DRINKING THE FIRE';
  }
  const dp = Math.hypot(p.x - c.x, p.y - c.y);
  if (dp < 80) { p.warmth = Math.max(0, p.warmth - dt * 5); if (Math.random() < dt) popText(game, p.x, p.y - 30, '−WARMTH', '#9fc4ff'); }
}

export function damage(game, c, dmg, fromA, tool) {
  if (c.dead) return;
  let real = dmg;
  if (c.kind === 'wraith') real = tool === 'torch' ? dmg * 3 : dmg * 0.35;
  if (c.alpha) real *= bossDamageScale(c);
  real = Math.round(real);
  c.hp -= real; c.flash = 0.15;
  c.vx += Math.cos(fromA) * 260; c.vy += Math.sin(fromA) * 260;
  popText(game, c.x, c.y - 26, `−${real}`, c.kind === 'wraith' ? '#bfe0ff' : '#ffd27a', true);
  burst(game, c.x, c.y - 6, c.kind === 'wraith' ? 'wisp' : 'blood', 8);
  if (c.kind === 'hound' && (tool === 'stakes' || (tool === 'torch' && !c.alpha))) { c.state = 'flee'; c.timer = 2.2; sfx('yelp'); }
  if (c.kind === 'hare') { c.state = 'flee'; }
  if (BEASTS[c.kind]) beastHit(game, c, tool);
  if (c.hp <= 0) kill(game, c);
}

function kill(game, c) {
  c.dead = true; c.deadAt = c.t;
  if (BEASTS[c.kind]) beastKilled(game, c);
  if (c.kind === 'hound') { game.stats.hounds++; if (c.alpha) game.stats.alpha = 1; dropItems(game, c.x, c.y, [['meat', 1], ['fat', 2], ['hide', 1]]); popText(game, c.x, c.y - 40, c.alpha ? 'OLD BLACKMUZZLE FELLED' : 'MOORHOUND DOWN', '#ffe0a0'); sfx('houndDie'); }
  if (c.kind === 'hare') { dropItems(game, c.x, c.y, [['meat', 1], ['fat', 1], ['hide', 1]]); }
  if (c.kind === 'adder') { dropItems(game, c.x, c.y, [['meat', 1]]); popText(game, c.x, c.y - 26, 'ADDER KILLED', '#e0e8a0'); }
  if (c.kind === 'wraith') { game.stats.wraiths++; popText(game, c.x, c.y - 40, 'WRAITH UNMADE', '#cfe6ff'); burst(game, c.x, c.y - 10, 'wisp', 30); sfx('wraithDie'); }
}

function dropItems(game, x, y, list) {
  for (const [id, n] of list) game.drops.push({ id, n, x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * 12, t: 0 });
}

/** Night brings hounds out of the fog, more each night; wraiths from night two; hares graze by day. */
export function stepSpawner(game, dt) {
  const clock = game.clockNow, rng = game.rng, p = game.player;
  const hounds = game.creatures.filter((c) => c.kind === 'hound' && !c.dead).length;
  const wraiths = game.creatures.filter((c) => c.kind === 'wraith' && !c.dead).length;
  const hares = game.creatures.filter((c) => c.kind === 'hare' && !c.dead).length;
  game.spawnTimer -= dt;
  if (clock.isNight && game.spawnTimer <= 0) {
    game.spawnTimer = 26 - Math.min(14, clock.day * 2);
    const cap = Math.min(8, 1 + clock.day);
    if (hounds < cap) spawnAround(game, 'hound', 460, 640);
    if (clock.day >= 2 && wraiths < (clock.day >= 5 ? 2 : 1) && rng() < 0.5) spawnAround(game, 'wraith', 420, 560);
    // the last night brings the pack's old alpha: four hounds' worth of hide, and the torch won't turn him
    if (clock.day >= 7 && !game.alphaOut) {
      const a = spawnAround(game, 'hound', 520, 640);
      if (a) { game.alphaOut = true; Object.assign(a, { alpha: true, hp: 140, max: 140, r: 14 }); }
    }
  }
  const adders = game.creatures.filter((c) => c.kind === 'adder' && !c.dead).length;
  if (!clock.isNight && clock.phase !== 'DUSK' && adders < 6 && rng() < dt * 0.25) {
    const a = rng() * 6.28, d = rng.range(260, 800);
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (x > 60 && y > 60 && x < 3140 && y < 3140 && game.terrain(x, y).band === 'heather') game.creatures.push(makeCreature('adder', x, y, rng));
  }
  if (!clock.isNight && hares < 16 && rng() < dt * 0.6) {
    const a = rng() * 6.28, d = rng.range(300, 900);
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (x > 60 && y > 60 && x < 3140 && y < 3140 && game.terrain(x, y).band !== 'water') game.creatures.push(makeCreature('hare', x, y, rng));
  }
}

export function spawnAround(game, kind, dmin, dmax) {
  const rng = game.rng, p = game.player;
  for (let i = 0; i < 12; i++) {
    const a = rng() * 6.28, d = rng.range(dmin, dmax);
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (x < 60 || y < 60 || x > 3140 || y > 3140) continue;
    if (kind !== 'wraith' && game.terrain(x, y).band === 'water' && !game.frost?.frozen) continue;
    const c = makeCreature(kind, x, y, rng);
    game.creatures.push(c);
    return c;
  }
  return null;
}
