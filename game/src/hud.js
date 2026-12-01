// hud.js — the HUD in the moor's own materials (peat-brown panels, a brass hairline, Fraunces and
// Barlow Condensed): the keeper's vitals with their live rates, the night dial, the moor map with the
// threats on it, the eight-slot pack, the hearth card that states the fire-or-wall trade, callouts on
// every threat and edge arrows for the ones still out of sight, banners, and the craft and build boards.

import { ITEMS, RECIPES, CRAFT_PAGE, PACK_SLOTS, canCraft, costText, countOf } from './crafting.js';
import { STRUCTURES, BUILD_ORDER, canAfford, hearthRadius, FUEL } from './building.js';
import { clockLabel, windCompass, NIGHTS_TO_SURVIVE } from './sky.js';
import { drawIcon } from './art.js';
import { WORLD } from './moor.js';
import { bossNext } from './blackmuzzle.js';
import { frostOf } from './frost.js';

const CREAM = '#f3e8d2', DIM = 'rgba(243,232,210,0.62)', GOLD = '#e9b45c', EMBER = '#ff8a3c', RED = '#e0503e';
const F = (w, s) => `${w} ${s}px "Barlow Condensed"`;
const SERIF = (w, s, it = false) => `${it ? 'italic ' : ''}${w} ${s}px "Fraunces"`;

export function panel(g, x, y, w, h, a = 0.84) {
  g.save();
  g.fillStyle = `rgba(28,20,16,${a})`;
  g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill();
  g.strokeStyle = 'rgba(233,180,92,0.55)'; g.lineWidth = 1;
  g.beginPath(); g.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 5); g.stroke();
  g.strokeStyle = 'rgba(243,232,210,0.08)';
  g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, h - 6, 3); g.stroke();
  g.restore();
}

function text(g, s, x, y, font, color = CREAM, align = 'left') {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(s, x, y);
}

function outlined(g, s, x, y, font, color, align = 'center', ow = 3) {
  g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.lineJoin = 'round'; g.lineWidth = ow; g.strokeStyle = 'rgba(14,10,8,0.9)';
  g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
}

