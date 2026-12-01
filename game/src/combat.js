// combat.js — hits that read instantly: damage numbers that float off the target, chips, clods,
// sparks and wisps that burst where a blow lands, screen shake, and drops picked up by walking over them.

import { damage } from './creatures.js';
import { addItem, ITEMS } from './crafting.js';
import { sfx } from './sound.js';

export function hitCreature(game, c, dmg, angle, tool) {
  damage(game, c, dmg, angle, tool);
  game.shake = Math.max(game.shake, 3);
  game.hitstop = 0.05;
}

export function popText(game, x, y, text, color = '#fff', big = false) {
  game.pops.push({ x, y, text, color, t: 0, life: big ? 0.9 : 1.3, big, vy: -34 });
}

const BURSTS = {
  birch: ['#efe6d0', '#cdb98c', '#7a6a4c'],
  stone: ['#b8b4aa', '#8c877d', '#e8e2d2'],
  peatbank: ['#4a3426', '#3a281e', '#6b4c34'],
  reeds: ['#c9b26a', '#9a8a4a'],
  bilberry: ['#3a3f7a', '#6a4a8a', '#4f6b3a'],
  blood: ['#7a1e1e', '#a33a2a', '#3a1010'],
  wisp: ['#cfe6ff', '#9fb8e0', '#ffffff'],
  spark: ['#ffd27a', '#ff9a3a', '#fff2c0'],
};

export function burst(game, x, y, kind, n) {
  const cols = BURSTS[kind] || BURSTS.spark;
  for (let i = 0; i < n; i++) {
    const a = game.fxRng() * Math.PI * 2, s = 40 + game.fxRng() * 110;
    game.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, g: kind === 'wisp' || kind === 'spark' ? -30 : 260, t: 0, life: 0.4 + game.fxRng() * 0.5, c: cols[i % cols.length], s: 1.2 + game.fxRng() * 2.2, glow: kind === 'wisp' || kind === 'spark' });
  }
}

export function stepFx(game, dt) {
  for (const p of game.pops) { p.t += dt; p.y += p.vy * dt; p.vy *= 0.94; }
  game.pops = game.pops.filter((p) => p.t < p.life);
  for (const p of game.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 0.96; }
  game.parts = game.parts.filter((p) => p.t < p.life);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  // drops: walk over them to take them
  const pl = game.player;
  for (const d of game.drops) {
    d.t += dt;
    if (Math.hypot(d.x - pl.x, d.y - pl.y) < 20) {
      const left = addItem(game.pack, d.id, d.n);
      if (left < d.n) { popText(game, d.x, d.y - 20, `+${d.n - left} ${ITEMS[d.id].short}`, '#fff1c8'); sfx('pickup'); }
      d.n = left;
    }
  }
  game.drops = game.drops.filter((d) => d.n > 0 && d.t < 240);
}

export function drawParticles(g, game) {
  for (const p of game.parts) {
    const k = 1 - p.t / p.life;
    g.globalAlpha = Math.max(0, k);
    g.fillStyle = p.c;
    if (p.glow) { g.shadowColor = p.c; g.shadowBlur = 6; }
    g.beginPath(); g.arc(p.x, p.y, p.s * (0.6 + k * 0.4), 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;
  }
  g.globalAlpha = 1;
}

export function drawPops(g, game) {
  g.textAlign = 'center';
  for (const p of game.pops) {
    const k = p.t / p.life;
    if (p.big) {
      // a hit lands at once, oversized, then settles: set in Fraunces italic with a hot rim, tilted a touch
      const punch = 1 - Math.min(1, k * 5);
      const size = 19 + punch * 9;
      g.globalAlpha = Math.max(0, 1 - Math.max(0, (k - 0.6) / 0.4));
      g.save(); g.translate(p.x, p.y); g.rotate(-0.08);
      g.font = `italic 900 ${size}px "Fraunces"`;
      g.lineJoin = 'round';
      g.lineWidth = 6; g.strokeStyle = 'rgba(16,10,8,0.9)'; g.strokeText(p.text, 0, 0);
      g.lineWidth = 2.2; g.strokeStyle = 'rgba(255,120,60,0.55)'; g.strokeText(p.text, 0, 0);
      g.fillStyle = p.color; g.fillText(p.text, 0, 0);
      g.restore();
      continue;
    }
    const a = k < 0.1 ? k / 0.1 : 1 - Math.max(0, (k - 0.6) / 0.4);
    g.globalAlpha = Math.max(0, a);
    g.font = '700 12px "Barlow Condensed"';
    g.lineWidth = 3.2; g.strokeStyle = 'rgba(16,12,10,0.85)';
    g.strokeText(p.text, p.x, p.y);
    g.fillStyle = p.color;
    g.fillText(p.text, p.x, p.y);
  }
  g.globalAlpha = 1;
}
