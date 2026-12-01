// beasts.js — two more things on the wet moor. Greenteeth, the pool hag, waits under the Black Pools at
// night for a keeper who comes to fill a cup: two green glints, a ripple, then the long arms. The bog
// crows are a day flock that drops on meat left lying and pecks the dry peat off the rack.

import { popText, burst } from './combat.js';
import { sfx } from './sound.js';
import { selected } from './crafting.js';
import { shadow } from './art.js';

const INK = '#1c1411';
const TAU = Math.PI * 2;

export const BEASTS = {
  greenteeth: { name: 'GREENTEETH', hp: 50, r: 12, color: '#9fe07a', speed: 50 },
  crow: { name: 'BOG CROWS', hp: 4, r: 6, color: '#a9b0c4', speed: 150 },
};

let flockSeq = 0;

export function makeBeast(kind, x, y, rng) {
  const k = BEASTS[kind];
  const c = { kind, x, y, vx: 0, vy: 0, hp: k.hp, max: k.hp, r: k.r, state: 'lurk', t: 0, timer: 0, face: rng() * TAU, orbit: rng() < 0.5 ? 1 : -1, flash: 0, dead: false, seed: rng(), intent: '' };
  if (kind === 'greenteeth') Object.assign(c, { state: 'lurk', rise: 0, hx: x, hy: y, gx: x + 1, gy: y, tick: 0, cool: 0, gone: false, far: 0, intent: 'UNDER THE BLACK WATER' });
  else Object.assign(c, { state: 'circle', z: 44 + rng() * 16, cx: x, cy: y, flock: 0, scares: 0, life: 0, aim: null, peckT: 0, intent: 'CIRCLING' });
  return c;
}

// ---- AI -----------------------------------------------------------------------------------------

export function stepBeast(game, c, dt) {
  if (c.dead) return;
  if (c.kind === 'greenteeth') stepGreenteeth(game, c, dt);
  else if (c.kind === 'crow') stepCrow(game, c, dt);
}

function steer(c, tx, ty, speed, dt, k = 6) {
  const a = Math.atan2(ty - c.y, tx - c.x);
  c.vx += (Math.cos(a) * speed - c.vx) * Math.min(1, dt * k);
  c.vy += (Math.sin(a) * speed - c.vy) * Math.min(1, dt * k);
}

const isWater = (game, x, y) => game.terrain(x, y).band === 'water';

/** Keep her in the pool: slide along the bank, never step onto it, and swim home if a blow knocked her out. */
function keepInWater(game, c, dt) {
  if (!isWater(game, c.x, c.y)) {
    const a = Math.atan2(c.hy - c.y, c.hx - c.x);
    c.vx = Math.cos(a) * 90; c.vy = Math.sin(a) * 90;
    return;
  }
  const look = Math.max(dt, 0.1);
  const nx = c.x + c.vx * look, ny = c.y + c.vy * look;
  if (isWater(game, nx, ny)) return;
  if (isWater(game, nx, c.y)) c.vy = 0;
  else if (isWater(game, c.x, ny)) c.vx = 0;
  else { c.vx = 0; c.vy = 0; }
}