function rateTag(r, why) {
  if (Math.abs(r) < 0.05) return '';
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}/s${why ? ' ' + why : ''}`;
}

/** A vital's glyph in a brass ring: heart, drumstick, flame. */
function vitalGlyph(g, kind, x, y, col) {
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(0, 0, 8.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(233,180,92,0.6)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 8.5, 0, Math.PI * 2); g.stroke();
  g.fillStyle = col;
  g.beginPath();
  if (kind === 'heart') {
    g.moveTo(0, 4.2); g.bezierCurveTo(-6.5, -0.5, -4, -6, 0, -2.6); g.bezierCurveTo(4, -6, 6.5, -0.5, 0, 4.2);
  } else if (kind === 'food') {
    g.ellipse(-1.2, -1, 4.2, 3.4, -0.7, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f3e8d2'; g.beginPath(); g.roundRect(1.4, 1.2, 4.2, 1.8, 0.9); g.fill();
    g.beginPath(); g.arc(5.4, 1.4, 1.1, 0, Math.PI * 2); g.arc(5.2, 3.0, 1.1, 0, Math.PI * 2);
  } else if (kind === 'flame') {
    g.moveTo(0, -5.5); g.quadraticCurveTo(5, -0.5, 3.4, 2.8); g.quadraticCurveTo(1.6, 5.4, 0, 5); g.quadraticCurveTo(-4.2, 4.4, -3.6, 0.6); g.quadraticCurveTo(-3, -2, 0, -5.5);
  } else if (kind === 'drop') {
    g.moveTo(0, -5.6); g.bezierCurveTo(2, -2.6, 4.4, 0, 4.4, 1.8); g.arc(0, 1.8, 4.4, 0, Math.PI); g.bezierCurveTo(-4.4, 0, -2, -2.6, 0, -5.6);
  }
  g.fill();
  if (kind === 'flame') { g.fillStyle = '#ffe9a8'; g.beginPath(); g.ellipse(0, 2.2, 1.5, 2.3, 0, 0, Math.PI * 2); g.fill(); }
  if (kind === 'drop') { g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-1.6, 1.4, 1, 1.8, 0.4, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

/** A segmented bar: dark well, filled run with a lit top edge, ticks every tenth, a ghost of where the rate is taking it. */
function vitalBar(g, x, y, w, h, v, col, rate, time) {
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
  const fw = Math.max(h, (w * v) / 100);
  const grd = g.createLinearGradient(0, y, 0, y + h);
  grd.addColorStop(0, col); grd.addColorStop(1, shade(col, -0.28));
  g.fillStyle = grd; g.beginPath(); g.roundRect(x, y, fw, h, h / 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.roundRect(x + 2, y + 1, Math.max(0, fw - 4), h * 0.32, 1); g.fill();
  if (rate < -0.05) { const pulse = 0.35 + Math.sin(time * 6) * 0.25; g.fillStyle = `rgba(255,255,255,${pulse})`; g.fillRect(x + fw - 2, y, 2, h); }
  g.fillStyle = 'rgba(20,14,12,0.55)';
  for (let i = 1; i < 10; i++) g.fillRect(x + (w * i) / 10, y + 1, 1, h - 2);
  if (v < 25 && Math.sin(time * 8) > 0) { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, h / 2 + 1); g.stroke(); }
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Top left: health, hunger, warmth and stamina, each with its number and what is moving it. */
export function drawVitals(g, game) {
  const p = game.player;
  const x = 10, y = 10, w = 214, h = 124;
  panel(g, x, y, w, h);
  text(g, 'THE KEEPER', x + 11, y + 16, F(700, 10.5), GOLD);
  const status = p.lit ? 'IN THE LIGHT' : game.clockNow.isNight ? 'IN THE DARK' : 'ON THE MOOR';
  chip(g, status, x + w - 10, y + 7, p.lit ? GOLD : game.clockNow.isNight ? '#9fb8e0' : DIM);
  const warmWhy = p.rates.warmth > 1 ? 'BY THE FIRE' : game.weather.rain > 0.3 ? 'RAIN' : game.clockNow.isNight ? 'NIGHT AIR' : '';
  const rows = [
    ['heart', 'HEALTH', p.hp, '#e0503e', p.rates.hp, p.sick > 0 ? 'SICK' : ''],
    ['food', 'HUNGER', p.hunger, '#e2a23e', p.rates.hunger, ''],
    ['drop', 'THIRST', p.thirst, '#5fb4d8', p.rates.thirst, p.rates.thirst > 0 ? 'RAIN' : p.rates.warmth > 1 ? 'FIRE DRIES YOU' : ''],
    ['flame', 'WARMTH', p.warmth, p.warmth < 30 ? '#7fb0e8' : '#ff8a3c', p.rates.warmth, warmWhy],
  ];
  rows.forEach(([glyph, label, v, col, rate, why], i) => {
    const ry = y + 34 + i * 22;
    vitalGlyph(g, glyph, x + 21, ry + 2, col);
    text(g, label, x + 35, ry - 1, F(700, 9.5), CREAM);
    const tag = rateTag(rate, why);
    if (tag) text(g, tag, x + 166, ry - 1, F(600, 8.5), rate > 0 ? '#a9d38a' : '#ff9a80', 'right');
    vitalBar(g, x + 35, ry + 2, 131, 7, v, col, rate, game.time);
    text(g, String(Math.round(v)), x + w - 11, ry + 8, F(700, 17), CREAM, 'right');
  });
  const sy = y + h - 9;
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.roundRect(x + 35, sy, 131, 3, 1.5); g.fill();
  g.fillStyle = '#e8dfc6'; g.beginPath(); g.roundRect(x + 35, sy, 131 * p.stamina / 100, 3, 1.5); g.fill();
  text(g, 'STAMINA', x + 11, sy + 4, F(600, 8), DIM);
}

/** A small rounded status chip, right-aligned at (rx, y). */
function chip(g, s, rx, y, col) {
  g.font = F(700, 8.5);
  const w = g.measureText(s).width + 10;
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(rx - w, y, w, 12, 6); g.fill();
  g.strokeStyle = col; g.globalAlpha = 0.7; g.lineWidth = 1; g.beginPath(); g.roundRect(rx - w + 0.5, y + 0.5, w - 1, 11, 5.5); g.stroke(); g.globalAlpha = 1;
  text(g, s, rx - w / 2, y + 9, F(700, 8.5), col, 'center');
}

/** Top centre: which night of seven, how long until the next edge of the day, weather and wind. */
export function drawDial(g, game, view) {
  const c = game.clockNow, w = 232, h = 50, x = view.w / 2 - w / 2, y = 10;
  panel(g, x, y, w, h);
  // sun/moon disc on its arc
  const cx = x + 27, cy = y + 27;
  g.strokeStyle = 'rgba(233,180,92,0.45)'; g.lineWidth = 1.2;
  g.beginPath(); g.arc(cx, cy + 6, 16, Math.PI, 0); g.stroke();
  const a = Math.PI + (c.isNight ? (c.frac - 0.6) / 0.4 : Math.min(1, c.frac / 0.6)) * Math.PI;
  const px = cx + Math.cos(a) * 16, py = cy + 6 + Math.sin(a) * 16;
  if (c.isNight) {
    g.fillStyle = '#dfe6f5'; g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(28,20,16,1)'; g.beginPath(); g.arc(px + 2.6, py - 1.6, 5, 0, Math.PI * 2); g.fill();
  } else {
    g.fillStyle = c.phase === 'DUSK' ? EMBER : GOLD; g.shadowColor = GOLD; g.shadowBlur = 8;
    g.beginPath(); g.arc(px, py, 5.5, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
  }
  g.strokeStyle = 'rgba(243,232,210,0.3)'; g.beginPath(); g.moveTo(cx - 19, cy + 6); g.lineTo(cx + 19, cy + 6); g.stroke();
  const title = c.isNight ? `Night ${c.day} of ${NIGHTS_TO_SURVIVE}` : `${c.phase === 'DUSK' ? 'Dusk' : c.phase === 'DAWN' ? 'Dawn' : 'Day'} ${c.day}`;
  text(g, title, x + 54, y + 24, SERIF(700, 17), CREAM);
  text(g, clockLabel(c), x + w - 10, y + 22, F(700, 11), c.phase === 'DUSK' ? EMBER : c.isNight ? '#9fb8e0' : GOLD, 'right');
  // the long cold: the temperature falls night by night, and once the frost has a name it takes the line
  const fr = game.frost || frostOf(c), tC = Math.round(fr.temp - game.weather.rain * 2);
  const deg = `${tC < 0 ? '−' : ''}${Math.abs(tC)}°C`;
  if (fr.label) text(g, `${fr.label} · ${deg}`, x + 54, y + 40, F(700, 10), '#cfe6ff');
  else text(g, `${game.weather.label} · WIND ${windCompass(game.weather)} ${Math.round(game.weather.wind)} · ${deg}`, x + 54, y + 40, F(600, 10), tC <= 0 ? '#bfe0ff' : DIM);
}

/** Top right: the moor from above, the camp, the stone ring, and every hound and wraith abroad. */
export function drawMap(g, game, view) {
  const s = 116, x = view.w - s - 10, y = 10;
  panel(g, x, y, s, s + 16);
  const r = 900; // world radius shown
  const p = game.player;
  g.save();
  g.beginPath(); g.roundRect(x + 5, y + 5, s - 10, s - 10, 3); g.clip();
  const sc = WORLD.groundScale;
  g.filter = 'brightness(1.2) saturate(1.15)';
  g.drawImage(game.world.ground, (p.x - r) / sc, (p.y - r) / sc, (2 * r) / sc, (2 * r) / sc, x + 5, y + 5, s - 10, s - 10);
  g.filter = 'none';
  g.fillStyle = `rgba(6,10,24,${game.clockNow.dark * 0.3})`; g.fillRect(x, y, s, s);
  const toMap = (wx, wy) => [x + s / 2 + ((wx - p.x) / r) * (s - 10) / 2, y + s / 2 + ((wy - p.y) / r) * (s - 10) / 2];
  for (const st of game.world.stones) { const [mx, my] = toMap(st.x, st.y); g.fillStyle = '#d8d2c4'; g.fillRect(mx - 1, my - 1.5, 2, 3); }
  for (const st of game.structures) {
    const [mx, my] = toMap(st.x, st.y);
    if (st.kind === 'hearth') { g.fillStyle = st.fuel > 0 ? '#ffb040' : '#776'; g.beginPath(); g.arc(mx, my, 3, 0, Math.PI * 2); g.fill(); if (st.fuel > 0) { g.strokeStyle = 'rgba(255,176,64,0.5)'; g.beginPath(); g.arc(mx, my, (hearthRadius(st) / r) * (s - 10) / 2, 0, Math.PI * 2); g.stroke(); } }
    else { g.fillStyle = '#c9a66b'; g.fillRect(mx - 1, my - 1, 2, 2); }
  }
  for (const c of game.creatures) {
    if (c.dead || c.kind === 'hare') continue;
    const [mx, my] = toMap(c.x, c.y);
    g.fillStyle = THREAT_COLORS[c.kind] || RED;
    g.beginPath(); g.arc(mx, my, 2.6, 0, Math.PI * 2); g.fill();
  }
  g.save(); g.translate(x + s / 2, y + s / 2); g.rotate(p.aim);
  g.fillStyle = CREAM; g.beginPath(); g.moveTo(5, 0); g.lineTo(-3, -3.5); g.lineTo(-1.5, 0); g.lineTo(-3, 3.5); g.closePath(); g.fill();
  g.restore();
  g.restore();
  const threats = game.creatures.filter((c) => !c.dead && c.kind !== 'hare').length;
  text(g, 'THE WET MOOR', x + 8, y + s + 9, F(700, 9.5), GOLD);
  text(g, threats ? `${threats} ABROAD` : 'QUIET', x + s - 8, y + s + 9, F(700, 9.5), threats ? '#ff8a70' : DIM, 'right');
}

/** Bottom centre: the eight-slot pack, the held item named above it with what it is for. */
export function drawPack(g, game, view) {
  const n = PACK_SLOTS, sz = 36, gap = 5;
  const w = n * sz + (n - 1) * gap + 16, x = view.w / 2 - w / 2, y = view.h - sz - 24;
  panel(g, x, y - 8, w, sz + 16);
  text(g, 'PACK', x + 8, y - 12, F(700, 9), GOLD);
  text(g, `${game.pack.slots.filter(Boolean).length}/${n} SLOTS`, x + w - 8, y - 12, F(700, 9), DIM, 'right');
  const sel = game.pack.slots[game.pack.sel];
  if (sel) {
    const def = ITEMS[sel.id];
    const extra = sel.id === 'torch' ? ` · ${Math.ceil(sel.burn ?? 0)} s LEFT` : '';
    outlined(g, `${def.name.toUpperCase()}${extra}`, view.w / 2, y - 30, F(700, 13), CREAM);
    outlined(g, def.note, view.w / 2, y - 17, SERIF(500, 10, true), GOLD, 'center', 2.5);
  }
  for (let i = 0; i < n; i++) {
    const sx = x + 8 + i * (sz + gap), sy = y;
    const s = game.pack.slots[i];
    const on = i === game.pack.sel;
    const well = g.createLinearGradient(0, sy, 0, sy + sz);
    well.addColorStop(0, on ? 'rgba(233,180,92,0.30)' : 'rgba(0,0,0,0.42)');
    well.addColorStop(1, on ? 'rgba(233,180,92,0.12)' : 'rgba(0,0,0,0.22)');
    g.fillStyle = well; g.beginPath(); g.roundRect(sx, sy, sz, sz, 5); g.fill();
    g.strokeStyle = on ? GOLD : 'rgba(243,232,210,0.14)'; g.lineWidth = on ? 1.5 : 1;
    g.beginPath(); g.roundRect(sx + 0.5, sy + 0.5, sz - 1, sz - 1, 5); g.stroke();
    if (on) { g.strokeStyle = 'rgba(255,226,160,0.35)'; g.beginPath(); g.roundRect(sx - 2, sy - 2, sz + 4, sz + 4, 7); g.stroke(); }
    text(g, String(i + 1), sx + 4, sy + 9.5, F(700, 8.5), on ? GOLD : 'rgba(243,232,210,0.4)');
    if (s) {
      drawIcon(g, s.id, sx + sz / 2, sy + sz / 2, 15);
      if (s.n > 1) outlined(g, String(s.n), sx + sz - 4, sy + sz - 4, F(700, 12), CREAM, 'right', 2.5);
      if (s.id === 'torch') { g.fillStyle = EMBER; g.beginPath(); g.roundRect(sx + 5, sy + sz - 5, (sz - 10) * Math.max(0, (s.burn ?? 0) / ITEMS.torch.burn), 2.5, 1); g.fill(); }
    }
  }
}

/** Bottom left: the nearest hearth's fuel and reach, and the trade every log forces. */
export function drawHearthCard(g, game, view) {
  const h = nearestHearth(game);
  if (!h) return;
  const x = 10, w = 196, ht = 92, y = view.h - ht - 15;
  panel(g, x, y, w, ht);
  text(g, 'HEARTH', x + 11, y + 16, F(700, 10.5), GOLD);
  const secs = Math.ceil(h.fuel);
  chip(g, h.fuel > 0 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} OF FIRE · ${Math.round(hearthRadius(h) / 10)} m SAFE` : 'COLD · NO LIGHT', x + w - 10, y + 7, h.fuel > 45 ? GOLD : RED);
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.roundRect(x + 11, y + 23, w - 22, 6, 3); g.fill();
  const grd = g.createLinearGradient(x + 11, 0, x + w - 11, 0);
  grd.addColorStop(0, '#a3241a'); grd.addColorStop(0.5, EMBER); grd.addColorStop(1, '#ffe08a');
  g.fillStyle = grd; g.beginPath(); g.roundRect(x + 11, y + 23, Math.max(6, (w - 22) * Math.min(1, h.fuel / 300)), 6, 3); g.fill();
  const wood = countOf(game.pack, 'wood'), peat = countOf(game.pack, 'drypeat');
  // the ledger: the same wood, two answers
  const ly = y + 36;
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.roundRect(x + 8, ly, w - 16, 36, 3); g.fill();
  g.fillStyle = 'rgba(233,180,92,0.35)'; g.fillRect(x + w / 2, ly + 5, 1, 26);
  key(g, 'F', x + 16, ly + 5); text(g, 'BURN', x + 32, ly + 14, F(700, 10), EMBER);
  text(g, `1 WOOD  +${FUEL.wood} s`, x + 16, ly + 27, F(600, 9.5), wood ? CREAM : DIM);
  text(g, `PEAT +${FUEL.drypeat} s`, x + w / 2 - 6, ly + 14, F(600, 9), peat ? CREAM : DIM, 'right');
  key(g, 'B', x + w / 2 + 8, ly + 5); text(g, 'BUILD', x + w / 2 + 24, ly + 14, F(700, 10), '#d9c08a');
  text(g, '3 WOOD = 1 WALL', x + w / 2 + 8, ly + 27, F(600, 9.5), wood >= 3 ? CREAM : DIM);
  text(g, `the pack holds ${wood} wood and ${peat} dry peat`, x + w / 2, y + ht - 8, SERIF(500, 9.5, true), GOLD, 'center');
}

