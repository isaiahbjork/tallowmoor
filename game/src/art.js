// art.js — the hand-drawn moor, painted in code with one ink line and one light from the upper left:
// gold autumn birch over purple heather, the oxblood-cloaked keeper, lean ember-eyed moorhounds,
// smoky peat wraiths, the stone-ring hearth, lashed palisades, tallow lanterns and the peat rack,
// thorn hedges, reed snares (with the snared hare), rain barrels and the peat brazier; and the item
// icons, down to the hide, the hide cloak and the cup of bilberry tea.

import { WORLD } from './moor.js';

const INK = '#1c1411';
const TAU = Math.PI * 2;

export function drawGround(g, world, cam, view) {
  const sc = WORLD.groundScale;
  const x0 = cam.x - view.w / 2, y0 = cam.y - view.h / 2;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(world.ground, x0 / sc, y0 / sc, view.w / sc, view.h / sc, x0, y0, view.w, view.h);
}

export function shadow(g, x, y, rx, ry, a = 0.28) {
  g.fillStyle = `rgba(20,14,24,${a})`;
  g.beginPath(); g.ellipse(x + rx * 0.25, y + ry * 0.2, rx, ry, 0, 0, TAU); g.fill();
}

/** Grass and heather tufts, swaying in the wind: the texture that makes the baked ground feel alive. */
export function drawTufts(g, world, cam, view, t, wind) {
  const x0 = cam.x - view.w / 2 - 10, x1 = cam.x + view.w / 2 + 10;
  const y0 = cam.y - view.h / 2 - 10, y1 = cam.y + view.h / 2 + 10;
  g.lineCap = 'round';
  for (const f of world.tufts) {
    if (f.y < y0) continue;
    if (f.y > y1) break;
    if (f.x < x0 || f.x > x1) continue;
    const sway = Math.sin(t * 2 + f.x * 0.05) * (1.2 + wind * 0.08);
    if (f.band === 'heather') {
      g.fillStyle = f.v > 0.5 ? '#a06a96' : '#7b4f78';
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(f.x + (i - 1.5) * 2.4 + sway * 0.4, f.y - 2 - (i % 2) * 2, 1.7, 0, TAU); g.fill(); }
      g.fillStyle = '#c99ac0';
      g.beginPath(); g.arc(f.x + sway * 0.4, f.y - 4, 1.1, 0, TAU); g.fill();
    } else if (f.band === 'peat') {
      g.strokeStyle = '#6d6a3a'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x + sway, f.y - 6); g.stroke();
      if (f.v > 0.7) { g.fillStyle = '#efeadb'; g.beginPath(); g.arc(f.x + sway, f.y - 7, 1.6, 0, TAU); g.fill(); }
    } else {
      g.strokeStyle = f.v > 0.5 ? '#b8a663' : '#8d8a4c'; g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(f.x - 2, f.y); g.lineTo(f.x - 3 + sway, f.y - 6);
      g.moveTo(f.x, f.y); g.lineTo(f.x + sway, f.y - 8);
      g.moveTo(f.x + 2, f.y); g.lineTo(f.x + 3 + sway, f.y - 5);
      g.stroke();
    }
  }
}

// ---- resource nodes ------------------------------------------------------------------------------

export function drawNode(g, n, t, wind) {
  const shake = n.shake > 0 ? Math.sin(t * 60) * n.shake * 6 : 0;
  if (n.dead) { drawSpent(g, n); return; }
  if (n.kind === 'birch') drawBirch(g, n.x + shake, n.y, n.var, t, wind);
  else if (n.kind === 'stone') drawBoulder(g, n.x + shake * 0.3, n.y, n.var, n.left);
  else if (n.kind === 'peatbank') drawPeatBank(g, n.x, n.y, n.var, n.left);
  else if (n.kind === 'reeds') drawReeds(g, n.x, n.y, n.var, t, wind, n.left);
  else if (n.kind === 'bilberry') drawBilberry(g, n.x + shake * 0.4, n.y, n.var, n.left);
}

function drawSpent(g, n) {
  if (n.kind === 'birch') {
    shadow(g, n.x, n.y, 8, 3);
    g.fillStyle = '#e9e1cf'; g.strokeStyle = INK; g.lineWidth = 1;
    g.beginPath(); g.ellipse(n.x, n.y - 2, 5, 3, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#c4a678'; g.beginPath(); g.ellipse(n.x, n.y - 3, 3.4, 1.8, 0, 0, TAU); g.fill();
  } else if (n.kind === 'peatbank') {
    g.fillStyle = 'rgba(30,22,18,0.6)'; g.beginPath(); g.ellipse(n.x, n.y, 14, 6, 0, 0, TAU); g.fill();
  }
}

export function drawBirch(g, x, y, v, t, wind) {
  const sway = Math.sin(t * 1.6 + x * 0.01) * (1 + wind * 0.12);
  const h = 30 + v * 14;
  shadow(g, x + 10, y, 22 + v * 6, 9, 0.24);
  // trunk: white bark with black lenticels
  g.strokeStyle = INK; g.lineWidth = 1.2;
  g.fillStyle = '#eee6d4';
  g.beginPath();
  g.moveTo(x - 3.5, y); g.quadraticCurveTo(x - 2.5 + sway * 0.2, y - h * 0.5, x - 1.6 + sway * 0.5, y - h);
  g.lineTo(x + 1.6 + sway * 0.5, y - h); g.quadraticCurveTo(x + 2.5 + sway * 0.2, y - h * 0.5, x + 3.5, y);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#2a201b';
  for (let i = 0; i < 5; i++) { const yy = y - 5 - i * (h / 6); g.fillRect(x - 2.6 + sway * (i / 10), yy, 2.6 + (i % 2), 1.2); }
  // crown: overlapping leaf masses in autumn gold, lit from upper left
  const cx = x + sway, cy = y - h - 4;
  const blobs = [[-9, 2, 11], [8, 3, 10], [0, -6, 12], [-4, 8, 9], [6, -12, 8], [-10, -8, 8]];
  g.fillStyle = '#6b5a22';
  for (const [dx, dy, r] of blobs) { g.beginPath(); g.arc(cx + dx + 2, cy + dy + 3, r + 0.6, 0, TAU); g.fill(); }
  const greens = v > 0.6 ? ['#a88a2c', '#d0ad3c', '#efd26a'] : v > 0.3 ? ['#9a7f2a', '#c49a32', '#e8c25a'] : ['#7d8a32', '#a7b048', '#d4d478'];
  for (const [dx, dy, r] of blobs) {
    g.fillStyle = greens[0]; g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, TAU); g.fill();
  }
  for (const [dx, dy, r] of blobs) {
    g.fillStyle = greens[1]; g.beginPath(); g.arc(cx + dx - r * 0.2, cy + dy - r * 0.22, r * 0.72, 0, TAU); g.fill();
  }
  for (const [dx, dy, r] of blobs) {
    g.fillStyle = greens[2]; g.beginPath(); g.arc(cx + dx - r * 0.38, cy + dy - r * 0.42, r * 0.34, 0, TAU); g.fill();
  }
  g.strokeStyle = 'rgba(28,20,17,0.55)'; g.lineWidth = 1;
  g.beginPath(); g.arc(cx, cy - 6, 12, Math.PI * 0.9, Math.PI * 2.1); g.stroke();
}

function drawBoulder(g, x, y, v, left) {
  const s = 0.8 + Math.min(1, left / 6) * 0.45;
  shadow(g, x, y, 15 * s, 6 * s);
  g.strokeStyle = INK; g.lineWidth = 1.2;
  g.fillStyle = '#8f8b82';
  g.beginPath();
  g.moveTo(x - 14 * s, y); g.lineTo(x - 11 * s, y - 10 * s); g.lineTo(x - 2 * s, y - 15 * s);
  g.lineTo(x + 9 * s, y - 12 * s); g.lineTo(x + 14 * s, y - 3 * s); g.lineTo(x + 10 * s, y + 2 * s); g.lineTo(x - 9 * s, y + 3 * s);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#b8b3a6';
  g.beginPath(); g.moveTo(x - 10 * s, y - 9 * s); g.lineTo(x - 2 * s, y - 14 * s); g.lineTo(x + 6 * s, y - 11 * s); g.lineTo(x - 1 * s, y - 6 * s); g.closePath(); g.fill();
  g.fillStyle = v > 0.5 ? '#c9c06a' : '#9fb07a';
  g.beginPath(); g.arc(x + 5 * s, y - 5 * s, 2.2 * s, 0, TAU); g.arc(x - 6 * s, y - 2 * s, 1.5 * s, 0, TAU); g.fill();
}

function drawPeatBank(g, x, y, v, left) {
  const n = Math.max(1, Math.min(4, left));
  g.fillStyle = '#2b1f19'; g.strokeStyle = INK; g.lineWidth = 1.1;
  g.beginPath(); g.ellipse(x, y + 2, 17, 7, 0, 0, TAU); g.fill();
  g.fillStyle = '#3c5a5e'; g.globalAlpha = 0.6;
  g.beginPath(); g.ellipse(x - 4, y + 3, 9, 3, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
  for (let i = 0; i < n; i++) {
    const bx = x - 12 + i * 7, by = y - 4 - (i % 2) * 3;
    g.fillStyle = '#5a3f2c'; g.beginPath(); g.rect(bx, by - 6, 7, 9); g.fill(); g.stroke();
    g.fillStyle = '#7a573c'; g.fillRect(bx + 1, by - 6, 5, 2);
  }
  g.strokeStyle = '#8c8a46'; g.lineWidth = 1;
  g.beginPath(); for (let i = 0; i < 6; i++) { g.moveTo(x - 14 + i * 5, y - 10); g.lineTo(x - 15 + i * 5 + v * 2, y - 15); } g.stroke();
}

function drawReeds(g, x, y, v, t, wind, left) {
  const n = 3 + Math.min(4, left * 2);
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const ox = (i - n / 2) * 2.6, h = 16 + ((i * 7 + v * 10) % 9);
    const sway = Math.sin(t * 2.2 + i + x) * (1.5 + wind * 0.1);
    g.strokeStyle = i % 2 ? '#9d9447' : '#c4b464'; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + sway * 0.4, y - h * 0.6, x + ox + sway, y - h); g.stroke();
    if (i % 2 === 0) { g.strokeStyle = '#5a3a22'; g.lineWidth = 2.8; g.beginPath(); g.moveTo(x + ox + sway, y - h); g.lineTo(x + ox + sway * 1.05, y - h - 5); g.stroke(); }
  }
}