function stepGreenteeth(game, c, dt) {
  const p = game.player, clock = game.clockNow;
  const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
  const torch = p.alive && selected(game.pack)?.id === 'torch' && d < 90;
  if (isWater(game, c.x, c.y)) { c.hx = c.x; c.hy = c.y; }
  if (c.cool > 0) c.cool -= dt;
  c.gx = p.x; c.gy = p.y;
  // dawn: she goes down and does not come up again
  if (!clock.isNight && !c.gone) { c.gone = true; c.state = 'sink'; }
  if (c.state !== 'sink' && c.rise > 0.2 && torch) {
    c.state = 'sink'; c.cool = 5;
    popText(game, c.x, c.y - 56, 'SHE SINKS FROM THE FLAME', '#c8f0a0'); sfx('squelch');
  }
  switch (c.state) {
    case 'sink': {
      c.rise = Math.max(0, c.rise - dt / 0.8);
      c.vx *= 0.85; c.vy *= 0.85;
      c.intent = c.gone ? 'SINKING AT DAWN' : 'SINKING FROM THE FLAME';
      if (c.rise <= 0) {
        if (c.gone) { c.dead = true; c.deadAt = c.t; }
        else { c.state = 'lurk'; c.cool = Math.max(c.cool, 4); }
      }
      break;
    }
    case 'lurk': {
      c.rise = Math.max(0, c.rise - dt * 1.5);
      if (d < 320 && p.alive) { steer(c, p.x, p.y, BEASTS.greenteeth.speed * 0.8, dt, 2); c.intent = 'GLIDING UNDER THE WATER'; }
      else {
        const w = c.t * 0.4 + c.seed * 9;
        steer(c, c.hx + Math.cos(w) * 30, c.hy + Math.sin(w * 1.3) * 20, 14, dt, 1.5);
        c.intent = 'UNDER THE BLACK WATER';
      }
      if (d < 70 && c.cool <= 0 && !torch && p.alive) {
        c.state = 'rise'; c.timer = 0.75; sfx('squelch');
        burst(game, c.x, c.y - 4, 'wisp', 10);
      }
      break;
    }
    case 'rise': {
      c.timer -= dt; c.rise = Math.min(1, c.rise + dt / 0.75);
      c.vx *= 0.8; c.vy *= 0.8;
      c.intent = 'RISING FROM THE POOL';
      if (c.timer <= 0) { c.rise = 1; c.state = 'reach'; c.far = 0; }
      break;
    }
    case 'reach': {
      c.rise = Math.min(1, c.rise + dt * 2);
      steer(c, p.x, p.y, BEASTS.greenteeth.speed, dt, 4);
      c.intent = 'REACHING FOR YOU';
      if (d < 64 && c.cool <= 0 && p.alive && p.roll <= 0) {
        c.state = 'grab'; c.tick = 0; sfx('squelch');
        popText(game, p.x, p.y - 44, 'SEIZED · ROLL FREE', '#c8f0a0', true);
      }
      c.far = d > 170 ? c.far + dt : 0;
      if (c.far > 2.5 || !p.alive) { c.state = 'sink'; }
      break;
    }
    case 'grab': {
      c.vx *= 0.7; c.vy *= 0.7;
      c.intent = 'DRAGGING YOU UNDER · ROLL FREE';
      if (p.roll > 0) {
        c.state = 'recoil'; c.timer = 1; c.cool = 1.6;
        popText(game, p.x, p.y - 40, 'ROLLED FREE', '#fff1c8'); sfx('whiff');
        break;
      }
      if (!p.alive) { c.state = 'sink'; break; }
      // she hauls the keeper toward her and holds them on a leash of arm
      const a = Math.atan2(c.y - p.y, c.x - p.x);
      if (d > 30) { p.x += Math.cos(a) * 62 * dt; p.y += Math.sin(a) * 62 * dt; p.vx += Math.cos(a) * 140 * dt; p.vy += Math.sin(a) * 140 * dt; }
      const nd = Math.hypot(p.x - c.x, p.y - c.y);
      if (nd > 72) { p.x = c.x + ((p.x - c.x) / nd) * 72; p.y = c.y + ((p.y - c.y) / nd) * 72; }
      p.warmth = Math.max(0, p.warmth - 10 * dt);
      c.tick += dt;
      if (c.tick >= 0.6) {
        c.tick = 0;
        p.hp = Math.max(0, p.hp - 4);
        game.shake = Math.max(game.shake || 0, 3);
        popText(game, p.x, p.y - 34, '−4 HEALTH', '#ff6a5a');
        if (Math.random() < 0.5) popText(game, p.x + 18, p.y - 20, '−WARMTH', '#9fc4ff');
        sfx('hurt');
        if (p.hp <= 0) p.cause = 'Greenteeth took you under';
      }
      break;
    }
    case 'recoil': {
      c.timer -= dt; c.vx *= 0.85; c.vy *= 0.85;
      c.intent = 'GRIP BROKEN';
      if (c.timer <= 0) { c.state = 'reach'; c.far = 0; }
      break;
    }
    default: c.state = 'lurk';
  }
  keepInWater(game, c, dt);
}

const EDIBLE = { meat: 'MEAT', fat: 'FAT', cooked: 'ROAST', berries: 'BERRIES' };

function guarded(game, s) {
  return game.structures.some((l) => l.kind === 'lantern' && l.fuel > 0 && Math.hypot(l.x - s.x, l.y - s.y) < 110);
}

function flockOf(game, c) {
  return game.creatures.filter((o) => o.kind === 'crow' && !o.dead && o.flock === c.flock);
}

/** Meat left lying first; then a rack of dry peat that no lit lantern stands over. */
function findFood(game, c) {
  let best = null, bd = 760;
  for (const dr of game.drops) {
    if (!EDIBLE[dr.id] || dr.n <= 0) continue;
    const dd = Math.hypot(dr.x - c.cx, dr.y - c.cy);
    if (dd < bd) { bd = dd; best = { kind: 'drop', ref: dr }; }
  }
  if (best) return best;
  bd = 1100;
  for (const s of game.structures) {
    if (s.kind !== 'rack' || !(s.dry > 0) || guarded(game, s)) continue;
    const dd = Math.hypot(s.x - c.cx, s.y - c.cy);
    if (dd < bd) { bd = dd; best = { kind: 'rack', ref: s }; }
  }
  return best;
}

function aimStillGood(game, aim) {
  if (!aim) return false;
  if (aim.kind === 'drop') return aim.ref.n > 0 && game.drops.includes(aim.ref);
  return aim.ref.dry > 0 && !aim.ref.dead && game.structures.includes(aim.ref) && !guarded(game, aim.ref);
}