/** A keycap, drawn like a worn tile. */
export function key(g, s, x, y) {
  g.fillStyle = '#e9dcc0'; g.beginPath(); g.roundRect(x, y, 12, 12, 2.5); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 1, y + 10, 10, 2);
  text(g, s, x + 6, y + 9.5, F(700, 9.5), '#2a1d16', 'center');
}

function tick(g, x, y, done) {
  g.strokeStyle = done ? '#a9d38a' : 'rgba(243,232,210,0.45)'; g.lineWidth = 1.2;
  g.beginPath(); g.roundRect(x, y, 9, 9, 2); g.stroke();
  if (done) { g.strokeStyle = '#a9d38a'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + 2, y + 4.6); g.lineTo(x + 4, y + 6.8); g.lineTo(x + 7.5, y + 2); g.stroke(); }
}

/** Left: today's or tonight's checklist, each line with its live progress. */
export function drawObjectives(g, game, list) {
  const x = 10, y = 142, w = 196, h = 27 + list.items.length * 14;
  panel(g, x, y, w, h, 0.8);
  text(g, list.title, x + 10, y + 16, SERIF(700, 11.5, true), CREAM);
  const done = list.items.filter((i) => i.done).length;
  text(g, `${done}/${list.items.length} DONE`, x + w - 10, y + 15, F(700, 9), done === list.items.length ? '#a9d38a' : GOLD, 'right');
  list.items.forEach((it, i) => {
    const ry = y + 23 + i * 14;
    tick(g, x + 10, ry, it.done);
    text(g, it.text, x + 24, ry + 8.5, F(700, 9.5), it.done ? 'rgba(243,232,210,0.6)' : CREAM);
    text(g, it.note, x + w - 10, ry + 8.5, F(600, 9), it.done ? '#a9d38a' : GOLD, 'right');
  });
}

