// chart.js — the keeper's chart (M): the whole wet moor on one page. The ground as it lies, fogged
// where the keeper has not walked, each kind of ground named with what it gives and what lives on it,
// the landmarks, and every creature abroad right now, so a day's gathering can be planned before dusk.

import { WORLD, CAMP } from './moor.js';
import { drawIcon } from './art.js';
import { panel } from './hud.js';

const CREAM = '#f3e8d2', DIM = 'rgba(243,232,210,0.62)', GOLD = '#e9b45c';
const F = (w, s) => `${w} ${s}px "Barlow Condensed"`;
const SERIF = (w, s, it = false) => `${it ? 'italic ' : ''}${w} ${s}px "Fraunces"`;
const CELL = 100, N = WORLD.w / CELL;

const GROUNDS = [
  { band: 'water', name: 'The Black Pools', rgb: [78, 104, 112], gives: ['bogwater', 'reed'], what: 'BOG WATER · REED', note: 'Wading chills you. By night Greenteeth waits under the water.' },
  { band: 'peat', name: 'The Turf Cuttings', rgb: [96, 74, 52], gives: ['peat', 'reed'], what: 'WET PEAT · REED', note: 'Soft going. Dry the peat on a rack: 14 s becomes 120 s.' },
  { band: 'heather', name: 'Ling Heath', rgb: [128, 86, 112], gives: ['berries', 'wood'], what: 'BILBERRY · BIRCH · STONE', note: 'Bog adders lie coiled in the heather by day.' },
  { band: 'grass', name: 'The Bent Moor', rgb: [150, 138, 78], gives: ['wood', 'berries'], what: 'BIRCH · BILBERRY', note: 'Birch stands and grazing hares. The hounds hunt it at night.' },
  { band: 'rock', name: 'Grey Tor', rgb: [128, 124, 116], gives: ['stone'], what: 'STONE', note: 'Stone for axes, hearths and stake traps.' },
];
const DOT = { hound: '#ff6a4e', wraith: '#bcd6ff', adder: '#d8e07a', hare: '#e8d6b4', greenteeth: '#7fe0b0', crow: '#cbbfe0' };
const NODE_DOT = { birch: '#e8efe0', stone: '#bdb8ac', peatbank: '#3a2a1c', reeds: '#7fb8a8', bilberry: '#8a6ac8' };

function text(g, s, x, y, font, color = CREAM, align = 'left') {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(s, x, y);
}

/** Mark the cells around the keeper as walked; the chart unfogs them. Cheap enough to run every frame. */
export function stepChart(game) {
  if (!game.seen) game.seen = new Uint8Array(N * N);
  const p = game.player, r = 3;
  const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x >= 0 && y >= 0 && x < N && y < N && (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 1) game.seen[y * N + x] = 1;
  }
}

/** Where to letter each ground's name: the cell of that ground lying deepest inside it. */
function placeNames(game) {
  if (game.world.chartNames) return game.world.chartNames;
  const G = 40, step = WORLD.w / G, band = [];
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) band.push(game.terrain((x + 0.5) * step, (y + 0.5) * step).band);
  const names = [];
  for (const gr of GROUNDS) {
    let best = null, bd = -1;
    for (let i = 0; i < band.length; i++) {
      if (band[i] !== gr.band) continue;
      const x = i % G, y = (i / G) | 0;
      if (x < 4 || y < 3 || x > G - 5 || y > G - 3) continue;
      let d = 1;
      while (d < 8 && [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d], [d, -d], [-d, d]].every(([ox, oy]) => band[(y + oy) * G + x + ox] === gr.band)) d++;
      const away = Math.hypot((x + 0.5) * step - CAMP.x, (y + 0.5) * step - CAMP.y);
      const score = d * 10 - away / 400 - names.reduce((s, n) => s + (Math.hypot(n.x - x * step, n.y - y * step) < 700 ? 30 : 0), 0);
      if (score > bd) { bd = score; best = { x: (x + 0.5) * step, y: (y + 0.5) * step, gr }; }
    }
    if (best) names.push(best);
  }
  game.world.chartNames = names;
  return names;
}