function scatterFlock(game, c, sx, sy) {
  const mates = flockOf(game, c).filter((o) => o.state !== 'scatter' && o.state !== 'leave');
  if (!mates.length) return;
  for (const o of mates) {
    o.state = 'scatter'; o.timer = 2.4 + o.seed * 1.4; o.sx = sx; o.sy = sy; o.scares++; o.aim = null;
    const a = Math.atan2(o.y - sy, o.x - sx) + (o.seed - 0.5) * 1.2;
    o.vx = Math.cos(a) * 200; o.vy = Math.sin(a) * 200;
  }
  popText(game, c.x, c.y - 30 - (c.z || 0), 'CAW! CAW!', '#d8dce8');
  sfx('rustle');
}

function stepCrow(game, c, dt) {
  const p = game.player, clock = game.clockNow;
  c.life += dt;
  if (c.flash > 0 && c.state !== 'scatter' && c.state !== 'leave') scatterFlock(game, c, p.x, p.y);
  const d = Math.hypot(p.x - c.x, p.y - c.y);
  const leaving = clock.isNight || clock.phase === 'DUSK' || c.scares >= 3 || c.life > 160;
  if (leaving && c.state !== 'scatter') c.state = 'leave';
  if (c.state === 'leave') {
    const a = Math.atan2(c.y - p.y, c.x - p.x) + c.orbit * 0.3;
    steer(c, c.x + Math.cos(a) * 200, c.y + Math.sin(a) * 200, 170, dt, 3);
    c.z += (70 - c.z) * Math.min(1, dt * 2);
    c.intent = 'FLYING OFF';
    if (d > 950) { c.dead = true; c.deadAt = c.t; }
    return;
  }
  if (c.state === 'scatter') {
    c.timer -= dt;
    steer(c, c.x + (c.x - c.sx), c.y + (c.y - c.sy), 210, dt, 4);
    c.z += (72 - c.z) * Math.min(1, dt * 3);
    c.intent = 'SCATTERED';
    if (c.timer <= 0) { c.state = 'circle'; c.cx = c.x; c.cy = c.y; c.timer = 0; }
    return;
  }
  // the keeper walking at them puts the whole flock up
  if (d < 80 && p.alive) { scatterFlock(game, c, p.x, p.y); return; }
  if (c.state === 'circle') {
    c.z += (50 + Math.sin(c.t * 1.3 + c.seed * 9) * 8 - c.z) * Math.min(1, dt * 2);
    c.timer -= dt;
    if (c.timer <= 0) {
      c.timer = 0.8;
      // the whole flock settles on what its leader sees
      const lead = flockOf(game, c)[0] || c;
      const food = lead === c ? findFood(game, c) : (aimStillGood(game, lead.aim) ? lead.aim : findFood(game, c));
      if (!aimStillGood(game, c.aim) || (food && c.aim && food.ref !== c.aim.ref)) { c.aim = food; c.over = 0; }
    }
    let tx, ty;
    if (c.aim) { tx = c.aim.ref.x; ty = c.aim.ref.y; }
    else { const a = c.seed * TAU + c.life * 0.05; tx = p.x + Math.cos(a) * 230; ty = p.y + Math.sin(a) * 230; }
    c.cx += (tx - c.cx) * Math.min(1, dt * 0.8); c.cy += (ty - c.cy) * Math.min(1, dt * 0.8);
    const oa = c.t * 1.5 * c.orbit + c.seed * TAU, rad = 40 + c.seed * 26;
    steer(c, c.cx + Math.cos(oa) * rad, c.cy + Math.sin(oa) * rad * 0.7, BEASTS.crow.speed, dt, 3);
    c.intent = 'CIRCLING';
    if (c.aim && Math.hypot(c.cx - tx, c.cy - ty) < 50) {
      c.over = (c.over || 0) + dt;
      if (c.over > 1.6 + c.seed * 1.4) {
        const a = c.seed * TAU, ring = c.aim.kind === 'rack' ? 20 : 11;
        c.lx = tx + Math.cos(a) * ring; c.ly = ty + Math.sin(a) * ring * 0.6 + (c.aim.kind === 'rack' ? 6 : 0);
        c.state = 'land';
      }
    }
    return;
  }
  if (!aimStillGood(game, c.aim)) { c.state = 'circle'; c.aim = null; c.timer = 0; return; }
  if (c.state === 'land') {
    const dl = Math.hypot(c.lx - c.x, c.ly - c.y);
    steer(c, c.lx, c.ly, Math.min(140, 30 + dl * 2.5), dt, 5);
    c.z = Math.max(0, Math.min(c.z - dt * 40, dl * 0.6));
    c.intent = c.aim.kind === 'rack' ? 'AFTER YOUR PEAT' : `AFTER YOUR ${EDIBLE[c.aim.ref.id]}`;
    if (dl < 5 && c.z < 1) { c.state = 'peck'; c.z = 0; c.peckT = (c.aim.kind === 'rack' ? 5 : 2.2) + c.seed * 3; }
    return;
  }
  if (c.state === 'peck') {
    c.z = 0;
    c.vx *= 0.7; c.vy *= 0.7;
    if (Math.random() < dt * 0.7) { const a = Math.random() * TAU; c.vx += Math.cos(a) * 30; c.vy += Math.sin(a) * 30; }
    c.face = Math.atan2(c.aim.ref.y - c.y, c.aim.ref.x - c.x);
    c.intent = c.aim.kind === 'rack' ? 'AFTER YOUR PEAT' : `AFTER YOUR ${EDIBLE[c.aim.ref.id]}`;
    c.peckT -= dt;
    if (c.peckT > 0) return;
    if (c.aim.kind === 'drop') {
      const dr = c.aim.ref;
      dr.n = 0;
      popText(game, dr.x, dr.y - 24, `CROWS TOOK THE ${EDIBLE[dr.id]}`, '#ffb070');
      sfx('rustle');
      if (game.stats) game.stats.crowTook = (game.stats.crowTook || 0) + 1;
      c.aim = null; c.state = 'circle'; c.timer = 0;
    } else {
      const s = c.aim.ref;
      s.dry = Math.max(0, s.dry - 1);
      popText(game, s.x, s.y - 34, '−1 DRY PEAT · CROWS', '#ffb070');
      sfx('rustle');
      c.peckT = 6 + c.seed * 4;
      if (s.dry <= 0) { c.aim = null; c.state = 'circle'; c.timer = 0; }
    }
  }
}