/** Right: every threat abroad, what it does, and the answers to it the keeper has ready. */
export function drawThreatBoard(g, game, view, rows) {
  if (!rows.length) return;
  const w = 186, x = view.w - w - 10, y = 150, rowH = 33, h = 22 + rows.length * rowH;
  panel(g, x, y, w, h, 0.8);
  text(g, 'THREATS', x + 10, y + 15, F(700, 9.5), '#ff8a70');
  text(g, 'WHAT STOPS THEM', x + w - 10, y + 15, F(700, 9.5), GOLD, 'right');
  rows.forEach((r, i) => {
    const ry = y + 21 + i * rowH;
    if (i) { g.fillStyle = 'rgba(233,180,92,0.18)'; g.fillRect(x + 10, ry - 2, w - 20, 1); }
    const col = THREAT_COLORS[r.kind];
    g.fillStyle = col; g.beginPath(); g.arc(x + 14, ry + 6, 2.6, 0, Math.PI * 2); g.fill();
    text(g, r.n ? `${r.name} ×${r.n}` : r.name, x + 21, ry + 9.5, F(700, 10), col);
    text(g, r.answer, x + w - 10, ry + 9.5, SERIF(500, 8.5, true), DIM, 'right');
    let cx = x + 21;
    for (const [label, ok] of r.kit) {
      g.font = F(700, 8);
      const cw = g.measureText(label).width + 15;
      g.fillStyle = ok ? 'rgba(169,211,138,0.16)' : 'rgba(0,0,0,0.3)';
      g.beginPath(); g.roundRect(cx, ry + 14, cw, 12, 6); g.fill();
      g.strokeStyle = ok ? 'rgba(169,211,138,0.7)' : 'rgba(243,232,210,0.25)'; g.lineWidth = 1;
      g.beginPath(); g.roundRect(cx + 0.5, ry + 14.5, cw - 1, 11, 5.5); g.stroke();
      text(g, `${ok ? '✓' : '·'} ${label}`, cx + cw / 2, ry + 22.8, F(700, 8), ok ? '#a9d38a' : 'rgba(243,232,210,0.55)', 'center');
      cx += cw + 3;
    }
  });
}

/** Bottom right: the recipes, with what you can make right now. */
export function drawCraftCard(g, game, view) {
  const w = 196, ht = 92, x = view.w - w - 10, y = view.h - ht - 15;
  panel(g, x, y, w, ht);
  text(g, 'C · CRAFT', x + 10, y + 16, F(700, 11), GOLD);
  text(g, 'B · BUILD', x + w - 10, y + 16, F(700, 11), GOLD, 'right');
  const near = !!nearestHearth(game, 70);
  const show = ['torch', 'boil', 'cook', 'bandage'];
  show.forEach((id, i) => {
    const r = RECIPES.find((q) => q.id === id);
    const ok = canCraft(game.pack, r, near);
    const ry = y + 30 + i * 14;
    drawIcon(g, r.out, x + 16, ry - 3, 9);
    text(g, ITEMS[r.out].name, x + 26, ry, F(700, 10.5), ok ? CREAM : DIM);
    text(g, costText(r.cost) + (r.hearth ? ' @FIRE' : ''), x + w - 10, ry, F(600, 9.5), ok ? '#a9d38a' : 'rgba(243,232,210,0.45)', 'right');
  });
}

export function nearestHearth(game, within = 1e9) {
  let best = null, bd = within;
  for (const s of game.structures) { if (s.kind !== 'hearth') continue; const d = Math.hypot(s.x - game.player.x, s.y - game.player.y); if (d < bd) { bd = d; best = s; } }
  return best;
}

const THREAT_NAMES = { hound: 'MOORHOUND', wraith: 'PEAT WRAITH', adder: 'BOG ADDER', greenteeth: 'GREENTEETH', crow: 'BOG CROWS' };
const THREAT_COLORS = { hound: '#ff7a5e', wraith: '#bcd6ff', adder: '#d8e07a', greenteeth: '#7fe0b0', crow: '#cbbfe0', alpha: '#ff5a3a' };
const THREAT_LIFT = { hound: 30, wraith: 62, adder: 18, greenteeth: 44, crow: 20 };