export function drawChart(g, game, view) {
  if (!game.seen) stepChart(game);
  g.save();
  g.fillStyle = 'rgba(6,5,8,0.74)'; g.fillRect(0, 0, view.w, view.h);
  const px = 16, py = 14, pw = view.w - 32, ph = view.h - 28;
  panel(g, px, py, pw, ph);
  text(g, 'The Keeper’s Chart', px + 16, py + 30, SERIF(800, 21, true), CREAM);
  const tw = g.measureText('The Keeper’s Chart').width;
  text(g, 'THE WET MOOR · 320 M ACROSS · NORTH IS UP', px + 30 + tw, py + 29, F(700, 9.5), DIM);
  text(g, 'M · CLOSE', px + pw - 16, py + 29, F(700, 10), GOLD, 'right');

  // --- the map: the moor's own painted ground, brightened like ink on vellum, fog where unwalked
  const S = 376, mx = px + 16, my = py + 44, k = S / WORLD.w;
  const toMap = (x, y) => [mx + x * k, my + y * k];
  g.save();
  g.beginPath(); g.roundRect(mx, my, S, S, 4); g.clip();
  g.filter = 'brightness(1.22) saturate(1.15) contrast(1.05)';
  g.drawImage(game.world.ground, mx, my, S, S);
  g.filter = 'none';
  // the sheep track, dashed
  g.strokeStyle = 'rgba(240,222,180,0.75)'; g.lineWidth = 1.2; g.setLineDash([3, 2.5]);
  g.beginPath();
  game.world.track.forEach(([ax, ay, bx, by], i) => { const [a1, a2] = toMap(ax, ay), [b1, b2] = toMap(bx, by); if (!i) g.moveTo(a1, a2); g.lineTo(b1, b2); });
  g.stroke(); g.setLineDash([]);
  // what grows where, only on ground the keeper has walked
  for (const n of game.world.nodes) {
    if (n.dead || !game.seen[Math.floor(n.y / CELL) * N + Math.floor(n.x / CELL)]) continue;
    const [x, y] = toMap(n.x, n.y);
    g.fillStyle = NODE_DOT[n.kind]; g.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
  }
  // fog: a soft-edged veil over every cell not yet walked
  const fog = document.createElement('canvas'); fog.width = N; fog.height = N;
  const fg = fog.getContext('2d'), img = fg.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { img.data[i * 4] = 30; img.data[i * 4 + 1] = 22; img.data[i * 4 + 2] = 16; img.data[i * 4 + 3] = game.seen[i] ? 0 : 200; }
  fg.putImageData(img, 0, 0);
  // blown up soft, then hatched like an unsurveyed sheet
  const veil = document.createElement('canvas'); veil.width = veil.height = S;
  const vg = veil.getContext('2d');
  vg.imageSmoothingEnabled = true; vg.drawImage(fog, 0, 0, S, S);
  vg.globalCompositeOperation = 'source-atop';
  vg.strokeStyle = 'rgba(233,180,92,0.22)'; vg.lineWidth = 0.8;
  for (let d = -S; d < S; d += 5) { vg.beginPath(); vg.moveTo(d, S); vg.lineTo(d + S, 0); vg.stroke(); }
  g.drawImage(veil, mx, my);
  // chart squares, lettered and numbered
  g.strokeStyle = 'rgba(40,28,18,0.35)'; g.lineWidth = 0.8;
  for (let i = 1; i < 8; i++) { const t = (i * S) / 8; g.beginPath(); g.moveTo(mx + t, my); g.lineTo(mx + t, my + S); g.moveTo(mx, my + t); g.lineTo(mx + S, my + t); g.stroke(); }
  for (let i = 0; i < 8; i++) {
    text(g, 'ABCDEFGH'[i], mx + (i + 0.5) * S / 8, my + 10, F(700, 8.5), 'rgba(30,20,12,0.7)', 'center');
    text(g, String(i + 1), mx + 4, my + (i + 0.5) * S / 8 + 3, F(700, 8.5), 'rgba(30,20,12,0.7)');
  }
  // the grounds, lettered where each lies deepest
  for (const nm of placeNames(game)) {
    const [x, y] = toMap(nm.x, nm.y);
    g.font = SERIF(700, 10.5, true); g.textAlign = 'center';
    g.lineWidth = 3; g.strokeStyle = 'rgba(20,14,10,0.75)'; g.strokeText(nm.gr.name, x, y);
    g.fillStyle = '#fff4dc'; g.fillText(nm.gr.name, x, y);
  }
  // landmarks: the standing stones and the keeper's fire
  const ring = game.world.stones.reduce((a, s) => [a[0] + s.x / game.world.stones.length, a[1] + s.y / game.world.stones.length], [0, 0]);
  for (const st of game.world.stones) { const [x, y] = toMap(st.x, st.y); g.fillStyle = '#efe8da'; g.fillRect(x - 1, y - 2, 2, 4); }
  const [rx, ry] = toMap(ring[0], ring[1]);
  outlined(g, 'THE BROKEN RING', rx, ry - 12, F(700, 8.5), '#efe8da');
  for (const s of game.structures) { const [x, y] = toMap(s.x, s.y); g.fillStyle = s.kind === 'palisade' ? '#c49a62' : '#ffd27a'; g.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); }
  const [cx, cy] = toMap(CAMP.x, CAMP.y);
  const glow = g.createRadialGradient(cx, cy, 1, cx, cy, 22); glow.addColorStop(0, 'rgba(255,170,70,0.75)'); glow.addColorStop(1, 'rgba(255,170,70,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, 22, 0, Math.PI * 2); g.fill();
  drawIcon(g, 'torch', cx, cy - 2, 9);
  outlined(g, 'THE KEEPER’S FIRE', cx, cy + 16, F(700, 8.5), '#ffd9a0');
  // everything abroad right now
  for (const c of game.creatures) {
    if (c.dead) continue;
    const [x, y] = toMap(c.x, c.y);
    g.fillStyle = c.alpha ? '#ff3a22' : DOT[c.kind]; g.strokeStyle = 'rgba(10,6,4,0.8)'; g.lineWidth = 1;
    g.beginPath(); g.arc(x, y, c.alpha ? 4 : 2.6, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  const [ux, uy] = toMap(game.player.x, game.player.y);
  g.fillStyle = '#c8402e'; g.strokeStyle = '#fff4dc'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(ux, uy, 4, 0, Math.PI * 2); g.fill(); g.stroke();
  outlined(g, 'YOU', ux + 8, uy + 3, F(700, 9), '#fff4dc', 'left');
  g.restore();
  g.strokeStyle = 'rgba(233,180,92,0.55)'; g.lineWidth = 1; g.beginPath(); g.roundRect(mx + 0.5, my + 0.5, S - 1, S - 1, 4); g.stroke();
  // scale bar: 50 m
  const sb = 500 * k;
  g.fillStyle = 'rgba(20,14,10,0.7)'; g.fillRect(mx + S - sb - 12, my + S - 14, sb, 3);
  g.fillStyle = '#fff4dc'; g.fillRect(mx + S - sb - 12, my + S - 14, sb / 2, 3);
  outlined(g, '50 M', mx + S - 12 - sb / 2, my + S - 18, F(700, 8), '#fff4dc');

  // --- the key: each ground, what it gives and what it costs to work it
  const kx = mx + S + 18, kw = px + pw - 16 - kx;
  let y = my + 8;
  text(g, 'WHAT EACH GROUND GIVES', kx, y, F(700, 11), GOLD);
  g.fillStyle = 'rgba(233,180,92,0.35)'; g.fillRect(kx, y + 4, kw, 1);
  y += 14;
  for (const gr of GROUNDS) {
    g.fillStyle = `rgb(${gr.rgb.map((v) => Math.min(255, v * 1.22)).join(',')})`;
    g.beginPath(); g.roundRect(kx, y + 2, 14, 30, 3); g.fill();
    g.strokeStyle = 'rgba(233,180,92,0.5)'; g.lineWidth = 0.8; g.stroke();
    text(g, gr.name, kx + 22, y + 12, SERIF(700, 11.5, true), CREAM);
    g.font = SERIF(700, 11.5, true); let ix = kx + 30 + g.measureText(gr.name).width;
    for (const id of gr.gives) { drawIcon(g, id, ix, y + 8, 7); ix += 15; }
    text(g, gr.what, kx + kw, y + 12, F(700, 8.5), '#a9d38a', 'right');
    text(g, gr.note, kx + 22, y + 26, F(600, 9), DIM);
    y += 40;
  }
  y += 2;
  text(g, 'ON THE CHART', kx, y, F(700, 11), GOLD);
  g.fillStyle = 'rgba(233,180,92,0.35)'; g.fillRect(kx, y + 4, kw, 1);
  y += 18;
  const counts = {};
  for (const c of game.creatures) if (!c.dead) counts[c.alpha ? 'alpha' : c.kind] = (counts[c.alpha ? 'alpha' : c.kind] || 0) + 1;
  const legend = [['hound', 'MOORHOUND'], ['wraith', 'PEAT WRAITH'], ['greenteeth', 'GREENTEETH'], ['adder', 'BOG ADDER'], ['hare', 'MOOR HARE'], ['crow', 'BOG CROWS']];
  legend.forEach(([kind, name], i) => {
    const lx = kx + (i % 3) * (kw / 3), ly = y + Math.floor(i / 3) * 15;
    g.fillStyle = DOT[kind]; g.beginPath(); g.arc(lx + 4, ly - 3, 3, 0, Math.PI * 2); g.fill();
    text(g, name, lx + 12, ly, F(700, 9), CREAM);
    text(g, counts[kind] ? `×${counts[kind]}` : '—', lx + kw / 3 - 8, ly, F(700, 9), counts[kind] ? DOT[kind] : DIM, 'right');
  });
  y += 32;
  const walked = game.seen.reduce((s, v) => s + v, 0) / (N * N);
  text(g, `WALKED ${Math.round(walked * 100)}% OF THE MOOR`, kx, y, F(700, 10), CREAM);
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.roundRect(kx, y + 5, kw, 5, 2.5); g.fill();
  g.fillStyle = GOLD; g.beginPath(); g.roundRect(kx, y + 5, Math.max(5, kw * walked), 5, 2.5); g.fill();
  text(g, 'The fog lifts where you walk; birch, stone and peat show once you have seen them.', kx, y + 24, SERIF(500, 8.5, true), GOLD);
  y += 44;
  text(g, 'WHEN THE DARK COMES', kx, y, F(700, 11), '#9fb8e0');
  g.fillStyle = 'rgba(159,184,224,0.35)'; g.fillRect(kx, y + 4, kw, 1);
  [
    ['hound', 'Hounds come out of the fog 46–64 m off, on any dry ground.'],
    ['wraith', 'Wraiths from night two: they drift to the nearest flame and drink it.'],
    ['hearth', 'Every ground turns against you. Only the fire’s ring is safe.'],
  ].forEach(([kind, line], i) => {
    const ly = y + 19 + i * 15;
    if (kind === 'hearth') drawIcon(g, 'torch', kx + 4, ly - 4, 7);
    else { g.fillStyle = DOT[kind]; g.beginPath(); g.arc(kx + 4, ly - 3, 3, 0, Math.PI * 2); g.fill(); }
    text(g, line, kx + 13, ly, F(600, 9.5), CREAM);
  });
  g.restore();
}

function outlined(g, s, x, y, font, color, align = 'center') {
  g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.lineWidth = 2.6; g.strokeStyle = 'rgba(16,11,8,0.85)'; g.strokeText(s, x, y);
  g.fillStyle = color; g.fillText(s, x, y);
}