// ---- spawning -----------------------------------------------------------------------------------

export function spawnBeasts(game, dt) {
  const clock = game.clockNow, rng = game.rng, p = game.player;
  if (!clock || !p) return;
  const inMap = (x, y) => x > 60 && y > 60 && x < 3140 && y < 3140;
  // Greenteeth: at night, in the pools, never more than two
  if (clock.isNight) {
    const hags = game.creatures.filter((c) => c.kind === 'greenteeth' && !c.dead).length;
    const cap = clock.day >= 2 ? 2 : 1;
    if (hags < cap && rng() < dt * 0.25) {
      for (let i = 0; i < 16; i++) {
        const a = rng() * TAU, d = rng.range(250, 700);
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (!inMap(x, y)) continue;
        if (!isWater(game, x, y) || !isWater(game, x + 18, y) || !isWater(game, x - 18, y) || !isWater(game, x, y + 14) || !isWater(game, x, y - 14)) continue;
        game.creatures.push(makeBeast('greenteeth', x, y, rng));
        break;
      }
    }
  }
  // bog crows: by day, one flock at a time, sooner when there is meat lying or dry peat on a rack
  if (!clock.isNight && clock.phase !== 'DUSK') {
    const crows = game.creatures.filter((c) => c.kind === 'crow' && !c.dead).length;
    const bait = game.drops.some((d) => EDIBLE[d.id]) || game.structures.some((s) => s.kind === 'rack' && s.dry > 0);
    if (crows === 0 && rng() < dt * (bait ? 1 / 25 : 1 / 60)) {
      for (let i = 0; i < 12; i++) {
        const a = rng() * TAU, d = rng.range(300, 700);
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (!inMap(x, y)) continue;
        const id = ++flockSeq, n = 3 + Math.floor(rng() * 3);
        for (let j = 0; j < n; j++) {
          const c = makeBeast('crow', x + (rng() - 0.5) * 50, y + (rng() - 0.5) * 40, rng);
          c.flock = id; c.cx = x; c.cy = y;
          game.creatures.push(c);
        }
        break;
      }
    }
  }
}

// ---- hits and kills -----------------------------------------------------------------------------

export function beastHit(game, c, tool) {
  if (c.kind === 'greenteeth') {
    sfx('squelch');
    burst(game, c.x, c.y - 20, 'wisp', 6);
    if (c.dead) return;
    if (tool === 'torch' && c.state !== 'sink') { c.state = 'sink'; c.cool = 5; popText(game, c.x, c.y - 56, 'SHE SINKS FROM THE FLAME', '#c8f0a0'); }
    else if ((tool === 'spear' || tool === 'hspear') && (c.state === 'grab' || c.state === 'reach')) { const held = c.state === 'grab'; c.state = 'recoil'; c.timer = 0.7; c.cool = 1.4; if (held) popText(game, c.x, c.y - 56, 'SHE LETS GO', '#c8f0a0'); }
    else if (c.state === 'lurk') { c.state = 'rise'; c.timer = 0.4; }
    return;
  }
  if (c.kind === 'crow') {
    const p = game.player;
    if (!c.dead) scatterFlock(game, c, p.x, p.y);
    else for (const o of flockOf(game, c)) if (o !== c && o.state !== 'scatter' && o.state !== 'leave') { scatterFlock(game, o, p.x, p.y); break; }
  }
}

export function beastKilled(game, c) {
  const drop = (id, n) => game.drops.push({ id, n, x: c.x + (Math.random() - 0.5) * 14, y: c.y + (Math.random() - 0.5) * 10, t: 0 });
  if (c.kind === 'greenteeth') {
    popText(game, c.x, c.y - 60, 'GREENTEETH DROWNED', '#c8f0a0');
    burst(game, c.x, c.y - 16, 'wisp', 26);
    sfx('wraithDie');
    if (game.stats) game.stats.greenteeth = (game.stats.greenteeth || 0) + 1;
    drop('fat', 2);
  } else if (c.kind === 'crow') {
    popText(game, c.x, c.y - 26 - (c.z || 0), 'CROW DOWN', '#d8dce8');
    burst(game, c.x, c.y - 6 - (c.z || 0), 'blood', 6);
    sfx('yelp');
    if (game.stats) game.stats.crows = (game.stats.crows || 0) + 1;
    drop('fat', 1);
  }
}