/** World-space tags: every threat on screen named with its distance and intent; structures with their state.
 *  Tags are laid out threats first and nudged apart so none covers another; a moved tag keeps a leader line. */
export function drawCallouts(g, game) {
  const p = game.player;
  const tags = [];
  let crowTagged = false;
  for (const c of game.creatures) {
    if (c.dead || c.kind === 'hare' || !THREAT_NAMES[c.kind]) continue;
    // a flock gets one tag, on its first bird
    if (c.kind === 'crow') { if (crowTagged) continue; crowTagged = true; }
    const d = Math.round(Math.hypot(c.x - p.x, c.y - p.y) / 10);
    tags.push({ ax: c.x, ay: c.y - THREAT_LIFT[c.kind] * (c.alpha ? 1.7 : 1), title: `${c.alpha ? 'OLD BLACKMUZZLE' : THREAT_NAMES[c.kind]} · ${d} m`, sub: c.intent, color: THREAT_COLORS[c.kind], hp: c.hp < c.max ? c.hp / c.max : null });
  }
  // in a fight the camp's calm tags step back: only a low fire, a broken wall or a dark lantern speaks up
  const fight = game.creatures.some((c) => !c.dead && (c.kind === 'hound' || c.kind === 'wraith') && Math.hypot(c.x - p.x, c.y - p.y) < 200);
  for (const s of game.structures) {
    if (fight && (s.kind === 'rack' || (s.kind === 'lantern' && s.fuel > 0) || (s.kind === 'hearth' && s.fuel > 45))) continue;
    if (s.kind === 'hearth') tags.push({ ax: s.x, ay: s.y + 30, title: s.fuel > 0 ? `HEARTH · ${Math.ceil(s.fuel)} s` : 'HEARTH · COLD', sub: s.fuel > 0 && s.fuel < 45 ? 'F · FEED IT' : '', color: s.fuel > 45 ? GOLD : RED, small: true, below: true });
    if (s.kind === 'palisade' && s.hp < s.max) tags.push({ ax: s.x, ay: s.y - 34, title: `WALL ${Math.ceil(s.hp)}/${s.max}`, sub: '', color: '#e0b080', small: true });
    if (s.kind === 'rack' && (s.wet || s.dry)) tags.push({ ax: s.x, ay: s.y - 32, title: `DRYING ${s.wet} · DRY ${s.dry}`, sub: s.dry ? 'E · TAKE' : '', color: '#d8b890', small: true });
    if (s.kind === 'lantern') tags.push({ ax: s.x + 8, ay: s.y - 40, title: s.fuel > 0 ? `TALLOW ${Math.ceil(s.fuel)} s` : 'LANTERN · DARK', sub: s.fuel > 0 ? '' : 'E · FILL', color: '#ffd27a', small: true });
  }
  // the keeper is placed first and never drawn: a tag that would land on them stacks up and over instead
  const keeper = { x: p.x, y: p.y + 2, w: 26, h: 36, ghost: true };
  const placed = [keeper];
  for (const t of tags) {
    measureTag(g, t);
    t.x = t.ax; t.y = t.below ? t.ay + t.h : t.ay;
    for (let k = 0; k < 8; k++) {
      const hitR = placed.find((q) => Math.abs(q.x - t.x) < (q.w + t.w) / 2 + 2 && Math.abs((q.y - q.h / 2) - (t.y - t.h / 2)) < (q.h + t.h) / 2 + 2);
      if (!hitR) break;
      // a tag hung below its thing (the hearth's) steps further down, never up over the flame
      t.y = t.below ? hitR.y + t.h + 3 : hitR.y - hitR.h - 3;
    }
    placed.push(t);
  }
  for (const t of placed) {
    if (t.ghost) continue;
    if (Math.abs(t.y - (t.below ? t.ay + t.h : t.ay)) > 4) {
      g.strokeStyle = t.color; g.globalAlpha = 0.6; g.lineWidth = 1;
      g.beginPath(); g.moveTo(t.ax, t.ay); g.lineTo(t.x, t.y); g.stroke(); g.globalAlpha = 1;
    }
    tag(g, t.x, t.y, t.title, t.sub, t.color, t.small);
    if (t.hp !== null && t.hp !== undefined) {
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(t.x - t.w / 2, t.y + 1, t.w, 2.5);
      g.fillStyle = t.color; g.fillRect(t.x - t.w / 2, t.y + 1, t.w * Math.max(0, t.hp), 2.5);
    }
  }
}

function measureTag(g, t) {
  g.font = F(700, t.small ? 9.5 : 10.5);
  const tw = g.measureText(t.title).width;
  g.font = F(600, 8.5);
  const sw = t.sub ? g.measureText(t.sub).width : 0;
  t.w = Math.max(tw, sw) + 12; t.h = t.sub ? 24 : 14;
}