function drawBilberry(g, x, y, v, left) {
  shadow(g, x, y, 12, 5);
  g.strokeStyle = INK; g.lineWidth = 1;
  const leaf = ['#3f5a2c', '#56733a', '#7a9446'];
  for (let k = 0; k < 3; k++) {
    g.fillStyle = leaf[k];
    for (const [dx, dy, r] of [[-6, -4, 6], [5, -5, 6], [0, -9, 6], [-1, -2, 7]]) { g.beginPath(); g.arc(x + dx - k, y + dy - k, r - k * 1.6, 0, TAU); g.fill(); }
  }
  g.fillStyle = '#34356e';
  const berries = Math.min(7, left * 2);
  for (let i = 0; i < berries; i++) { g.beginPath(); g.arc(x - 7 + ((i * 5 + v * 9) % 14), y - 3 - ((i * 3) % 8), 1.9, 0, TAU); g.fill(); }
  g.fillStyle = '#9aa4e0';
  for (let i = 0; i < berries; i += 2) { g.beginPath(); g.arc(x - 7.5 + ((i * 5 + v * 9) % 14), y - 3.5 - ((i * 3) % 8), 0.6, 0, TAU); g.fill(); }
}

export function drawStandingStone(g, s) {
  shadow(g, s.x + 6, s.y, 12, 5, 0.3);
  g.save(); g.translate(s.x, s.y); g.rotate(s.lean);
  g.fillStyle = '#6f6c68'; g.strokeStyle = INK; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(-8, 0); g.lineTo(-7, -s.h * 0.8); g.quadraticCurveTo(-3, -s.h - 4, 4, -s.h); g.lineTo(8, -s.h * 0.3); g.lineTo(7, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#9b978f'; g.beginPath(); g.moveTo(-6, -2); g.lineTo(-5, -s.h * 0.8); g.quadraticCurveTo(-2, -s.h - 2, 1, -s.h + 1); g.lineTo(-1, -2); g.closePath(); g.fill();
  g.fillStyle = '#b5ad70'; g.beginPath(); g.arc(3, -s.h * 0.5, 2.4, 0, TAU); g.fill();
  g.restore();
}

// ---- the keeper --------------------------------------------------------------------------------

export function drawKeeper(g, p, held, t) {
  const bob = Math.sin(p.step) * 1.4;
  const flash = p.hurt > 0.35;
  shadow(g, p.x, p.y + 1, 10, 4, 0.35);
  if (p.roll > 0) {
    g.save(); g.translate(p.x, p.y - 8); g.rotate(t * 30);
    g.fillStyle = '#7d2e24'; g.strokeStyle = INK; g.lineWidth = 1.3;
    g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); g.stroke(); g.restore(); return;
  }
  const facingUp = Math.sin(p.aim) < -0.3;
  const hx = Math.cos(p.aim), hy = Math.sin(p.aim);
  const drawHeld = () => {
    const sw = p.swing > 0 ? Math.sin((1 - p.swing / 0.24) * Math.PI) * 1.4 - 0.7 : 0;
    const a = p.aim + sw;
    const ax = p.x + Math.cos(a) * 9, ay = p.y - 10 + Math.sin(a) * 6;
    g.save(); g.translate(ax, ay); g.rotate(a);
    drawHeldItem(g, held, t);
    g.restore();
    // the hand
    g.fillStyle = '#e0b48c'; g.strokeStyle = INK; g.lineWidth = 1;
    g.beginPath(); g.arc(ax, ay, 2.6, 0, TAU); g.fill(); g.stroke();
  };
  if (facingUp) drawHeld();
  // legs
  g.strokeStyle = '#3a2a22'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(p.x - 3, p.y - 6); g.lineTo(p.x - 3 + Math.sin(p.step) * 3, p.y);
  g.moveTo(p.x + 3, p.y - 6); g.lineTo(p.x + 3 - Math.sin(p.step) * 3, p.y);
  g.stroke();
  // cloak
  g.fillStyle = flash ? '#ffd2c0' : '#7d2e24'; g.strokeStyle = INK; g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(p.x - 7, p.y - 18 + bob); g.quadraticCurveTo(p.x - 11, p.y - 8, p.x - 8, p.y - 3);
  g.quadraticCurveTo(p.x, p.y, p.x + 8, p.y - 3); g.quadraticCurveTo(p.x + 11, p.y - 8, p.x + 7, p.y - 18 + bob);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = flash ? '#fff' : '#a2432f';
  g.beginPath(); g.moveTo(p.x - 6, p.y - 17 + bob); g.quadraticCurveTo(p.x - 8, p.y - 9, p.x - 5, p.y - 5); g.lineTo(p.x - 2, p.y - 16 + bob); g.closePath(); g.fill();
  // scarf
  g.fillStyle = '#e6d3a6';
  g.beginPath(); g.ellipse(p.x, p.y - 18 + bob, 7, 3, 0, 0, TAU); g.fill(); g.stroke();
  // hood and face
  g.fillStyle = flash ? '#ffd2c0' : '#6a261e';
  g.beginPath(); g.arc(p.x, p.y - 24 + bob, 7, 0, TAU); g.fill(); g.stroke();
  if (!facingUp) {
    g.fillStyle = '#e0b48c';
    g.beginPath(); g.ellipse(p.x + hx * 2, p.y - 23 + bob + Math.max(0, hy) * 1.5, 4.2, 3.6, 0, 0, TAU); g.fill();
    g.fillStyle = INK;
    g.fillRect(p.x + hx * 2 - 2.2, p.y - 24 + bob, 1.2, 1.4); g.fillRect(p.x + hx * 2 + 1.2, p.y - 24 + bob, 1.2, 1.4);
  }
  if (!facingUp) drawHeld();
}

function drawHeldItem(g, held, t) {
  const id = held?.id;
  g.strokeStyle = INK; g.lineWidth = 1;
  if (id === 'axe') {
    g.fillStyle = '#8a6a44'; g.fillRect(0, -1.2, 16, 2.4); g.strokeRect(0, -1.2, 16, 2.4);
    g.fillStyle = '#9a968c'; g.beginPath(); g.moveTo(12, -2); g.lineTo(18, -6); g.lineTo(19, 2); g.lineTo(13, 2); g.closePath(); g.fill(); g.stroke();
  } else if (id === 'spear') {
    g.fillStyle = '#a07a4c'; g.fillRect(-6, -1, 30, 2); g.strokeRect(-6, -1, 30, 2);
    g.fillStyle = '#c8c2b0'; g.beginPath(); g.moveTo(24, -3); g.lineTo(32, 0); g.lineTo(24, 3); g.closePath(); g.fill(); g.stroke();
  } else if (id === 'torch') {
    g.fillStyle = '#6a4a2c'; g.fillRect(0, -1.5, 13, 3); g.strokeRect(0, -1.5, 13, 3);
    drawFlame(g, 15, 0, 0.55, t, true);
  } else if (id === 'berries' || id === 'cooked' || id === 'meat' || id === 'bandage') {
    g.save(); g.translate(5, 0); g.rotate(-Math.PI / 2); drawIcon(g, id, 0, 0, 9); g.restore();
  }
}

// ---- creatures ----------------------------------------------------------------------------------

/** Moorhounds are drawn larger than the keeper's reach: the threat should own the frame it enters. */
const HOUND_SCALE = 1.3;