// ---- drawing ------------------------------------------------------------------------------------

export function drawBeast(g, c, t) {
  if (c.kind === 'greenteeth') drawGreenteeth(g, c, t);
  else if (c.kind === 'crow') drawCrow(g, c, t);
}

/** Drawn after the darkness (with the hound eyes and wraith glow): her green eyes over the black water. */
export function drawBeastGlow(g, c, t) {
  if (c.dead || c.kind !== 'greenteeth') return;
  const rise = riseOf(c);
  const flip = facing(c);
  const sink = (1 - rise) * HAG_H;
  const ey = Math.min(c.y - 3, c.y + sink - 37), ex = c.x + (rise < 0.06 ? 0 : flip * 5);
  const blink = Math.sin(c.t * 0.9 + c.seed * 20) > 0.97 ? 0.2 : 1;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const R = 16 + rise * 10;
  const halo = g.createRadialGradient(ex, ey, 1, ex, ey, R);
  halo.addColorStop(0, `rgba(150,230,110,${0.22 + rise * 0.06})`); halo.addColorStop(1, 'rgba(150,230,110,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(ex, ey, R, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-over';
  eyes(g, ex, ey, blink);
  g.restore();
  void t;
}

const HAG_H = 54;
const riseOf = (c) => (c.rise ?? (c.state === 'lurk' ? 0 : 1));
const facing = (c) => ((c.gx ?? c.x + 1) < c.x ? -1 : 1);

function eyes(g, x, y, open = 1) {
  g.fillStyle = '#e4ff9a'; g.shadowColor = '#7aff4a'; g.shadowBlur = 9;
  g.beginPath();
  g.ellipse(x - 3, y, 1.9, 1.3 * open, 0.25, 0, TAU);
  g.ellipse(x + 3, y, 1.9, 1.3 * open, -0.25, 0, TAU);
  g.fill();
  g.shadowBlur = 0;
}

function drawGreenteeth(g, c, t) {
  const fade = c.dead ? Math.max(0, 1 - (c.t - c.deadAt) / 0.6) : 1;
  const rise = riseOf(c), tt = c.t || t || 0;
  const flip = facing(c);
  g.save(); g.globalAlpha = fade;
  // the pool around her: a dark slick, floating weed-hair and slow rings
  g.fillStyle = 'rgba(8,18,14,0.5)';
  g.beginPath(); g.ellipse(c.x, c.y, 18 + rise * 6, 7 + rise * 2, 0, 0, TAU); g.fill();
  for (let i = 0; i < 3; i++) {
    const k = (tt * 0.55 + i / 3 + c.seed) % 1;
    const r = 10 + k * (24 + rise * 18);
    g.strokeStyle = `rgba(196,226,206,${(1 - k) * (0.42 + rise * 0.2)})`; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(c.x, c.y, r, r * 0.4, 0, 0, TAU); g.stroke();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + c.seed * 3, L = 13 + ((i * 5) % 7) + rise * 4;
    const w = Math.sin(tt * 1.6 + i * 1.7) * 3;
    g.strokeStyle = i % 2 ? '#2a4423' : '#3f6130'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(c.x + Math.cos(a) * 4, c.y + Math.sin(a) * 1.8);
    g.quadraticCurveTo(c.x + Math.cos(a + 0.4) * L * 0.6 + w, c.y + Math.sin(a + 0.4) * L * 0.25, c.x + Math.cos(a) * L, c.y + Math.sin(a) * L * 0.4 + w * 0.3);
    g.stroke();
  }
  if (rise < 0.06) {
    // only the brow and two glints break the surface
    g.fillStyle = '#2c3f27'; g.beginPath(); g.ellipse(c.x, c.y - 1, 7, 3, 0, Math.PI, TAU); g.fill();
    const blink = Math.sin(tt * 0.9 + c.seed * 20) > 0.97 ? 0.2 : 1;
    eyes(g, c.x, c.y - 3, blink);
    g.restore();
    return;
  }
  const sink = (1 - rise) * HAG_H;
  const grab = c.state === 'grab';
  g.save();
  g.beginPath(); g.rect(c.x - 90, c.y - 160, 180, 160.5); g.clip();
  g.translate(c.x, c.y + sink);
  drawHag(g, c, flip, tt, grab);
  g.restore();
  // the waterline round her waist: a ring of foam and dripping weed
  g.strokeStyle = 'rgba(214,236,220,0.7)'; g.lineWidth = 1.6;
  g.beginPath(); g.ellipse(c.x, c.y, 15 + rise * 5, 5, 0, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(214,236,220,0.35)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(c.x, c.y + 1, 21 + rise * 6, 7, 0, 0.1, Math.PI - 0.1); g.stroke();
  // the arms that have hold of you, reaching out of the pool to the keeper
  if (grab && c.gx != null) {
    const sy = c.y + sink - 27;
    hagArm(g, c.x + flip * 9, sy, c.gx - 4 * flip, c.gy - 18, -1, c.flash > 0, tt);
    hagArm(g, c.x + flip * 3, sy + 3, c.gx + 3 * flip, c.gy - 10, 1, c.flash > 0, tt + 1);
  }
  g.restore();
}

/** A long, thin arm: shoulder, high elbow, hooked hand with four black nails. World space. */
function hagArm(g, x0, y0, x1, y1, bend, flash, tt) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - 14 + bend * 4;
  const ex = mx + Math.sin(tt * 7) * 1.2, ey = my;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = 5.4;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.lineTo(x1, y1); g.stroke();
  g.strokeStyle = flash ? '#ffffff' : '#7f9c78'; g.lineWidth = 3.4;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.lineTo(x1, y1); g.stroke();
  // weed trailing off the forearm
  g.strokeStyle = '#2f4a26'; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(ex, ey + 1); g.quadraticCurveTo(ex + 2, ey + 8, ex - 1, ey + 13); g.stroke();
  // the hand: four hooked fingers closed on the keeper
  const a = Math.atan2(y1 - ey, x1 - ex);
  g.strokeStyle = INK; g.lineWidth = 1.6;
  for (let i = -1.5; i <= 1.5; i++) {
    const fa = a + i * 0.42;
    g.beginPath(); g.moveTo(x1, y1);
    g.quadraticCurveTo(x1 + Math.cos(fa) * 6, y1 + Math.sin(fa) * 6, x1 + Math.cos(fa + 0.9) * 7, y1 + Math.sin(fa + 0.9) * 7);
    g.stroke();
  }
  g.fillStyle = flash ? '#ffffff' : '#8fac86'; g.strokeStyle = INK; g.lineWidth = 1;
  g.beginPath(); g.arc(x1, y1, 2.6, 0, TAU); g.fill(); g.stroke();
}

/** The hag herself, origin at the waterline, rising up out of it. */
function drawHag(g, c, f, tt, grab) {
  const fl = c.flash > 0;
  const skin = fl ? '#ffffff' : '#b3c8a4', skinDk = fl ? '#ffffff' : '#6f8966';
  const hair = '#1b2c18', hair2 = '#2f4a26', weed = '#55783a';
  const sway = Math.sin(tt * 1.4 + c.seed * 7) * 1.5;
  g.lineCap = 'round'; g.lineJoin = 'round';
  // hair behind: a lank dark mane down her back, ragged where it ends
  g.fillStyle = hair;
  g.beginPath();
  g.moveTo(f * 6 - 9, -46); g.quadraticCurveTo(-15 + sway, -36, -16, -20);
  for (let i = 0; i < 6; i++) g.lineTo(-16 + i * 6.4, -16 + (i % 2) * 4);
  g.quadraticCurveTo(16 + sway, -36, f * 6 + 9, -46);
  g.closePath(); g.fill();
  // the hunched body: narrow hips under water, bony shoulders thrust forward
  g.fillStyle = skinDk; g.strokeStyle = INK; g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-11, 1); g.quadraticCurveTo(-14, -14, -15 + f * 2, -26);
  g.quadraticCurveTo(-6 + f * 4, -36, f * 6, -33); g.quadraticCurveTo(14 + f * 4, -32, 16 + f * 2, -25);
  g.quadraticCurveTo(14, -12, 11, 1); g.closePath(); g.fill(); g.stroke();
  // ribs and a sunken chest
  g.strokeStyle = 'rgba(28,40,26,0.55)'; g.lineWidth = 1;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-8, -20 + i * 4); g.quadraticCurveTo(0, -17 + i * 4, 8, -20 + i * 4); g.stroke(); }
  // weed hung over the shoulders like a shawl
  g.strokeStyle = weed; g.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const x = -13 + i * 5.2, w = Math.sin(tt * 2 + i) * 1.5;
    g.beginPath(); g.moveTo(x, -27 + Math.abs(i - 2.5) * 1.2); g.quadraticCurveTo(x + w, -14, x - 1 + w, -2); g.stroke();
  }
  // arms: while she reaches they come up out of the water, long and crooked, nails hooked forward
  if (!grab) {
    const reach = c.state === 'reach' || c.state === 'rise' ? 1 : 0.5;
    const arm = (sx, sy, ex, ey, hx, hy) => {
      g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
      g.strokeStyle = skin; g.lineWidth = 3.1; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
      g.strokeStyle = INK; g.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + f * (3 + i), hy + 3 + i * 1.4); g.lineTo(hx + f * (5 + i), hy + 5 + i * 1.3); g.stroke(); }
    };
    const w = Math.sin(tt * 3 + c.seed * 5) * 2;
    arm(-f * 12, -25, -f * 10, -40 - w, f * (2 + 12 * reach), -44 + w);
    arm(f * 13, -24, f * (22 + 4 * reach), -36 + w, f * (28 + 6 * reach), -18 - w);
  } else {
    g.fillStyle = skin; g.strokeStyle = INK; g.lineWidth = 1.2;
    g.beginPath(); g.arc(f * 12, -27, 3.4, 0, TAU); g.arc(f * 4, -25, 3.2, 0, TAU); g.fill();
  }
  // head: thrust low and forward
  const hx = f * 6 + sway * 0.4, hy = -37;
  g.fillStyle = skin; g.strokeStyle = INK; g.lineWidth = 1.4;
  g.beginPath(); g.ellipse(hx, hy, 7.6, 8.6, f * 0.15, 0, TAU); g.fill(); g.stroke();
  // the mouth: wide, black, and full of green teeth
  g.fillStyle = '#140a0a';
  g.beginPath(); g.ellipse(hx + f * 1, hy + 4.2, 4.6, grab ? 2.8 : 2, 0, 0, TAU); g.fill();
  g.fillStyle = '#b6d36a';
  g.beginPath();
  for (let i = 0; i < 5; i++) { const x = hx + f * 1 - 3.6 + i * 1.8; g.moveTo(x - 0.7, hy + 2.6); g.lineTo(x, hy + 4.6); g.lineTo(x + 0.7, hy + 2.6); }
  for (let i = 0; i < 4; i++) { const x = hx + f * 1 - 2.7 + i * 1.8; g.moveTo(x - 0.6, hy + 5.8 + (grab ? 0.8 : 0)); g.lineTo(x, hy + 4.2); g.lineTo(x + 0.6, hy + 5.8 + (grab ? 0.8 : 0)); }
  g.fill();
  // sunken sockets and the green eyes
  g.fillStyle = 'rgba(20,30,18,0.7)';
  g.beginPath(); g.ellipse(hx - 3, hy - 1.5, 2.6, 2.2, 0, 0, TAU); g.ellipse(hx + 3, hy - 1.5, 2.6, 2.2, 0, 0, TAU); g.fill();
  eyes(g, hx, hy - 1.5);
  // the hair in front: lank strands parted over the face and down past the shoulders
  g.strokeStyle = hair2; g.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) {
    const s = i < 2 ? -1 : i > 2 ? 1 : 0;
    if (s === 0) continue;
    const x0 = hx + s * (3 + (i % 2) * 2.4), w = Math.sin(tt * 1.8 + i) * 1.6;
    g.beginPath(); g.moveTo(x0, hy - 8); g.quadraticCurveTo(x0 + s * 6 + w, hy + 6, x0 + s * 7 + w, 0); g.stroke();
  }
  g.fillStyle = hair;
  g.beginPath(); g.ellipse(hx, hy - 6.5, 8, 3.6, f * 0.15, Math.PI, TAU); g.fill();
  // firelight rimming the crown and the forward shoulder
  g.strokeStyle = 'rgba(255,176,96,0.6)'; g.lineWidth = 1.2;
  g.beginPath(); g.ellipse(hx, hy, 7.2, 8.2, f * 0.15, Math.PI * 1.05, Math.PI * 1.6); g.stroke();
  g.beginPath(); g.moveTo(-14 + f * 2, -26); g.quadraticCurveTo(-6 + f * 4, -35, f * 4, -33); g.stroke();
  // water running off her
  g.fillStyle = 'rgba(200,232,220,0.8)';
  for (let i = 0; i < 4; i++) {
    const k = (tt * 1.3 + i * 0.27 + c.seed) % 1;
    g.beginPath(); g.arc(-12 + i * 8, -26 + k * 26, 0.9, 0, TAU); g.fill();
  }
}