function tag(g, x, y, title, sub, color, small = false) {
  const t = { title, sub, small };
  measureTag(g, t);
  const { w, h } = t;
  g.fillStyle = 'rgba(20,14,12,0.8)';
  g.beginPath(); g.roundRect(x - w / 2, y - h, w, h, 3); g.fill();
  g.fillStyle = color; g.beginPath(); g.roundRect(x - w / 2, y - h, 2.5, h, [3, 0, 0, 3]); g.fill();
  text(g, title, x + 1, y - h + 11, F(700, small ? 9.5 : 10.5), color, 'center');
  if (sub) text(g, sub, x + 1, y - 4, F(600, 8.5), CREAM, 'center');
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The screen rects the HUD panels hold, [x0, y0, x1, y1] in HUD units, so world markers can keep out of them. */
function hudPanels(game, W, H) {
  const boards = game.ui.craftOpen || game.ui.buildOpen;
  return [
    [10, 10, 224, 134], [10, 142, 206, 226], [W / 2 - 118, 10, W / 2 + 118, 60],
    [W - 126, 10, W - 10, 142], boards ? [W - 310, 146, W - 10, 460] : [W - 198, 150, W - 10, 240],
    [10, H - 108, 206, H - 12], [W - 208, H - 108, W - 10, H - 12], [W / 2 - 172, H - 98, W / 2 + 172, H - 12],
  ];
}

/** Threats out of sight get an arrow on the screen's edge, so danger is seen before it arrives.
 *  `view` is the world view (HUD view / zoom); the arrow slides inward until it clears every panel. */
export function drawEdgeArrows(g, game, view, cam, zoom = 1) {
  const panels = hudPanels(game, view.w * zoom, view.h * zoom);
  const blocked = (x, y) => panels.some(([x0, y0, x1, y1]) => x * zoom > x0 - 36 && x * zoom < x1 + 36 && y * zoom > y0 - 18 && y * zoom < y1 + 18);
  const p = game.player;
  for (const c of game.creatures) {
    if (c.dead || c.kind === 'hare' || c.kind === 'adder') continue;
    const sx = c.x - cam.x + view.w / 2, sy = c.y - cam.y + view.h / 2;
    if (sx > 0 && sy > 20 && sx < view.w && sy < view.h) continue;
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d > 900) continue;
    const a0 = Math.atan2(c.y - cam.y, c.x - cam.x);
    const mx = view.w / 2 - 40, my = view.h / 2 - 70;
    const sideHit = mx / Math.abs(Math.cos(a0) || 1e-6) < my / Math.abs(Math.sin(a0) || 1e-6);
    let k = Math.min(mx / Math.abs(Math.cos(a0) || 1e-6), my / Math.abs(Math.sin(a0) || 1e-6));
    let ex = view.w / 2 + Math.cos(a0) * k, ey = view.h / 2 + Math.sin(a0) * k;
    // first slide along the screen edge to the nearest gap between panels; only if the whole edge
    // is taken does the arrow come inward along its bearing
    if (blocked(ex, ey)) {
      let found = false;
      for (let off = 3; off <= 130 && !found; off += 3) {
        for (const s of [1, -1]) {
          const tx = sideHit ? ex : clamp(ex + s * off, view.w / 2 - mx, view.w / 2 + mx);
          const ty = sideHit ? clamp(ey + s * off, view.h / 2 - my, view.h / 2 + my) : ey;
          if (!blocked(tx, ty)) { ex = tx; ey = ty; found = true; break; }
        }
      }
      if (!found) {
        while (k > 50 && blocked(view.w / 2 + Math.cos(a0) * k, view.h / 2 + Math.sin(a0) * k)) k -= 3;
        ex = view.w / 2 + Math.cos(a0) * k; ey = view.h / 2 + Math.sin(a0) * k;
      }
    }
    // the arrow points from where it sits to the creature, so a slid arrow still aims true
    const a = Math.atan2(sy - ey, sx - ex);
    const col = c.kind === 'wraith' ? '#bcd6ff' : '#ff7a5e';
    g.save(); g.translate(ex, ey); g.rotate(a);
    g.fillStyle = col; g.strokeStyle = 'rgba(14,10,8,0.9)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(12, 0); g.lineTo(-4, -8); g.lineTo(0, 0); g.lineTo(-4, 8); g.closePath(); g.stroke(); g.fill();
    g.restore();
    outlined(g, `${c.kind === 'hound' ? 'HOUND' : 'WRAITH'} ${Math.round(d / 10)} m`, ex - Math.cos(a) * 22, ey - Math.sin(a) * 14 + 4, F(700, 10), col, 'center', 2.5);
  }
}

/** Big event headline: nightfall, dawn, a wall falling. Fraunces, set over the world. */
export function drawBanner(g, game, view) {
  const b = game.banner;
  if (!b) return;
  const k = b.t / b.life;
  const a = k < 0.12 ? k / 0.12 : k > 0.8 ? (1 - k) / 0.2 : 1;
  g.save(); g.globalAlpha = Math.max(0, a);
  const y = 146;
  // the title is set as large as the centre column between the side panels allows
  let size = 25;
  g.font = SERIF(800, size);
  while (g.measureText(b.title).width > view.w - 440 && size > 16) { size -= 0.5; g.font = SERIF(800, size); }
  const tw = g.measureText(b.title).width;
  g.font = F(700, 10.5);
  const sw = g.measureText(b.sub || '').width;
  const w = Math.max(tw, sw) + 44;
  const grd = g.createLinearGradient(view.w / 2 - w / 2, 0, view.w / 2 + w / 2, 0);
  grd.addColorStop(0, 'rgba(24,17,14,0)'); grd.addColorStop(0.16, 'rgba(24,17,14,0.86)'); grd.addColorStop(0.84, 'rgba(24,17,14,0.86)'); grd.addColorStop(1, 'rgba(24,17,14,0)');
  g.fillStyle = grd; g.fillRect(view.w / 2 - w / 2, y - 26, w, b.sub ? 46 : 34);
  const rule = g.createLinearGradient(view.w / 2 - w / 2, 0, view.w / 2 + w / 2, 0);
  rule.addColorStop(0, 'rgba(233,180,92,0)'); rule.addColorStop(0.5, 'rgba(233,180,92,0.85)'); rule.addColorStop(1, 'rgba(233,180,92,0)');
  g.fillStyle = rule; g.fillRect(view.w / 2 - w / 2, y - 26, w, 1); g.fillRect(view.w / 2 - w / 2, y + (b.sub ? 19 : 7), w, 1);
  // a small diamond at the centre of each rule
  for (const ry of [y - 26, y + (b.sub ? 19 : 7)]) { g.save(); g.translate(view.w / 2, ry + 0.5); g.rotate(Math.PI / 4); g.fillStyle = GOLD; g.fillRect(-2.2, -2.2, 4.4, 4.4); g.restore(); }
  outlined(g, b.title, view.w / 2, y, SERIF(800, size), b.color || CREAM, 'center', 4);
  if (b.sub) outlined(g, b.sub, view.w / 2, y + 13.5, F(700, 10.5), GOLD, 'center', 3);
  g.restore();
}