export function drawHound(g, c, t) {
  const moving = Math.hypot(c.vx, c.vy);
  const gait = Math.sin(c.t * (moving > 150 ? 22 : 13)) * Math.min(1, moving / 60);
  const fade = c.dead ? Math.max(0, 1 - (c.t - c.deadAt) / 0.6) : 1;
  g.save(); g.globalAlpha = fade;
  const S = HOUND_SCALE * (c.alpha ? 1.5 : 1);
  shadow(g, c.x, c.y + 1, 15 * S, 5 * S, 0.4);
  g.translate(c.x, c.y - 10 * S);
  const flip = Math.cos(c.face) < 0 ? -1 : 1;
  g.scale(flip * S, S);
  const lean = c.state === 'windup' ? -0.12 : c.state === 'lunge' ? 0.12 : 0;
  g.rotate(lean + Math.sin(c.face) * 0.25 * flip);
  const body = c.flash > 0 ? '#ffe6c0' : c.alpha ? '#2a282e' : '#3b3a3f';
  const dark = c.flash > 0 ? '#fff' : c.alpha ? '#121115' : '#212026';
  const open = c.state === 'windup' || c.state === 'lunge';
  g.strokeStyle = INK; g.lineWidth = 1.3; g.lineCap = 'round'; g.lineJoin = 'round';
  // legs: long, with a knuckled hock, darkening to peat-black at the paws
  const leg = (x0, y0, dx) => {
    g.strokeStyle = '#2c2b31'; g.lineWidth = 2.8;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + dx * 0.6, y0 + 5); g.lineTo(x0 + dx, 10); g.stroke();
    g.strokeStyle = '#17161a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x0 + dx * 0.85, 8); g.lineTo(x0 + dx + 1.2, 10.2); g.stroke();
  };
  leg(-8, 2, -1 + gait * 4); leg(-5, 2, -gait * 4); leg(7, 2, 1 - gait * 4); leg(10, 1, 1 + gait * 4);
  // tail, ragged at the tip
  g.strokeStyle = body; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(-12, -2); g.quadraticCurveTo(-19, -5 + gait * 2, -22, 1); g.stroke();
  g.fillStyle = dark; g.beginPath(); g.moveTo(-20, -1); g.lineTo(-25, 3); g.lineTo(-21, 2); g.lineTo(-23, 5); g.lineTo(-19.5, 2.5); g.closePath(); g.fill();
  // body: lean, ribbed
  g.fillStyle = body; g.strokeStyle = INK; g.lineWidth = 1.3;
  g.beginPath(); g.ellipse(0, -1, 13, 5.6, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = 'rgba(20,18,24,0.35)'; g.beginPath(); g.ellipse(0, 1.6, 11, 2.6, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(132,128,140,0.6)'; g.lineWidth = 0.9;
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 2.5, -5); g.lineTo(i * 2.5 + 1, 2); g.stroke(); }
  // firelight catching the ridge of the back
  g.strokeStyle = 'rgba(255,176,96,0.55)'; g.lineWidth = 1.1;
  g.beginPath(); g.ellipse(0, -1, 12.4, 5, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  // hackles, raised higher when it means to strike
  g.fillStyle = dark;
  const raise = open ? 1.6 : 1;
  g.beginPath(); g.moveTo(-7, -5); for (let i = 0; i < 7; i++) g.lineTo(-6 + i * 2.4, (-7.6 - (i % 2) * 2.6) * raise + (raise - 1) * 3); g.lineTo(9, -5); g.closePath(); g.fill();
  // a shaggy ruff where the neck meets the shoulders
  g.beginPath(); g.moveTo(8, -8);
  for (let i = 0; i < 5; i++) { const a = -2.2 + i * 0.55; g.lineTo(11 + Math.cos(a) * 7.5, -5 + Math.sin(a) * 6.5); g.lineTo(11 + Math.cos(a + 0.27) * 4.6, -5 + Math.sin(a + 0.27) * 4); }
  g.lineTo(12, 1); g.lineTo(8, 0); g.closePath(); g.fill();
  // head and snout; the jaw drops open on the wind-up and the lunge
  g.fillStyle = body; g.strokeStyle = INK; g.lineWidth = 1.3;
  g.beginPath(); g.ellipse(14, -5, 5.6, 4.6, 0, 0, TAU); g.fill(); g.stroke();
  if (open) {
    g.fillStyle = '#6e1a16'; g.beginPath(); g.moveTo(16.5, -2.5); g.lineTo(25.5, -3.6); g.lineTo(24, 3.8); g.lineTo(16, 0.8); g.closePath(); g.fill();
    g.fillStyle = body; g.beginPath(); g.moveTo(16, 0); g.lineTo(24, 2.6); g.lineTo(23.4, 4.6); g.lineTo(15.6, 2.6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#efe6d2';
    g.beginPath(); g.moveTo(18.5, -2.6); g.lineTo(19.3, 0.6); g.lineTo(20.2, -2.7); g.moveTo(22.6, -3); g.lineTo(23.3, 0); g.lineTo(24.1, -3.1); g.fill();
    g.beginPath(); g.moveTo(18, 1.6); g.lineTo(18.9, -0.6); g.lineTo(19.7, 2); g.moveTo(21.6, 2.4); g.lineTo(22.4, 0.2); g.lineTo(23.1, 2.8); g.fill();
    g.fillStyle = body; g.strokeStyle = INK;
    g.beginPath(); g.moveTo(17, -7.4); g.lineTo(25.8, -5.6); g.lineTo(25.4, -2.8); g.lineTo(16.6, -2.2); g.closePath(); g.fill(); g.stroke();
  } else {
    g.beginPath(); g.moveTo(17, -7); g.lineTo(25, -4.5); g.lineTo(24, -1.5); g.lineTo(17, -1); g.closePath(); g.fill(); g.stroke();
  }
  g.fillStyle = '#141316'; g.beginPath(); g.arc(25, open ? -4.6 : -3.6, 1.1, 0, TAU); g.fill();
  // the alpha's grey muzzle and the old scar across his eye
  if (c.alpha) {
    g.fillStyle = 'rgba(190,184,172,0.55)'; g.beginPath(); g.ellipse(21, -4.6, 3.4, 1.6, 0.15, 0, TAU); g.fill();
    g.strokeStyle = '#d8cbb2'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(13, -10); g.lineTo(18, -2.5); g.stroke();
  }
  g.fillStyle = dark;
  g.beginPath(); g.moveTo(10.5, -8); g.lineTo(11.2, -16); g.lineTo(14.6, -9); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(13, -8.6); g.lineTo(14.8, -15); g.lineTo(16.4, -8.4); g.closePath(); g.fill();
  // ember eyes
  g.fillStyle = '#ffb347'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 8;
  g.beginPath(); g.arc(16, -6.5, 1.5, 0, TAU); g.fill();
  g.shadowBlur = 0;
  g.restore();
}

export function drawHare(g, c, t) {
  if (c.dead) return;
  const hop = c.state === 'hop' || c.state === 'flee' ? Math.abs(Math.sin(c.t * 14)) * 4 : 0;
  shadow(g, c.x, c.y, 7, 3, 0.3);
  g.save(); g.translate(c.x, c.y - 5 - hop);
  g.scale(Math.cos(c.face) < 0 ? -1 : 1, 1);
  g.fillStyle = c.flash > 0 ? '#fff' : '#9a7a58'; g.strokeStyle = INK; g.lineWidth = 1.1;
  g.beginPath(); g.ellipse(0, 0, 7, 4.6, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(6, -3, 3.4, 3, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#7a5c40';
  g.beginPath(); g.ellipse(5, -9, 1.3, 4.5, -0.3, 0, TAU); g.ellipse(7, -9, 1.3, 4.5, 0.2, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#f2eadb'; g.beginPath(); g.arc(-7, -1, 2, 0, TAU); g.fill();
  g.fillStyle = INK; g.fillRect(7, -4, 1.2, 1.2);
  g.restore();
}

export function drawAdder(g, c, t) {
  const fade = c.dead ? Math.max(0, 1 - (c.t - c.deadAt) / 0.6) : 1;
  g.save(); g.globalAlpha = fade;
  shadow(g, c.x, c.y + 1, 13, 4, 0.3);
  g.translate(c.x, c.y);
  g.rotate(c.face);
  const reared = c.state === 'rear' || c.state === 'strike';
  // the body: an S of olive with a black zig-zag down its back
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const k = i / 16;
    const coil = reared ? 0.4 : 1;
    pts.push([-22 * k * coil - (reared ? 0 : 0), Math.sin(k * 9 + c.t * (reared ? 2 : 4)) * 6 * k + (reared ? 0 : Math.cos(k * 6) * 3)]);
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = 7.4;
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  g.strokeStyle = c.flash > 0 ? '#fff' : '#8a8048'; g.lineWidth = 5.4;
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  g.strokeStyle = '#231b14'; g.lineWidth = 1.6;
  g.beginPath(); pts.forEach(([x, y], i) => { const z = i % 2 ? 1.6 : -1.6; i ? g.lineTo(x, y + z) : g.moveTo(x, y + z); }); g.stroke();
  // head, raised when it rears
  const lift = reared ? -6 : 0;
  g.fillStyle = '#7a6f3c'; g.strokeStyle = INK; g.lineWidth = 1.1;
  g.beginPath(); g.moveTo(9, lift); g.lineTo(1, lift - 4); g.lineTo(-1, lift); g.lineTo(1, lift + 4); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e8a030'; g.beginPath(); g.arc(4, lift - 1.6, 0.9, 0, TAU); g.arc(4, lift + 1.6, 0.9, 0, TAU); g.fill();
  if (reared && Math.sin(t * 18) > 0) { g.strokeStyle = '#d0402a'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(9, lift); g.lineTo(13, lift - 1); g.moveTo(9, lift); g.lineTo(13, lift + 1); g.stroke(); }
  g.restore();
}

export function drawWraith(g, c, t) {
  const fade = c.dead ? Math.max(0, 1 - (c.t - c.deadAt) / 0.6) : 1;
  const sway = Math.sin(c.t * 1.7 + c.seed * 9) * 3;
  g.save(); g.globalAlpha = 0.9 * fade;
  // smoke column
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    const y = c.y - 4 - k * 42;
    const x = c.x + Math.sin(c.t * 2 + i) * 3 * k + sway * k;
    g.fillStyle = c.flash > 0 ? 'rgba(255,255,255,0.7)' : `rgba(${50 + k * 60},${46 + k * 60},${60 + k * 70},${0.55 - k * 0.2})`;
    g.beginPath(); g.ellipse(x, y, 13 - k * 4 + Math.sin(c.t * 3 + i) * 1.5, 8, 0, 0, TAU); g.fill();
  }
  // peat-ember heart
  g.fillStyle = '#ff9a4a'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 14;
  g.beginPath(); g.arc(c.x + sway * 0.5, c.y - 18, 3 + Math.sin(c.t * 6) * 0.8, 0, TAU); g.fill();
  g.shadowBlur = 0;
  // pale mask
  const mx = c.x + sway, my = c.y - 40;
  g.fillStyle = '#ddd8cc'; g.strokeStyle = INK; g.lineWidth = 1;
  g.beginPath(); g.ellipse(mx, my, 6.5, 8.5, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#141018';
  g.beginPath(); g.ellipse(mx - 2.4, my - 1, 1.5, 2.4, 0, 0, TAU); g.ellipse(mx + 2.4, my - 1, 1.5, 2.4, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(mx, my + 4.5, 1.2, 1.8, 0, 0, TAU); g.fill();
  // trailing arms of smoke
  g.strokeStyle = 'rgba(160,170,190,0.45)'; g.lineWidth = 2.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(mx - 8, my + 12); g.quadraticCurveTo(mx - 20, my + 20 + sway, mx - 18, my + 32); g.moveTo(mx + 8, my + 12); g.quadraticCurveTo(mx + 20, my + 18 - sway, mx + 19, my + 30); g.stroke();
  g.restore();
}

/** Drawn after the darkness: the wraith's cold mask and ember heart show through the night. */
export function drawWraithGlow(g, c, t) {
  if (c.dead) return;
  const sway = Math.sin(c.t * 1.7 + c.seed * 9) * 3;
  const mx = c.x + sway, my = c.y - 40;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const halo = g.createRadialGradient(mx, my + 14, 2, mx, my + 14, 46);
  halo.addColorStop(0, 'rgba(150,180,235,0.32)'); halo.addColorStop(1, 'rgba(150,180,235,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(mx, my + 14, 46, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.75;
  g.fillStyle = '#e8edf6'; g.beginPath(); g.ellipse(mx, my, 6.5, 8.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#141018';
  g.beginPath(); g.ellipse(mx - 2.4, my - 1, 1.5, 2.4, 0, 0, Math.PI * 2); g.ellipse(mx + 2.4, my - 1, 1.5, 2.4, 0, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
  g.fillStyle = '#ffb060'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 12;
  g.beginPath(); g.arc(c.x + sway * 0.5, c.y - 18, 2.6 + Math.sin(c.t * 6) * 0.7, 0, Math.PI * 2); g.fill();
  g.restore();
  void t;
}

/** Drawn after the darkness: ember eyes in the dark, two points that tell you where the hounds are. */
export function drawHoundEyes(g, c) {
  if (c.dead) return;
  const flip = Math.cos(c.face) < 0 ? -1 : 1;
  const S = HOUND_SCALE * (c.alpha ? 1.5 : 1);
  const ex = c.x + flip * 16 * S, ey = c.y - (10 + 6.5) * S;
  g.save();
  g.fillStyle = '#ffc46a'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 7;
  g.beginPath(); g.arc(ex, ey, 1.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

// ---- structures --------------------------------------------------------------------------------

export function drawFlame(g, x, y, s, t, tiny = false) {
  const f = (k) => Math.sin(t * k + x);
  const layers = [['#a3241a', 1], ['#ff6a1a', 0.78], ['#ffb43a', 0.55], ['#fff0b0', 0.3]];
  g.save();
  if (!tiny) { g.shadowColor = '#ff8a2a'; g.shadowBlur = 18 * s; }
  for (const [col, k] of layers) {
    const h = (26 + f(9) * 4) * s * k, w = 11 * s * k;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x - w * 1.1, y - h * 0.5, x + f(7) * 2 * s, y - h);
    g.quadraticCurveTo(x + w * 1.1, y - h * 0.5, x + w, y);
    g.closePath(); g.fill();
  }
  g.restore();
}

export function drawStructure(g, s, t, ghost = false) {
  g.save();
  if (ghost) g.globalAlpha = 0.78;
  const hit = s.hit > 0 ? Math.sin(t * 70) * 1.5 : 0;
  if (s.kind === 'hearth') drawHearth(g, s, t);
  else if (s.kind === 'palisade') drawPalisade(g, s, hit);
  else if (s.kind === 'stakes') drawStakes(g, s);
  else if (s.kind === 'lantern') drawLantern(g, s, t);
  else if (s.kind === 'rack') drawRack(g, s);
  else if (s.kind === 'thorns') drawThorns(g, s, hit);
  else if (s.kind === 'snare') drawSnare(g, s, t);
  else if (s.kind === 'barrel') drawBarrel(g, s, t);
  else if (s.kind === 'brazier') drawBrazier(g, s, t);
  g.restore();
}

/** A thorn hedge along its line: dark gorse-and-blackthorn clumps, pale thorns, red haws; it thins as it breaks. */
function drawThorns(g, s, hit) {
  const cx = Math.cos(s.angle), cy = Math.sin(s.angle);
  const dmg = 1 - s.hp / s.max;
  g.fillStyle = 'rgba(20,14,20,0.3)';
  g.beginPath(); g.ellipse(s.x + 3, s.y + 2, 23, 7, s.angle, 0, TAU); g.fill();
  const pts = [];
  for (let i = 0; i < 5; i++) { const k = (i / 4) * 2 - 1; pts.push({ x: s.x + cx * k * 17, y: s.y + cy * k * 17, i }); }
  pts.sort((a, b) => a.y - b.y);
  for (const p of pts) {
    if (dmg > 0.6 && p.i % 2) continue;
    const h = 13 + ((p.i * 7) % 3) * 2 - dmg * 4;
    const x = p.x + hit, y = p.y;
    // stems
    g.strokeStyle = '#4a3324'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - h * 0.8); g.moveTo(x, y); g.lineTo(x + 4, y - h * 0.7); g.moveTo(x, y); g.lineTo(x + 0.5, y - h); g.stroke();
    // the clump
    g.fillStyle = dmg > 0.5 ? '#4a4a2c' : '#3e5230'; g.strokeStyle = INK; g.lineWidth = 1.1;
    g.beginPath(); g.ellipse(x, y - h * 0.62, 8.5, h * 0.5, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = dmg > 0.5 ? '#5e5a36' : '#557040';
    g.beginPath(); g.ellipse(x - 2, y - h * 0.75, 4.5, h * 0.26, -0.3, 0, TAU); g.fill();
    // thorns sticking out
    g.strokeStyle = '#e4d6b0'; g.lineWidth = 1;
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + p.i;
      const bx = x + Math.cos(a) * 7.5, by = y - h * 0.62 + Math.sin(a) * h * 0.45;
      g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * 3.2, by + Math.sin(a) * 3.2);
    }
    g.stroke();
    // haws
    g.fillStyle = '#c03a2a';
    g.beginPath(); g.arc(x + 3, y - h * 0.5, 1.3, 0, TAU); g.arc(x - 4, y - h * 0.4, 1.1, 0, TAU); g.fill();
  }
}

/** A reed snare: a peg and a noose of twisted reed; when it has caught, the hare lies in it. */
function drawSnare(g, s, t) {
  shadow(g, s.x, s.y, 9, 3, 0.25);
  g.strokeStyle = INK; g.lineWidth = 1;
  // peg
  g.fillStyle = '#7a5638';
  g.beginPath(); g.moveTo(s.x - 7, s.y + 1); g.lineTo(s.x - 6, s.y - 9); g.lineTo(s.x - 4, s.y - 9); g.lineTo(s.x - 4.5, s.y + 1); g.closePath(); g.fill(); g.stroke();
  // reed line to the noose
  g.strokeStyle = '#c4b464'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(s.x - 5, s.y - 7); g.quadraticCurveTo(s.x, s.y - 9, s.x + 3, s.y - 4); g.stroke();
  if (s.caught) {
    // the snared hare, on its side, ears flat
    g.save(); g.translate(s.x + 5, s.y - 3);
    g.fillStyle = '#9a7a58'; g.strokeStyle = INK; g.lineWidth = 1.1;
    g.beginPath(); g.ellipse(0, 0, 7.5, 4, 0.1, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(-6.5, -1.5, 3.3, 2.8, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#7a5c40';
    g.beginPath(); g.ellipse(-11, -3, 4.5, 1.2, 0.3, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#f2eadb'; g.beginPath(); g.arc(7, -1, 2, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-8, -2.4); g.lineTo(-6.6, -2.4); g.stroke();
    g.restore();
    g.strokeStyle = '#c4b464'; g.lineWidth = 1.3;
    g.beginPath(); g.ellipse(s.x + 1, s.y - 4, 2.2, 3.6, 0, 0, TAU); g.stroke();
    // a nudge to come and take it
    const bob = Math.sin(t * 4) * 1.5;
    g.fillStyle = '#fff1c8'; g.strokeStyle = INK; g.lineWidth = 1;
    g.beginPath(); g.arc(s.x + 5, s.y - 17 + bob, 2.2, 0, TAU); g.fill(); g.stroke();
  } else {
    // the open noose, held up on a bent reed
    g.strokeStyle = '#d6c47a'; g.lineWidth = 1.3;
    g.beginPath(); g.ellipse(s.x + 6, s.y - 5, 4.5, 5.5, 0.2, 0, TAU); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 0.6;
    g.beginPath(); g.ellipse(s.x + 6, s.y - 5, 5.4, 6.4, 0.2, 0, TAU); g.stroke();
  }
}

/** A rain barrel: staves, two hoops, the water it holds showing at the top, and notches for each cup. */
function drawBarrel(g, s, t) {
  shadow(g, s.x, s.y, 12, 4);
  const w = 11, h = 24, top = s.y - h;
  g.strokeStyle = INK; g.lineWidth = 1.2;
  g.fillStyle = '#7a5638';
  g.beginPath();
  g.moveTo(s.x - w, top); g.quadraticCurveTo(s.x - w - 2.5, s.y - h / 2, s.x - w, s.y);
  g.lineTo(s.x + w, s.y); g.quadraticCurveTo(s.x + w + 2.5, s.y - h / 2, s.x + w, top);
  g.closePath(); g.fill(); g.stroke();
  // staves
  g.strokeStyle = 'rgba(28,20,17,0.55)'; g.lineWidth = 0.9;
  for (const dx of [-5.5, 0, 5.5]) { g.beginPath(); g.moveTo(s.x + dx, top + 1); g.lineTo(s.x + dx, s.y - 1); g.stroke(); }
  g.fillStyle = '#9a7450'; g.fillRect(s.x - w + 2, top + 2, 2.4, h - 4);
  // hoops
  g.fillStyle = '#3a3430'; g.strokeStyle = INK; g.lineWidth = 0.8;
  for (const y of [top + 5, s.y - 6]) { g.fillRect(s.x - w - 1.5, y - 1.4, w * 2 + 3, 2.8); g.strokeRect(s.x - w - 1.5, y - 1.4, w * 2 + 3, 2.8); }
  // rim and water
  g.fillStyle = '#5e4028'; g.strokeStyle = INK; g.lineWidth = 1.1;
  g.beginPath(); g.ellipse(s.x, top, w, 3.6, 0, 0, TAU); g.fill(); g.stroke();
  const k = s.water / BARREL_MAX_ART;
  if (s.water > 0) {
    g.fillStyle = k >= 1 ? '#9ad8ee' : '#6fb4d0';
    g.beginPath(); g.ellipse(s.x, top + 0.4, w - 1.8, 2.6, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 0.8;
    const r = ((t * 0.8) % 1) * 5;
    g.beginPath(); g.ellipse(s.x - 2, top + 0.4, r, r * 0.35, 0, 0, TAU); g.stroke();
  } else {
    g.fillStyle = '#2a201b'; g.beginPath(); g.ellipse(s.x, top + 0.4, w - 1.8, 2.6, 0, 0, TAU); g.fill();
  }
  // a notch per cup held
  for (let i = 0; i < BARREL_MAX_ART; i++) {
    g.fillStyle = i < s.water ? '#8fd0e8' : 'rgba(28,20,17,0.6)';
    g.fillRect(s.x - 7 + i * 4, s.y - 13, 2.6, 4);
  }
}
const BARREL_MAX_ART = 4;

/** A peat brazier: an iron bowl on three legs, glowing peat blocks, a small flame while it has fuel. */
function drawBrazier(g, s, t) {
  shadow(g, s.x, s.y, 11, 4);
  g.strokeStyle = INK; g.lineWidth = 1.1;
  g.strokeStyle = '#2d2a28'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(s.x - 8, s.y); g.lineTo(s.x - 5, s.y - 12); g.moveTo(s.x + 8, s.y); g.lineTo(s.x + 5, s.y - 12); g.moveTo(s.x, s.y + 2); g.lineTo(s.x, s.y - 11); g.stroke();
  g.fillStyle = '#3e3834'; g.strokeStyle = INK; g.lineWidth = 1.1;
  g.beginPath(); g.moveTo(s.x - 11, s.y - 16); g.quadraticCurveTo(s.x, s.y - 4, s.x + 11, s.y - 16); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#5a524c'; g.beginPath(); g.ellipse(s.x, s.y - 16, 11, 3, 0, 0, TAU); g.fill(); g.stroke();
  const lit = s.fuel > 0;
  for (const dx of [-5, 0, 5]) {
    g.fillStyle = lit ? (dx ? '#c4602a' : '#ff8a3a') : '#4a3a30'; g.strokeStyle = INK; g.lineWidth = 0.8;
    g.fillRect(s.x + dx - 2.4, s.y - 19, 4.8, 3.6); g.strokeRect(s.x + dx - 2.4, s.y - 19, 4.8, 3.6);
  }
  if (lit) {
    drawFlame(g, s.x, s.y - 17, Math.min(0.75, 0.42 + s.fuel / 400), t);
  } else {
    g.strokeStyle = 'rgba(180,180,190,0.35)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(s.x, s.y - 19); g.quadraticCurveTo(s.x + 4 + Math.sin(t) * 2, s.y - 28, s.x - 1, s.y - 36); g.stroke();
  }
}

function drawHearth(g, s, t) {
  g.fillStyle = 'rgba(20,12,10,0.55)'; g.beginPath(); g.ellipse(s.x, s.y, 20, 9, 0, 0, TAU); g.fill();
  // ash bed
  g.fillStyle = '#3a302c'; g.beginPath(); g.ellipse(s.x, s.y - 1, 13, 6, 0, 0, TAU); g.fill();
  // logs
  g.strokeStyle = INK; g.lineWidth = 1;
  for (const [a, c] of [[0.5, '#6a4a30'], [-0.6, '#7a5638'], [2.0, '#5e4028']]) {
    g.save(); g.translate(s.x, s.y - 2); g.rotate(a);
    g.fillStyle = c; g.fillRect(-11, -2, 22, 4); g.strokeRect(-11, -2, 22, 4);
    g.fillStyle = s.fuel > 0 ? '#ff7a2a' : '#4a3a30'; g.fillRect(-3, -1, 6, 2);
    g.restore();
  }
  // stone ring
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const x = s.x + Math.cos(a) * 15, y = s.y + Math.sin(a) * 7;
    g.fillStyle = i % 2 ? '#8d887e' : '#a29d92'; g.strokeStyle = INK;
    g.beginPath(); g.ellipse(x, y - 2, 4.6, 3.6, a, 0, TAU); g.fill(); g.stroke();
  }
  if (s.fuel > 0) {
    const k = Math.min(1.35, 0.55 + s.fuel / 120);
    drawFlame(g, s.x, s.y - 3, k, t);
    // embers rising
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.6 + i / 6) % 1;
      g.fillStyle = `rgba(255,${180 - ph * 100},80,${1 - ph})`;
      g.beginPath(); g.arc(s.x + Math.sin(t * 2 + i * 2) * 6 * ph, s.y - 10 - ph * 40, 1.1, 0, TAU); g.fill();
    }
  } else {
    g.strokeStyle = 'rgba(180,180,190,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(s.x, s.y - 4); g.quadraticCurveTo(s.x + 6 + Math.sin(t) * 3, s.y - 18, s.x - 2, s.y - 30); g.stroke();
  }
}

function drawPalisade(g, s, hit) {
  const cx = Math.cos(s.angle), cy = Math.sin(s.angle);
  const dmg = 1 - s.hp / s.max;
  g.fillStyle = 'rgba(20,14,20,0.3)';
  g.beginPath(); g.ellipse(s.x + 4, s.y + 2, 22, 6, s.angle, 0, TAU); g.fill();
  const stakes = 5;
  const pts = [];
  for (let i = 0; i < stakes; i++) { const k = (i / (stakes - 1)) * 2 - 1; pts.push({ x: s.x + cx * k * 18, y: s.y + cy * k * 18, i }); }
  pts.sort((a, b) => a.y - b.y);
  for (const p of pts) {
    const h = 24 - (p.i % 2) * 4 - (dmg > 0.5 && p.i === 2 ? 8 : 0);
    const lean = (p.i - 2) * 0.03 + dmg * (p.i % 2 ? 0.12 : -0.08) + hit * 0.02;
    g.save(); g.translate(p.x + hit, p.y); g.rotate(lean);
    g.fillStyle = dmg > 0.5 ? '#5e4430' : '#8a6440'; g.strokeStyle = INK; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(-3.2, 0); g.lineTo(-3.2, -h); g.lineTo(0, -h - 6); g.lineTo(3.2, -h); g.lineTo(3.2, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#b08458'; g.fillRect(-2.2, -h + 1, 1.6, h - 2);
    g.fillStyle = '#d9c7a0'; g.beginPath(); g.moveTo(-1.8, -h); g.lineTo(0, -h - 5); g.lineTo(1.8, -h); g.closePath(); g.fill();
    g.restore();
  }
  // rope lashing
  g.strokeStyle = '#c8b07a'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(s.x - cx * 18, s.y - cy * 18 - 12); g.lineTo(s.x + cx * 18, s.y + cy * 18 - 12); g.stroke();
  g.beginPath(); g.moveTo(s.x - cx * 18, s.y - cy * 18 - 6); g.lineTo(s.x + cx * 18, s.y + cy * 18 - 6); g.stroke();
}

function drawStakes(g, s) {
  g.fillStyle = 'rgba(20,14,20,0.3)'; g.beginPath(); g.ellipse(s.x, s.y + 1, 12, 5, 0, 0, TAU); g.fill();
  g.strokeStyle = INK; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.save(); g.translate(s.x + Math.cos(a) * 6, s.y + Math.sin(a) * 3); g.rotate(Math.cos(a) * 0.5);
    g.fillStyle = '#8a6440'; g.beginPath(); g.moveTo(-1.8, 0); g.lineTo(0, -13); g.lineTo(1.8, 0); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}

function drawLantern(g, s, t) {
  shadow(g, s.x, s.y, 7, 3);
  g.strokeStyle = INK; g.lineWidth = 1.1;
  g.fillStyle = '#6a4a30'; g.fillRect(s.x - 2, s.y - 34, 4, 34); g.strokeRect(s.x - 2, s.y - 34, 4, 34);
  g.fillRect(s.x - 2, s.y - 34, 12, 3); g.strokeRect(s.x - 2, s.y - 34, 12, 3);
  const lit = s.fuel > 0;
  g.fillStyle = '#2d2a28'; g.fillRect(s.x + 5, s.y - 30, 8, 10); g.strokeRect(s.x + 5, s.y - 30, 8, 10);
  g.fillStyle = lit ? '#ffd27a' : '#4a4038';
  if (lit) { g.shadowColor = '#ffb040'; g.shadowBlur = 12; }
  g.fillRect(s.x + 6.5, s.y - 28.5, 5, 7);
  g.shadowBlur = 0;
  if (lit) { g.fillStyle = '#fff4c8'; g.fillRect(s.x + 8.3, s.y - 27 + Math.sin(t * 9) * 0.6, 1.4, 3); }
}

function drawRack(g, s) {
  shadow(g, s.x, s.y, 18, 5);
  g.strokeStyle = INK; g.lineWidth = 1.2;
  g.fillStyle = '#7a5638';
  for (const dx of [-15, 15]) {
    g.beginPath(); g.moveTo(s.x + dx - 4, s.y); g.lineTo(s.x + dx, s.y - 26); g.lineTo(s.x + dx + 4, s.y); g.stroke();
  }
  g.lineWidth = 2.6; g.strokeStyle = '#6a4a30'; g.beginPath(); g.moveTo(s.x - 17, s.y - 24); g.lineTo(s.x + 17, s.y - 24); g.stroke();
  g.lineWidth = 1;
  const total = s.wet + s.dry;
  for (let i = 0; i < total; i++) {
    const dry = i < s.dry;
    const x = s.x - 13 + i * 5.2;
    g.fillStyle = dry ? '#9a7450' : '#3e2c20'; g.strokeStyle = INK;
    g.fillRect(x, s.y - 22, 4.2, 10); g.strokeRect(x, s.y - 22, 4.2, 10);
    if (!dry) { g.fillStyle = '#5a7a80'; g.fillRect(x + 1.5, s.y - 12, 1, 2.5); }
  }
}

export function drawDrop(g, d, t) {
  const bob = Math.sin(t * 4 + d.x) * 1.5;
  shadow(g, d.x, d.y, 5, 2, 0.3);
  g.save(); g.translate(d.x, d.y - 6 + bob);
  drawIcon(g, d.id, 0, 0, 10);
  g.restore();
}

// ---- item icons (HUD and hand) ------------------------------------------------------------------

export function drawIcon(g, id, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 10, s / 10);
  g.strokeStyle = INK; g.lineWidth = 1.2; g.lineJoin = 'round';
  switch (id) {
    case 'wood':
      for (const [dy, c] of [[3, '#e9e1cf'], [-3, '#ddd3bc']]) {
        g.fillStyle = c; g.beginPath(); g.roundRect(-8, dy - 2.6, 16, 5.2, 2.4); g.fill(); g.stroke();
        g.fillStyle = '#2a201b'; g.fillRect(-4, dy - 2, 2, 1.2); g.fillRect(2, dy, 2.4, 1.2);
        g.fillStyle = '#c4a678'; g.beginPath(); g.ellipse(8, dy, 1.6, 2.6, 0, 0, TAU); g.fill(); g.stroke();
      }
      break;
    case 'stone':
      g.fillStyle = '#9b968c'; g.beginPath(); g.moveTo(-7, 4); g.lineTo(-6, -3); g.lineTo(0, -7); g.lineTo(7, -3); g.lineTo(7, 4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#c4bfb2'; g.beginPath(); g.moveTo(-5, -2); g.lineTo(0, -6); g.lineTo(3, -3); g.lineTo(-2, 0); g.closePath(); g.fill();
      break;
    case 'peat': case 'drypeat':
      for (const [dx, dy] of [[-4, 2], [3, 1], [-1, -4]]) {
        g.fillStyle = id === 'peat' ? '#3e2c20' : '#9a7450'; g.beginPath(); g.rect(dx - 3.5, dy - 3, 7, 6); g.fill(); g.stroke();
        g.fillStyle = id === 'peat' ? '#5a7a80' : '#c49a6a'; g.fillRect(dx - 2.5, dy - 2, 5, 1.2);
      }
      break;
    case 'reed':
      g.lineCap = 'round';
      for (const dx of [-3, 0, 3]) { g.strokeStyle = '#c4b464'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(dx, 8); g.lineTo(dx + 1, -8); g.stroke(); }
      g.strokeStyle = '#5a3a22'; g.lineWidth = 3; g.beginPath(); g.moveTo(1, -8); g.lineTo(1.2, -3); g.stroke();
      break;
    case 'berries':
      for (const [dx, dy] of [[-3, 2], [3, 2], [0, -3], [-4, -3], [4, -2]]) { g.fillStyle = '#3a3c7a'; g.beginPath(); g.arc(dx, dy, 3, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#a7b0ea'; g.fillRect(dx - 1.4, dy - 1.6, 1, 1); }
      break;
    case 'meat':
      g.fillStyle = '#b04a44'; g.beginPath(); g.ellipse(-1, 0, 7, 5, -0.3, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#e9e1cf'; g.beginPath(); g.roundRect(4, -1.5, 6, 3, 1.5); g.fill(); g.stroke();
      g.fillStyle = '#e88a80'; g.beginPath(); g.ellipse(-2, -1, 3, 2, -0.3, 0, TAU); g.fill();
      break;
    case 'cooked':
      g.fillStyle = '#8a4a26'; g.beginPath(); g.ellipse(-1, 0, 7, 5, -0.3, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#e9e1cf'; g.beginPath(); g.roundRect(4, -1.5, 6, 3, 1.5); g.fill(); g.stroke();
      g.fillStyle = '#c47a3a'; g.beginPath(); g.ellipse(-2, -1.5, 3.4, 1.8, -0.3, 0, TAU); g.fill();
      break;
    case 'fat':
      g.fillStyle = '#efe2c0'; g.beginPath(); g.ellipse(0, 1, 7, 5, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#fff8e4'; g.beginPath(); g.ellipse(-2, -1, 3, 2, 0, 0, TAU); g.fill();
      break;
    case 'tallow':
      g.fillStyle = '#f3e6bc'; g.beginPath(); g.roundRect(-4, -5, 8, 12, 1.5); g.fill(); g.stroke();
      g.strokeStyle = INK; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, -8); g.stroke();
      g.fillStyle = '#ffb43a'; g.beginPath(); g.ellipse(0, -10, 1.8, 2.8, 0, 0, TAU); g.fill();
      break;
    case 'axe':
      g.fillStyle = '#8a6a44'; g.save(); g.rotate(-0.7); g.fillRect(-1.3, -8, 2.6, 17); g.strokeRect(-1.3, -8, 2.6, 17);
      g.fillStyle = '#9a968c'; g.beginPath(); g.moveTo(1, -8); g.lineTo(7, -10); g.lineTo(7, -2); g.lineTo(1, -3); g.closePath(); g.fill(); g.stroke(); g.restore();
      break;
    case 'spear':
      g.save(); g.rotate(-0.78); g.fillStyle = '#a07a4c'; g.fillRect(-1, -6, 2, 16); g.strokeRect(-1, -6, 2, 16);
      g.fillStyle = '#c8c2b0'; g.beginPath(); g.moveTo(-3, -6); g.lineTo(0, -12); g.lineTo(3, -6); g.closePath(); g.fill(); g.stroke(); g.restore();
      break;
    case 'torch':
      g.save(); g.rotate(-0.5); g.fillStyle = '#6a4a2c'; g.fillRect(-1.6, -3, 3.2, 12); g.strokeRect(-1.6, -3, 3.2, 12); g.restore();
      drawFlame(g, -2, -3, 0.33, performance.now() / 1000, true);
      break;
    case 'bandage':
      g.fillStyle = '#efe6d0'; g.beginPath(); g.roundRect(-7, -4, 14, 8, 3); g.fill(); g.stroke();
      g.fillStyle = '#b8403a'; g.fillRect(-1.2, -3, 2.4, 6); g.fillRect(-3, -1.2, 6, 2.4);
      break;
    case 'bogwater': case 'water': {
      // a horn cup: bog water brown and cloudy, boiled water clear with a curl of steam
      g.fillStyle = '#d9c9a0'; g.beginPath(); g.moveTo(-6, -5); g.lineTo(6, -5); g.lineTo(4, 7); g.quadraticCurveTo(0, 9, -4, 7); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = id === 'water' ? '#8fd0e8' : '#7a6a44'; g.beginPath(); g.ellipse(0, -4.6, 5.4, 1.8, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(120,90,50,0.5)'; g.fillRect(-5, 1, 10, 1.4);
      if (id === 'water') { g.strokeStyle = 'rgba(243,232,210,0.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-1, -7); g.quadraticCurveTo(-3, -9.5, 0, -11); g.quadraticCurveTo(2.5, -12.5, 0.5, -14); g.stroke(); }
      else { g.fillStyle = '#5a7a3a'; g.beginPath(); g.arc(-2, -4.8, 1.1, 0, TAU); g.arc(2.4, -4.4, 0.8, 0, TAU); g.fill(); }
      break;
    }
    case 'hide':
      // a pegged-out pelt
      g.fillStyle = '#b08a5e';
      g.beginPath(); g.moveTo(-5, -8); g.quadraticCurveTo(0, -6, 5, -8); g.lineTo(8, -3); g.quadraticCurveTo(6, 0, 8, 4); g.lineTo(5, 8);
      g.quadraticCurveTo(0, 6, -5, 8); g.lineTo(-8, 4); g.quadraticCurveTo(-6, 0, -8, -3); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#d8b88a'; g.beginPath(); g.ellipse(0, 0, 3.4, 4.8, 0, 0, TAU); g.fill();
      g.fillStyle = '#7a5c40'; g.fillRect(-3, -4, 1.4, 1.4); g.fillRect(2, 2, 1.4, 1.4); g.fillRect(3, -3, 1.2, 1.2);
      break;
    case 'cloak':
      // a hooded hide cloak with a fur collar and a bone clasp
      g.fillStyle = '#7a5a3c';
      g.beginPath(); g.moveTo(-3, -6); g.quadraticCurveTo(-8, 2, -8, 9); g.lineTo(8, 9); g.quadraticCurveTo(8, 2, 3, -6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#5e4430'; g.beginPath(); g.arc(0, -6, 4.6, Math.PI, 0); g.lineTo(3, -4); g.lineTo(-3, -4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#d8c49a'; g.beginPath(); g.ellipse(0, -3.4, 5.2, 1.8, 0, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(28,20,17,0.5)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-3, 0); g.lineTo(-4.5, 8); g.moveTo(3, 0); g.lineTo(4.5, 8); g.stroke();
      g.fillStyle = '#efe6d0'; g.strokeStyle = INK; g.lineWidth = 0.8; g.beginPath(); g.arc(0, -1.6, 1.3, 0, TAU); g.fill(); g.stroke();
      break;
    case 'tea': {
      // the horn cup, purple-red with bilberry, steaming
      g.fillStyle = '#d9c9a0'; g.beginPath(); g.moveTo(-6, -5); g.lineTo(6, -5); g.lineTo(4, 7); g.quadraticCurveTo(0, 9, -4, 7); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#7a2e4a'; g.beginPath(); g.ellipse(0, -4.6, 5.4, 1.8, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(120,90,50,0.5)'; g.fillRect(-5, 1, 10, 1.4);
      g.strokeStyle = 'rgba(255,190,140,0.9)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-1, -7); g.quadraticCurveTo(-3, -9.5, 0, -11); g.quadraticCurveTo(2.5, -12.5, 0.5, -14); g.stroke();
      g.strokeStyle = INK; g.lineWidth = 1;
      g.fillStyle = '#3a3c7a'; g.beginPath(); g.arc(6, 4, 2.4, 0, TAU); g.fill(); g.stroke();
      break;
    }
    case 'palisade': case 'stakes': case 'lantern': case 'rack': case 'hearth':
    case 'thorns': case 'snare': case 'barrel': case 'brazier':
      drawStructureIcon(g, id);
      break;
    case 'stew':
      // hare stew: a dark clay bowl of brown stew, a lump of meat, a wisp of steam
      g.fillStyle = '#3a2820'; g.fillRect(-3, 6, 6, 2.2); g.strokeRect(-3, 6, 6, 2.2);
      g.fillStyle = '#4a3428'; g.beginPath(); g.moveTo(-8, -1); g.quadraticCurveTo(-7.5, 7, 0, 7); g.quadraticCurveTo(7.5, 7, 8, -1); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, -1, 8, 2.4, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#7a4a2a'; g.beginPath(); g.ellipse(0, -0.8, 6.6, 1.7, 0, 0, TAU); g.fill();
      g.fillStyle = '#8a4a26'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(-1.6, -1.2, 2.3, 1.3, -0.2, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#c47a3a'; g.fillRect(-2.6, -1.9, 1.2, 0.6);
      g.fillStyle = '#c4a678'; g.fillRect(2, -1.4, 1.6, 1);
      g.fillStyle = '#7a5a44'; g.fillRect(-5.6, 1.4, 2.4, 1.2);
      g.strokeStyle = 'rgba(243,232,210,0.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0.5, -3); g.quadraticCurveTo(-1.5, -5.5, 1, -7); g.quadraticCurveTo(3.5, -8.5, 1.5, -10.5); g.stroke();
      break;
    case 'cake':
      // bilberry cake: a flat round golden-brown cake studded with berries
      g.fillStyle = '#8a5a2e'; g.beginPath(); g.moveTo(-8, -1); g.lineTo(-8, 2); g.ellipse(0, 2, 8, 4, 0, Math.PI, 0, true); g.lineTo(8, -1); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#c8904a'; g.beginPath(); g.ellipse(0, -1, 8, 4, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#e8b878'; g.beginPath(); g.ellipse(-3, -2.6, 2.6, 0.9, -0.2, 0, TAU); g.fill();
      g.fillStyle = '#3a3c7a';
      for (const [dx, dy] of [[-4.4, 0], [-0.5, -2.4], [3.2, -1.8], [1, 1], [4.8, 0.8]]) { g.beginPath(); g.arc(dx, dy, 1.2, 0, TAU); g.fill(); }
      g.fillStyle = '#a7b0ea'; g.fillRect(-0.9, -2.9, 0.6, 0.6); g.fillRect(2.8, -2.3, 0.6, 0.6);
      break;
    case 'salve':
      // bog salve: a tiny clay pot, mounded pale green-yellow on top
      g.fillStyle = '#9a5a3a'; g.beginPath(); g.moveTo(-4.5, -2); g.quadraticCurveTo(-7, 2.5, -4, 6.5); g.lineTo(4, 6.5); g.quadraticCurveTo(7, 2.5, 4.5, -2); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#c8d07a'; g.beginPath(); g.moveTo(-4.4, -3); g.quadraticCurveTo(0, -8.4, 4.4, -3); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#7a4430'; g.beginPath(); g.roundRect(-5.4, -3.6, 10.8, 2.6, 1.2); g.fill(); g.stroke();
      g.fillStyle = '#eef0b4'; g.fillRect(-2.2, -5.2, 1.6, 0.8);
      g.fillStyle = '#c47a54'; g.fillRect(-3.4, 0, 1.1, 3.4);
      break;
    case 'hotstone': {
      // hearth stone: grey, glowing orange-red along its cracks
      g.fillStyle = 'rgba(255,120,40,0.22)'; g.beginPath(); g.ellipse(0, 0, 10, 8.5, 0, 0, TAU); g.fill();
      g.fillStyle = '#8a857c'; g.beginPath(); g.moveTo(-8, 3); g.quadraticCurveTo(-8, -4, -2, -6); g.quadraticCurveTo(6, -7, 8, -1); g.quadraticCurveTo(8, 6, 1, 6); g.quadraticCurveTo(-6, 7, -8, 3); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#b4afa2'; g.beginPath(); g.ellipse(-3, -3.4, 3, 1.3, -0.3, 0, TAU); g.fill();
      const crack = () => { g.beginPath(); g.moveTo(-5, 4); g.lineTo(-1, 0.5); g.lineTo(-2, -2.6); g.moveTo(-1, 0.5); g.lineTo(3, 1.2); g.lineTo(6, -2); g.moveTo(3, 1.2); g.lineTo(4, 4.4); g.stroke(); };
      g.lineCap = 'round';
      g.strokeStyle = '#d8452a'; g.lineWidth = 1.8; crack();
      g.strokeStyle = '#ffc060'; g.lineWidth = 0.6; crack();
      break;
    }
    case 'broth': case 'crush':
      // the horn cup: hide broth tan and steaming, bilberry crush purple-blue with a floating berry
      g.fillStyle = '#d9c9a0'; g.beginPath(); g.moveTo(-6, -5); g.lineTo(6, -5); g.lineTo(4, 7); g.quadraticCurveTo(0, 9, -4, 7); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = id === 'broth' ? '#b08a5a' : '#4a3a86'; g.beginPath(); g.ellipse(0, -4.6, 5.4, 1.8, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(120,90,50,0.5)'; g.fillRect(-5, 1, 10, 1.4);
      g.fillStyle = id === 'broth' ? '#d8b88a' : '#8a80d0'; g.fillRect(-3.6, -5.2, 2, 0.8);
      if (id === 'broth') {
        g.fillStyle = '#efe2c0'; g.fillRect(1, -4.8, 1, 0.8); g.fillRect(2.8, -4.2, 0.8, 0.6);
        g.strokeStyle = 'rgba(243,232,210,0.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-1, -7); g.quadraticCurveTo(-3, -9.5, 0, -11); g.quadraticCurveTo(2.5, -12.5, 0.5, -14); g.stroke();
      } else {
        g.fillStyle = '#3a3c7a'; g.lineWidth = 0.8; g.beginPath(); g.arc(2.2, -4.8, 1.4, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#a7b0ea'; g.fillRect(1.6, -5.5, 0.6, 0.6);
        g.fillStyle = '#4a3a86'; g.fillRect(4.6, -4, 1, 2.4);
      }
      break;
    case 'brick':
      // peat brick: a neat dark block bound with a pale reed band
      g.fillStyle = '#3e2c20'; g.beginPath(); g.rect(-8, -2, 13, 8); g.fill(); g.stroke();
      g.fillStyle = '#5a4030'; g.beginPath(); g.moveTo(-8, -2); g.lineTo(-5, -6); g.lineTo(8, -6); g.lineTo(5, -2); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#2e2018'; g.beginPath(); g.moveTo(5, -2); g.lineTo(8, -6); g.lineTo(8, 2); g.lineTo(5, 6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#7a5a40'; g.fillRect(-5.6, -4.4, 2.4, 1);
      g.fillStyle = '#5a7a80'; g.fillRect(-6.4, 1.4, 2.2, 1); g.fillRect(1.6, 3.4, 1.8, 1);
      g.fillStyle = '#d8c88a'; g.lineWidth = 0.8;
      g.beginPath(); g.rect(-2.6, -2, 2.4, 8); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-2.6, -2); g.lineTo(0.4, -6); g.lineTo(2.8, -6); g.lineTo(-0.2, -2); g.closePath(); g.fill(); g.stroke();
      break;
    case 'bundle':
      // tallow bundle: three birch sticks tied with reed, a smear of tallow on top
      g.save(); g.rotate(-0.3);
      for (const [dy, c] of [[3.6, '#ddd3bc'], [0.6, '#e9e1cf'], [-2.4, '#e4dbc6']]) {
        g.fillStyle = c; g.beginPath(); g.roundRect(-8, dy - 1.7, 15, 3.4, 1.6); g.fill(); g.stroke();
        g.fillStyle = '#2a201b'; g.fillRect(-5.6 + dy * 0.4, dy - 1, 1.8, 0.9); g.fillRect(2.4 - dy * 0.3, dy, 2, 0.9);
        g.fillStyle = '#c4a678'; g.beginPath(); g.ellipse(7, dy, 1.1, 1.7, 0, 0, TAU); g.fill(); g.stroke();
      }
      g.fillStyle = '#c4b464'; g.fillRect(-2.2, -4.6, 2.4, 10.4); g.strokeRect(-2.2, -4.6, 2.4, 10.4);
      g.fillStyle = '#f3e6bc'; g.beginPath(); g.moveTo(0.8, -3.8); g.quadraticCurveTo(1.6, -6.6, 4.4, -5.8); g.quadraticCurveTo(6.8, -5.6, 6.2, -3.8); g.quadraticCurveTo(4.6, -2.6, 3.4, -3.4); g.quadraticCurveTo(2.2, -2.4, 0.8, -3.8); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff8e4'; g.fillRect(2.2, -5.2, 1.6, 0.8);
      g.restore();
      break;
    case 'hspear':
      // hardened ash spear: the spear, its point fire-blackened, a cream binding at the throat
      g.save(); g.rotate(-0.78); g.fillStyle = '#b08a5a'; g.fillRect(-1, -6, 2, 16); g.strokeRect(-1, -6, 2, 16);
      g.fillStyle = '#2e2420'; g.beginPath(); g.moveTo(-2.6, -6); g.lineTo(0, -12.5); g.lineTo(2.6, -6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#5a4434'; g.beginPath(); g.moveTo(-1.2, -7); g.lineTo(0, -10.5); g.lineTo(0.3, -7); g.closePath(); g.fill();
      g.fillStyle = '#c4602a'; g.fillRect(0.8, -7.8, 0.9, 0.9);
      g.fillStyle = '#efe2c0'; g.fillRect(-1.6, -5.6, 3.2, 2.8); g.strokeRect(-1.6, -5.6, 3.2, 2.8);
      g.strokeStyle = 'rgba(28,20,17,0.5)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-1.6, -4.2); g.lineTo(1.6, -4.2); g.stroke();
      g.restore();
      break;
    case 'maul':
      // tor maul: a heavy stone head lashed to a short wooden haft
      g.save(); g.rotate(0.7);
      g.fillStyle = '#7a5638'; g.fillRect(-1.4, -3, 2.8, 13); g.strokeRect(-1.4, -3, 2.8, 13);
      g.fillStyle = '#9b968c'; g.beginPath(); g.moveTo(-6, -8); g.lineTo(4.5, -8.6); g.lineTo(6.6, -4.4); g.lineTo(5.4, -0.4); g.lineTo(-5.4, 0); g.lineTo(-6.8, -4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#c4bfb2'; g.beginPath(); g.moveTo(-4.6, -7); g.lineTo(2, -7.4); g.lineTo(0, -5.6); g.lineTo(-4.6, -5.2); g.closePath(); g.fill();
      g.strokeStyle = '#c4b464'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-2, -8.2); g.lineTo(2, 0); g.moveTo(2, -8.4); g.lineTo(-2, 0.2); g.moveTo(-1.6, 2); g.lineTo(1.6, 2); g.moveTo(-1.6, 3.6); g.lineTo(1.6, 3.6); g.stroke();
      g.fillStyle = '#9a7450'; g.fillRect(-0.8, 5.6, 0.8, 3);
      g.restore();
      break;
    case 'wrap':
      // hide wrap: a rolled tan hide strip tied with reed, one end trailing
      g.fillStyle = '#b08a5e'; g.beginPath(); g.moveTo(-5, 3); g.lineTo(-9, 7.5); g.lineTo(-5, 8.5); g.lineTo(-1, 3.5); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#c49a6a'; g.beginPath(); g.roundRect(-7, -5, 13, 9, 3); g.fill(); g.stroke();
      g.fillStyle = '#e8cfa0'; g.fillRect(-6, -3.6, 3, 1);
      g.fillStyle = '#d8b88a'; g.beginPath(); g.ellipse(6, -0.5, 2.6, 4.5, 0, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = '#7a5c40'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(6, -0.5, 1.2, 2.4, 0, 0, TAU); g.stroke();
      g.fillStyle = '#c4b464'; g.strokeStyle = INK;
      for (const tx of [-4.2, 1]) { g.fillRect(tx, -5.4, 1.8, 9.8); g.strokeRect(tx, -5.4, 1.8, 9.8); }
      break;
    default:
      g.fillStyle = '#888'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill();
  }
  g.restore();
}

function drawStructureIcon(g, id) {
  if (id === 'palisade') {
    for (let i = -2; i <= 2; i++) { g.fillStyle = '#8a6440'; g.beginPath(); g.moveTo(i * 3.4 - 1.5, 8); g.lineTo(i * 3.4 - 1.5, -5); g.lineTo(i * 3.4, -9); g.lineTo(i * 3.4 + 1.5, -5); g.lineTo(i * 3.4 + 1.5, 8); g.closePath(); g.fill(); g.stroke(); }
  } else if (id === 'stakes') {
    for (let i = -1; i <= 1; i++) { g.fillStyle = '#8a6440'; g.beginPath(); g.moveTo(i * 4 - 2, 7); g.lineTo(i * 4 + i * 2, -7); g.lineTo(i * 4 + 2, 7); g.closePath(); g.fill(); g.stroke(); }
  } else if (id === 'lantern') {
    g.fillStyle = '#6a4a30'; g.fillRect(-4, -9, 2.4, 18); g.fillRect(-4, -9, 9, 2);
    g.fillStyle = '#ffd27a'; g.fillRect(1.5, -6, 4.5, 6); g.strokeRect(1.5, -6, 4.5, 6);
  } else if (id === 'rack') {
    g.strokeStyle = '#7a5638'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, 8); g.lineTo(-6, -7); g.moveTo(8, 8); g.lineTo(6, -7); g.moveTo(-8, -7); g.lineTo(8, -7); g.stroke();
    g.fillStyle = '#9a7450'; for (let i = 0; i < 3; i++) g.fillRect(-5 + i * 3.6, -6, 2.6, 6);
  } else if (id === 'hearth') {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.fillStyle = '#a29d92'; g.beginPath(); g.arc(Math.cos(a) * 6, Math.sin(a) * 3 + 3, 2.2, 0, TAU); g.fill(); }
    drawFlame(g, 0, 3, 0.38, performance.now() / 1000, true);
  } else if (id === 'thorns') {
    for (const [dx, dy, r] of [[-5, 2, 4.2], [5, 2, 4.2], [0, -1, 5]]) {
      g.fillStyle = '#3e5230'; g.beginPath(); g.arc(dx, dy, r, 0, TAU); g.fill(); g.stroke();
    }
    g.strokeStyle = '#e4d6b0'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(-9, 1); g.lineTo(-11, 0); g.moveTo(9, 1); g.lineTo(11, 0); g.moveTo(0, -6); g.lineTo(0, -9); g.moveTo(-4, -4); g.lineTo(-6, -7); g.moveTo(4, -4); g.lineTo(6, -7); g.stroke();
    g.fillStyle = '#c03a2a'; g.beginPath(); g.arc(2, 1, 1.3, 0, TAU); g.arc(-5, 3, 1.2, 0, TAU); g.fill();
  } else if (id === 'snare') {
    g.fillStyle = '#7a5638'; g.beginPath(); g.moveTo(-7, 8); g.lineTo(-6, -6); g.lineTo(-3.5, -6); g.lineTo(-4, 8); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#c4b464'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-4.5, -4); g.quadraticCurveTo(0, -7, 2, -2); g.stroke();
    g.beginPath(); g.ellipse(4, 2, 4, 5, 0.2, 0, TAU); g.stroke();
  } else if (id === 'barrel') {
    g.fillStyle = '#7a5638';
    g.beginPath(); g.moveTo(-6, -7); g.quadraticCurveTo(-8.5, 0, -6, 8); g.lineTo(6, 8); g.quadraticCurveTo(8.5, 0, 6, -7); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#3a3430'; g.fillRect(-7.5, -4, 15, 2); g.fillRect(-7.5, 3.5, 15, 2);
    g.fillStyle = '#8fd0e8'; g.beginPath(); g.ellipse(0, -7, 5.4, 1.8, 0, 0, TAU); g.fill(); g.stroke();
  } else if (id === 'brazier') {
    g.strokeStyle = '#2d2a28'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-5, 9); g.lineTo(-3, 1); g.moveTo(5, 9); g.lineTo(3, 1); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 1.2;
    g.fillStyle = '#3e3834'; g.beginPath(); g.moveTo(-8, -1); g.quadraticCurveTo(0, 8, 8, -1); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c4602a'; g.fillRect(-5, -3, 3.4, 2.4); g.fillRect(1.6, -3, 3.4, 2.4);
    drawFlame(g, 0, -1, 0.3, performance.now() / 1000, true);
  }
}