function drawCrow(g, c, t) {
  const fade = c.dead ? Math.max(0, 1 - (c.t - c.deadAt) / 0.6) : 1;
  const z = c.z ?? (c.state === 'fly' ? 30 : 0);
  const flying = z > 2.5;
  const tt = c.t || t || 0;
  g.save(); g.globalAlpha = fade;
  shadow(g, c.x, c.y, flying ? 9 - Math.min(4, z * 0.05) : 7, flying ? 3 : 2.6, flying ? 0.22 : 0.32);
  const body = c.flash > 0 ? '#ffffff' : '#17161c';
  const hood = c.flash > 0 ? '#ffffff' : '#8e909a';
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (flying) {
    // from above: a black cross of wing on the wind, beating, with the grey mantle showing on its back
    g.translate(c.x, c.y - z);
    g.rotate(c.face);
    const fast = c.state === 'scatter' || c.state === 'leave';
    const beat = Math.sin(tt * (fast ? 24 : 13) + c.seed * TAU);
    const span = 17 * (0.55 + 0.45 * Math.abs(beat));
    const sweep = beat * 3;
    const wing = (s) => {
      g.beginPath();
      g.moveTo(3, s * 2.4);
      g.quadraticCurveTo(2 + sweep, s * span * 0.6, -1 + sweep, s * span);
      for (let i = 0; i < 4; i++) { g.lineTo(-3 - i * 1.6 + sweep * 0.8, s * (span - 1.2 - i * 0.6)); g.lineTo(-2.6 - i * 1.6 + sweep * 0.8, s * (span - 2.6 - i * 1.2)); }
      g.quadraticCurveTo(-5, s * span * 0.4, -4, s * 2.2);
      g.closePath();
      g.fill(); g.stroke();
    };
    g.fillStyle = body; g.strokeStyle = INK; g.lineWidth = 1.1;
    wing(-1); wing(1);
    // tail fan
    g.beginPath(); g.moveTo(-6, -1.8); g.lineTo(-13, -3.6); g.lineTo(-14, 0); g.lineTo(-13, 3.6); g.lineTo(-6, 1.8); g.closePath(); g.fill(); g.stroke();
    // body and mantle
    g.beginPath(); g.ellipse(0, 0, 7.5, 3.4, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = hood; g.beginPath(); g.ellipse(-0.5, 0, 4, 2.4, 0, 0, TAU); g.fill();
    g.fillStyle = body; g.beginPath(); g.arc(7.5, 0, 2.8, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#3a3634'; g.beginPath(); g.moveTo(9.6, -1.1); g.lineTo(13.4, 0); g.lineTo(9.6, 1.1); g.closePath(); g.fill();
    // light catching the leading edges
    g.strokeStyle = 'rgba(255,190,120,0.45)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(3, -2.6); g.quadraticCurveTo(2 + sweep, -span * 0.6, -1 + sweep, -span); g.stroke();
    g.strokeStyle = 'rgba(150,170,220,0.4)';
    g.beginPath(); g.ellipse(0, 0, 6.8, 2.8, 0, Math.PI * 1.1, Math.PI * 1.8); g.stroke();
  } else {
    // on the ground, side on: hunched, grey-hooded, stabbing at what it has found
    g.translate(c.x, c.y - 1);
    const flip = Math.cos(c.face) < 0 ? -1 : 1;
    g.scale(flip * 1.15, 1.15);
    const pecking = c.state === 'peck';
    const bob = pecking ? Math.max(0, Math.sin(tt * 9 + c.seed * 7)) : 0;
    // legs
    g.strokeStyle = INK; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-1, -4); g.lineTo(-2, 0); g.lineTo(-0.2, 0.4); g.moveTo(1.5, -4); g.lineTo(1.2, 0); g.lineTo(3, 0.4); g.stroke();
    // tail
    g.fillStyle = body; g.strokeStyle = INK; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(-5, -7); g.lineTo(-12, -4 + bob * 2); g.lineTo(-11, -2 + bob * 2); g.lineTo(-4, -4.6); g.closePath(); g.fill(); g.stroke();
    // body with the grey mantle
    g.save(); g.translate(0, -7); g.rotate(bob * 0.35);
    g.beginPath(); g.ellipse(0, 0, 6.6, 3.8, -0.15, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = hood; g.beginPath(); g.ellipse(0.6, 0.6, 4.4, 2.7, -0.15, 0, TAU); g.fill();
    g.fillStyle = body; g.beginPath(); g.ellipse(-1.6, -0.6, 4.6, 2.4, -0.25, 0, TAU); g.fill(); g.stroke();
    // head: lifted watchful, or down stabbing at the food
    const hx = 6 + bob * 1.5, hy = -2.5 + bob * 5;
    g.fillStyle = body; g.strokeStyle = INK;
    g.beginPath(); g.arc(hx, hy, 2.9, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#3a3634'; g.beginPath(); g.moveTo(hx + 2.2, hy - 1); g.lineTo(hx + 6.4, hy + 0.6 + bob * 1.2); g.lineTo(hx + 2.2, hy + 1.2); g.closePath(); g.fill();
    g.fillStyle = '#f2ead8'; g.beginPath(); g.arc(hx + 0.9, hy - 0.8, 0.8, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,176,96,0.55)'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(0, 0, 6, 3.3, -0.15, Math.PI * 1.1, Math.PI * 1.75); g.stroke();
    g.restore();
  }
  g.restore();
}

// ---- the almanac and the threat board -----------------------------------------------------------

export const BEAST_BESTIARY = [
  { kind: 'greenteeth', name: 'GREENTEETH', col: '#9fe07a', meta: 'NIGHT · IN THE POOLS · 50 HP · DRAGS', habit: 'Waits in the pools; drags under whoever drinks after dark.', answers: ['ROLL FREE', 'TORCH SINKS HER', 'SPEAR'], draw: drawBeast, state: 'reach', scale: 0.62 },
  { kind: 'crow', name: 'BOG CROWS', col: '#a9b0c4', meta: 'BY DAY · FLOCKS OF 3–5 · 4 HP · THIEVES', habit: 'Steal meat left lying and peat off an unlit rack.', answers: ['WALK AT THEM', 'LANTERN BY THE RACK', 'PICK UP DROPS'], draw: drawBeast, state: 'peck', scale: 1.6 },
];

export const BEAST_ANSWERS = {
  greenteeth: { answer: 'fears the torch', kit: [['TORCH', 'torch'], ['SPEAR', 'spear']] },
  crow: { answer: 'scatter at your step', kit: [['LANTERN', 'lantern'], ['SPEAR', 'spear']] },
};