/** When Old Blackmuzzle is near, his name and hide take the place of the hint under the dial. */
export function drawBossBar(g, game, view) {
  const p = game.player;
  const a = game.creatures.find((c) => c.alpha && !c.dead && Math.hypot(c.x - p.x, c.y - p.y) < 700);
  if (!a) return false;
  const w = 300, x = view.w / 2 - w / 2, y = 64;
  panel(g, x, y, w, 52, 0.9);
  text(g, bossNext(a), x + w / 2, y + 46, F(700, 9), a.state === 'stun' ? '#ffe27a' : '#ffb090', 'center');
  text(g, 'Old Blackmuzzle', x + 12, y + 17, SERIF(800, 14), '#ff8a6a');
  text(g, 'THE PACK\'S ALPHA · NO TORCH TURNS HIM', x + w - 12, y + 16, F(700, 8.5), DIM, 'right');
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x + 12, y + 24, w - 64, 8);
  const k = Math.max(0, a.hp / a.max);
  const grd = g.createLinearGradient(x + 12, 0, x + 12 + (w - 64) * k, 0);
  grd.addColorStop(0, '#8a1e16'); grd.addColorStop(1, '#ff5a3a');
  g.fillStyle = grd; g.fillRect(x + 12, y + 24, (w - 64) * k, 8);
  g.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 1; i < 14; i++) g.fillRect(x + 12 + i * (w - 64) / 14, y + 24, 1, 8);
  text(g, `${Math.ceil(a.hp)}/${a.max}`, x + w - 12, y + 32, F(700, 10), CREAM, 'right');
  return true;
}

export function drawHint(g, game, view) {
  if (drawBossBar(g, game, view) || !game.hint) return;
  // the context prompt sits under the night dial, a dark pill with a brass edge
  g.font = F(700, 10.5);
  const w = g.measureText(game.hint).width + 22, x = view.w / 2 - w / 2, y = 66;
  g.fillStyle = 'rgba(24,17,14,0.86)'; g.beginPath(); g.roundRect(x, y, w, 18, 9); g.fill();
  g.strokeStyle = 'rgba(233,180,92,0.6)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x + 0.5, y + 0.5, w - 1, 17, 8.5); g.stroke();
  text(g, game.hint, view.w / 2, y + 12.5, F(700, 10.5), '#ffe2a0', 'center');
}

export function drawControls(g, view) {
  text(g, 'WASD MOVE · CLICK GATHER / STRIKE · SPACE ROLL · SHIFT RUN · F FEED · E USE · C CRAFT · B BUILD · J ALMANAC · M CHART · 1–8 PACK', view.w / 2, view.h - 5, F(600, 8.5), 'rgba(243,232,210,0.55)', 'center');
}

/** The craft board (C): every recipe with its icon, cost and what it saves; number keys make one. */
export function drawCraftBoard(g, game, view) {
  const pages = Math.ceil(RECIPES.length / CRAFT_PAGE), pg = (game.ui.craftPage || 0) % pages;
  const list = RECIPES.slice(pg * CRAFT_PAGE, pg * CRAFT_PAGE + CRAFT_PAGE);
  const w = 300, rowH = 28, h = 40 + CRAFT_PAGE * rowH + 22, x = view.w - w - 10, y = 146;
  panel(g, x, y, w, h, 0.93);
  text(g, 'Craft', x + 14, y + 26, SERIF(800, 20), CREAM);
  g.font = SERIF(800, 20); const tw = g.measureText('Craft').width;
  text(g, `${RECIPES.length} RECIPES · PAGE ${pg + 1}/${pages}`, x + 22 + tw, y + 24, F(700, 9.5), DIM);
  for (let k = 0; k < pages; k++) { g.fillStyle = k === pg ? GOLD : 'rgba(233,180,92,0.3)'; g.beginPath(); g.arc(x + w - 18 - (pages - 1 - k) * 11, y + 21, 3.2, 0, Math.PI * 2); g.fill(); }
  const near = !!nearestHearth(game, 70);
  list.forEach((r, i) => {
    const ry = y + 40 + i * rowH;
    const ok = canCraft(game.pack, r, near);
    g.fillStyle = ok ? 'rgba(233,180,92,0.12)' : 'rgba(0,0,0,0.2)'; g.beginPath(); g.roundRect(x + 10, ry, w - 20, rowH - 4, 3); g.fill();
    text(g, String(i + 1), x + 20, ry + 17, F(700, 12), ok ? GOLD : DIM);
    drawIcon(g, r.out, x + 42, ry + 13, 14);
    text(g, ITEMS[r.out].name.toUpperCase(), x + 58, ry + 12, F(700, 12), ok ? CREAM : DIM);
    text(g, r.why, x + 58, ry + 23, F(600, 9.5), ok ? '#a9d38a' : 'rgba(243,232,210,0.45)');
    text(g, costText(r.cost), x + w - 18, ry + 12, F(700, 11), ok ? CREAM : '#e08a70', 'right');
    if (r.hearth) text(g, near ? 'AT THE HEARTH ✓' : 'NEEDS THE HEARTH', x + w - 18, ry + 23, F(600, 9), near ? '#a9d38a' : '#e08a70', 'right');
  });
  text(g, `PRESS 1–${list.length} TO MAKE ONE · Q NEXT PAGE · C CLOSES`, x + w / 2, y + h - 8, F(600, 9.5), DIM, 'center');
}

/** The build board (B): the five structures; pick one and place its ghost with the mouse. */
export function drawBuildBoard(g, game, view) {
  const w = 300, rowH = 30, h = 40 + BUILD_ORDER.length * rowH + 22, x = view.w - w - 10, y = 150;
  panel(g, x, y, w, h, 0.93);
  text(g, 'Build', x + 14, y + 26, SERIF(800, 20), CREAM);
  text(g, 'wood spent here is wood the fire will not have', x + w - 14, y + 25, SERIF(500, 10, true), GOLD, 'right');
  BUILD_ORDER.forEach((k, i) => {
    const s = STRUCTURES[k], ry = y + 40 + i * rowH, ok = canAfford(game.pack, k);
    g.fillStyle = ok ? 'rgba(233,180,92,0.12)' : 'rgba(0,0,0,0.2)'; g.beginPath(); g.roundRect(x + 10, ry, w - 20, rowH - 4, 3); g.fill();
    text(g, s.key, x + 20, ry + 17, F(700, 12), ok ? GOLD : DIM);
    drawIcon(g, k, x + 42, ry + 13, 14);
    text(g, s.name.toUpperCase(), x + 58, ry + 12, F(700, 12), ok ? CREAM : DIM);
    text(g, s.why, x + 58, ry + 23, F(600, 9.5), ok ? '#a9d38a' : 'rgba(243,232,210,0.45)');
    text(g, costText(s.cost), x + w - 18, ry + 12, F(700, 11), ok ? CREAM : '#e08a70', 'right');
  });
  text(g, `PRESS 1–${BUILD_ORDER.length} · CLICK TO PLACE · R TURN · RIGHT-CLICK CANCELS`, x + w / 2, y + h - 8, F(600, 9.5), DIM, 'center');
}

/** Sixteen marks a run can earn, each read off what the keeper actually did. */
export function keeperMarks(game, won) {
  const s = game.stats, p = game.player, filled = game.pack.slots.filter(Boolean).length;
  return [
    ['FIRST FIRE', s.fed >= 1], ['STOKER', s.fed >= 25], ['RINGWRIGHT', s.built >= 6], ['MASON', s.built >= 14],
    ['HOUNDBANE', s.hounds >= 10], ['PACKBREAKER', s.hounds >= 30], ['WRAITHCUTTER', s.wraiths >= 1], ['UNMAKER', s.wraiths >= 6],
    ['HANDWORK', s.crafted >= 10], ['TINKER', s.crafted >= 30], ['MOOR-FED', s.gathered >= 100], ['CUTTER', s.gathered >= 250],
    ['ALPHA FELLED', !!s.alpha], ['SEVEN DAWNS', won], ['HALE', won && p.hp >= 70], ['FULL PACK', filled >= 8],
  ];
}

/** Title, pause, death and dawn screens. */
export function drawScreen(g, game, view, kind) {
  g.fillStyle = kind === 'title' ? 'rgba(10,8,14,0.35)' : 'rgba(10,8,14,0.6)';
  g.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2, cy = view.h / 2;
  if (kind === 'title') {
    outlined(g, 'Tallowmoor', cx, cy - 34, SERIF(900, 66), CREAM, 'center', 6);
    outlined(g, 'Seven nights on the wet moor. The fire eats what the wall needs.', cx, cy, SERIF(500, 16, true), GOLD, 'center', 4);
    const blink = 0.6 + Math.sin(game.time * 3) * 0.4;
    g.globalAlpha = blink; outlined(g, 'CLICK OR PRESS ENTER TO TAKE UP THE KEEPING', cx, cy + 46, F(700, 14), CREAM, 'center', 3); g.globalAlpha = 1;
    outlined(g, 'Gather birch, stone, peat and reed by day · feed the hearth or raise the palisade · keep the hounds at the edge of the light', cx, cy + 72, F(600, 11), DIM, 'center', 3);
  } else if (kind === 'pause') {
    outlined(g, 'Paused', cx, cy, SERIF(800, 40), CREAM, 'center', 5);
    outlined(g, 'P OR ESC TO RETURN · M MUTES', cx, cy + 26, F(700, 12), GOLD, 'center', 3);
  } else {
    // the run's ledger: how it ended, then eight tiles of what the keeper did
    const won = kind === 'won', s = game.stats, day = game.clockNow.day;
    const w = 540, h = 318, x = cx - w / 2, y = cy - h / 2 - 6;
    panel(g, x, y, w, h, 0.93);
    text(g, won ? 'RESCUED AT THE SEVENTH DAWN · THE RUN IS KEPT' : `THE MOOR KEPT YOU · NIGHT ${day} OF ${NIGHTS_TO_SURVIVE}`, cx, y + 24, F(700, 11), won ? GOLD : RED, 'center');
    outlined(g, won ? 'The Seventh Dawn' : 'The Moor Keeps You', cx, y + 64, SERIF(900, 40), won ? '#ffe2a0' : CREAM, 'center', 5);
    text(g, won ? 'You kept the fire seven nights. The drovers found the hearth still warm.' : `${game.player.cause}.`, cx, y + 86, SERIF(500, 13, true), CREAM, 'center');
    const tiles = [
      ['NIGHTS KEPT', `${won ? NIGHTS_TO_SURVIVE : day - 1}/${NIGHTS_TO_SURVIVE}`], ['HOUNDS DOWN', s.hounds], ['WRAITHS UNMADE', s.wraiths], ['OLD BLACKMUZZLE', s.alpha ? 'FELLED' : won ? 'OUTLASTED' : '—'],
      ['GATHERED', s.gathered], ['CRAFTED', s.crafted], ['RAISED', s.built], ['FIRES FED', s.fed],
    ];
    const tw = (w - 40 - 3 * 8) / 4;
    tiles.forEach(([label, v], i) => {
      const tx = x + 20 + (i % 4) * (tw + 8), ty = y + 102 + Math.floor(i / 4) * 56;
      g.fillStyle = 'rgba(0,0,0,0.32)'; g.beginPath(); g.roundRect(tx, ty, tw, 48, 4); g.fill();
      g.strokeStyle = 'rgba(233,180,92,0.3)'; g.lineWidth = 1; g.beginPath(); g.roundRect(tx + 0.5, ty + 0.5, tw - 1, 47, 4); g.stroke();
      text(g, String(v), tx + tw / 2, ty + 27, SERIF(800, String(v).length > 6 ? 15 : 21), i === 3 && s.alpha ? '#ff8a6a' : CREAM, 'center');
      text(g, label, tx + tw / 2, ty + 41, F(700, 8.5), DIM, 'center');
    });
    // the keeper's marks: what this run earned, out of every mark the moor gives
    const marks = keeperMarks(game, won), got = marks.filter((m) => m[1]).length;
    const my = y + 222;
    text(g, `KEEPER'S MARKS · ${got} OF ${marks.length}`, x + 20, my, F(700, 10), GOLD);
    const mw = (w - 40) / 8;
    marks.forEach(([name, ok], i) => {
      const mx = x + 20 + (i % 8) * mw + mw / 2, mty = my + 18 + Math.floor(i / 8) * 26;
      g.beginPath(); g.arc(mx - mw / 2 + 8, mty - 3, 5, 0, Math.PI * 2);
      g.fillStyle = ok ? '#e9b45c' : 'rgba(0,0,0,0.4)'; g.fill();
      g.strokeStyle = ok ? '#ffe2a0' : 'rgba(233,180,92,0.35)'; g.lineWidth = 1; g.stroke();
      text(g, name, mx - mw / 2 + 16, my + 18 + Math.floor(i / 8) * 26, F(700, 8), ok ? CREAM : 'rgba(243,232,210,0.35)');
    });
    text(g, 'PRESS ENTER TO KEEP THE MOOR AGAIN', cx, y + h - 16, F(700, 11), GOLD, 'center');
  }
}
