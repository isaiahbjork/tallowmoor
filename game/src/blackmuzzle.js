// blackmuzzle.js — Old Blackmuzzle as a boss a keeper can learn. He stalks the edge of the light,
// howls the pack in (at the start and again when he is half spent), lowers his head and fixes a
// charge lane through the keeper, then runs it straight. Roll out of the lane, or stand so a wall
// is behind you: if he hits a palisade (or the stakes) he breaks the wall and stands stunned,
// taking double damage. Under half health he chains two charges.

import { solidPush } from './building.js';
import { hurtSurvivor } from './survivor.js';
import { popText, burst } from './combat.js';
import { spawnAround } from './creatures.js';
import { sfx } from './sound.js';

const STALK_R = 150, STALK_SPEED = 118;
const LANE_LEN = 260, CHARGE_SPEED = 430;
const WINDUP = 0.9, WINDUP_2 = 0.6;
const STUN = 1.6, WALL_DMG = 45, CHARGE_DMG = 22, BITE_DMG = 12;
const HOWL = 1.5;
const S = 1.3 * 1.5; // his drawn scale (art.js HOUND_SCALE × 1.5)

function steer(c, tx, ty, speed, dt, k = 6) {
  const a = Math.atan2(ty - c.y, tx - c.x);
  c.vx += (Math.cos(a) * speed - c.vx) * Math.min(1, dt * k);
  c.vy += (Math.sin(a) * speed - c.vy) * Math.min(1, dt * k);
}

const phaseTwo = (c) => c.hp < c.max * 0.5;
const brain = (c) => c.bm || (c.bm = { init: false, howl2: false, chain: 0, hit: false, dodged: false, bites: 0, summoned: false });

function startHowl(game, c) {
  const bm = brain(c);
  c.state = 'howl'; c.timer = HOWL; c.lane = null; bm.summoned = false;
  // raise the head: point the snout up and back toward the side he faces
  c.face = Math.cos(c.face) < 0 ? -Math.PI / 2 - 0.35 : -Math.PI / 2 + 0.35;
  c.vx *= 0.3; c.vy *= 0.3;
  sfx('howl');
  popText(game, c.x, c.y - 58, 'OLD BLACKMUZZLE HOWLS', '#ffb090');
}

function startWindup(game, c) {
  const p = game.player, bm = brain(c);
  const k = phaseTwo(c) ? WINDUP_2 : WINDUP;
  const a = Math.atan2(p.y - c.y, p.x - c.x);
  const d = Math.hypot(p.x - c.x, p.y - c.y);
  const len = Math.max(LANE_LEN, Math.min(d + 70, 360));
  c.lane = { x0: c.x, y0: c.y, x1: c.x + Math.cos(a) * len, y1: c.y + Math.sin(a) * len, t: 0, k, a, len };
  c.state = 'windup'; c.timer = k; c.face = a;
  bm.hit = false; bm.dodged = false;
  sfx('snarl');
}

function startStalk(c, t) {
  c.state = 'stalk'; c.lane = null;
  c.timer = t != null ? t : (phaseTwo(c) ? 1.7 : 2.6) + c.seed * 0.8;
}

function stun(game, c, struck) {
  const bm = brain(c);
  c.state = 'stun'; c.timer = STUN; c.vx = 0; c.vy = 0; bm.chain = 0;
  if (c.lane) c.lane.done = true;
  game.shake = Math.max(game.shake || 0, 13);
  game.hitstop = Math.max(game.hitstop || 0, 0.08);
  const hx = struck ? (c.x + struck.x) / 2 : c.x, hy = struck ? (c.y + struck.y) / 2 : c.y;
  burst(game, hx, hy - 10, 'spark', 14);
  burst(game, hx, hy - 6, 'stone', 10);
  if (struck && struck.hp < 999) { struck.hp -= WALL_DMG; struck.hit = 0.3; popText(game, struck.x, struck.y - 30, `WALL −${WALL_DMG}`, '#e0b080'); }
  popText(game, c.x, c.y - 62, 'STUNNED · STRIKE NOW', '#ffe27a', true);
  sfx('hit'); sfx('yelp');
  c.intent = 'STUNNED · STRIKE NOW';
}

/** What a charge runs into on its next step: a palisade (via solidPush) or any other solid structure. */
function struckBy(game, c, nx, ny) {
  const push = solidPush(game, nx, ny, c.r);
  if (push.wall) return push.wall;
  if (Math.abs(push.x) + Math.abs(push.y) > 0.5) {
    let best = null, bd = 1e9;
    for (const s of game.structures) {
      if (s.kind === 'stakes' || s.kind === 'palisade') continue;
      const d = Math.hypot(s.x - nx, s.y - ny);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  return null;
}

/** Replaces stepHound for c.alpha. Sets c.vx/c.vy/c.state/c.intent; the main loop moves him. */
export function stepBlackmuzzle(game, c, dt) {
  const p = game.player, bm = brain(c);
  const d = Math.hypot(p.x - c.x, p.y - c.y);
  const clock = game.clockNow;
  // dawn: even the alpha goes back into the fog
  if (clock && !clock.isNight && clock.phase !== 'DUSK') c.state = 'leave';
  if (c.state === 'leave') {
    c.lane = null;
    steer(c, c.x + (c.x - 1600), c.y + (c.y - 1600), 125, dt);
    c.intent = 'SLINKING OFF';
    if (d > 700) { c.dead = true; c.deadAt = c.t; }
    return;
  }
  // the stakes put an ordinary hound to flight; they put him on his back
  if (c.state === 'flee') { stun(game, c, null); return; }
  if (!bm.init) { bm.init = true; startHowl(game, c); return; }

  if (c.state === 'howl') {
    c.timer -= dt; c.vx *= 0.85; c.vy *= 0.85;
    c.intent = 'HOWLING · THE PACK ANSWERS';
    if (!bm.summoned && c.timer < HOWL * 0.5) {
      bm.summoned = true;
      for (let i = 0; i < 2; i++) {
        const h = spawnAround(game, 'hound', 300, 420);
        if (h) { h.state = 'prowl'; popText(game, h.x, h.y - 30, 'THE PACK ANSWERS', '#ff9a7a'); burst(game, h.x, h.y - 8, 'wisp', 6); }
      }
      game.shake = Math.max(game.shake || 0, 4);
    }
    if (c.timer <= 0) startStalk(c, 1.2);
    return;
  }

  if (c.state === 'windup') {
    const L = c.lane;
    c.timer -= dt; L.t += dt;
    c.vx *= 0.75; c.vy *= 0.75;
    // a slow creep back on his haunches, too slow to turn his facing
    c.vx -= Math.cos(L.a) * 30 * dt; c.vy -= Math.sin(L.a) * 30 * dt;
    c.face = L.a;
    c.intent = 'LOWERING HIS HEAD · ROLL ASIDE';
    if (c.timer <= 0) {
      // the lane is fixed: he runs it from where he now stands, along the same line
      L.x0 = c.x; L.y0 = c.y; L.x1 = c.x + Math.cos(L.a) * L.len; L.y1 = c.y + Math.sin(L.a) * L.len;
      c.state = 'lunge'; c.timer = L.len / CHARGE_SPEED + 0.08;
      c.vx = Math.cos(L.a) * CHARGE_SPEED; c.vy = Math.sin(L.a) * CHARGE_SPEED;
      game.shake = Math.max(game.shake || 0, 3);
      sfx('snarl');
    }
    return;
  }

  if (c.state === 'lunge') {
    const L = c.lane;
    c.timer -= dt; L.t += dt;
    c.vx = Math.cos(L.a) * CHARGE_SPEED; c.vy = Math.sin(L.a) * CHARGE_SPEED;
    c.intent = 'CHARGING';
    const struck = struckBy(game, c, c.x + c.vx * dt, c.y + c.vy * dt);
    if (struck) { stun(game, c, struck); return; }
    if (!bm.hit && d < c.r + p.r + 9) {
      if (hurtSurvivor(game, CHARGE_DMG, c.x, c.y, 'Old Blackmuzzle took you')) {
        bm.hit = true;
        p.vx += Math.cos(L.a) * 260; p.vy += Math.sin(L.a) * 260;
        game.shake = Math.max(game.shake || 0, 12);
        burst(game, p.x, p.y - 10, 'blood', 10);
      } else if (p.roll > 0 && !bm.dodged) {
        bm.dodged = true;
        popText(game, p.x, p.y - 40, 'DODGED', '#bfe8a0');
      }
    }
    const along = (c.x - L.x0) * Math.cos(L.a) + (c.y - L.y0) * Math.sin(L.a);
    if (c.timer <= 0 || along >= L.len) {
      c.vx *= 0.25; c.vy *= 0.25;
      if (phaseTwo(c) && bm.chain === 0) { bm.chain = 1; startWindup(game, c); return; }
      bm.chain = 0;
      if (Math.hypot(p.x - c.x, p.y - c.y) < 90) { c.state = 'snap'; c.timer = 0.34; bm.bites = 2; c.lane = null; }
      else startStalk(c);
    }
    return;
  }

  if (c.state === 'stun') {
    c.timer -= dt; c.vx *= 0.82; c.vy *= 0.82;
    c.intent = 'STUNNED · STRIKE NOW';
    if (Math.random() < dt * 5) burst(game, c.x + (Math.random() - 0.5) * 16, c.y - 10 * S - 22, 'spark', 1);
    if (c.timer <= 0) { c.lane = null; startStalk(c, 0.9); }
    return;
  }

  if (c.state === 'snap') {
    c.timer -= dt; c.vx *= 0.8; c.vy *= 0.8;
    c.face = Math.atan2(p.y - c.y, p.x - c.x);
    c.intent = bm.bites > 1 ? 'SNAPPING · TWO BITES' : 'SNAPPING · ONE MORE';
    if (c.timer <= 0) {
      c.state = 'bite'; c.timer = 0.2; bm.hit = false;
      const a = Math.atan2(p.y - c.y, p.x - c.x);
      c.vx = Math.cos(a) * 300; c.vy = Math.sin(a) * 300;
      sfx('snarl');
    }
    return;
  }

  if (c.state === 'bite') {
    c.timer -= dt; c.intent = 'BITING';
    if (!bm.hit && d < c.r + p.r + 7 && hurtSurvivor(game, BITE_DMG, c.x, c.y, 'Old Blackmuzzle took you')) bm.hit = true;
    if (c.timer <= 0) {
      bm.bites--;
      if (bm.bites > 0 && d < 110) { c.state = 'snap'; c.timer = 0.26; }
      else startStalk(c);
    }
    return;
  }

  // STALK (and any state he was handed: prowl, circle): circle the keeper at the edge of the light
  if (c.state !== 'stalk') startStalk(c);
  if (phaseTwo(c) && !bm.howl2) { bm.howl2 = true; startHowl(game, c); return; }
  c.timer -= dt;
  const a = Math.atan2(c.y - p.y, c.x - p.x) + c.orbit * 0.55;
  steer(c, p.x + Math.cos(a) * STALK_R, p.y + Math.sin(a) * STALK_R, d > 320 ? 150 : STALK_SPEED, dt, 4);
  c.intent = d > 320 ? 'HUNTING YOU' : 'STALKING · WATCHING YOUR FIRE';
  if (c.timer <= 0 && d < 330) startWindup(game, c);
}

/** 2 while he is stunned, else 1: multiply incoming damage by this. */
export function bossDamageScale(c) {
  return c && c.alpha && c.state === 'stun' ? 2 : 1;
}

/** One line for the boss bar: what he does next and the answer to it. */
export function bossNext(c) {
  if (!c) return '';
  const two = phaseTwo(c);
  switch (c.state) {
    case 'howl': return 'NEXT: TWO HOUNDS COME · KEEP THE FIRE AT YOUR BACK';
    case 'windup': return 'NOW: ROLL OUT OF THE LANE (SPACE) · OR LET HIM HIT A WALL';
    case 'lunge': return two && brain(c).chain === 0 ? 'NEXT: A SECOND CHARGE · ROLL AGAIN' : 'NEXT: BITES IF YOU STAND CLOSE · BACK OFF';
    case 'stun': return 'STUNNED · HE TAKES DOUBLE DAMAGE · STRIKE NOW';
    case 'snap': case 'bite': return 'NEXT: HE BREAKS OFF AND STALKS · GET A WALL BEHIND YOU';
    case 'leave': return 'DAWN · HE GOES BACK INTO THE FOG';
    default: return two ? 'NEXT: TWO CHARGES · ROLL ASIDE OR LURE HIM INTO A WALL' : 'NEXT: CHARGE · ROLL ASIDE OR LURE HIM INTO A WALL';
  }
}

function chevron(g, x, hw, len) {
  g.beginPath();
  g.moveTo(x - len, -hw); g.lineTo(x, 0); g.lineTo(x - len, hw);
  g.lineTo(x - len - 6, hw); g.lineTo(x - 6, 0); g.lineTo(x - len - 6, -hw);
  g.closePath();
}

function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

/**
 * The ground telegraph in world space. Call once under the creatures (the band itself), and, for the
 * night, once more with glow = true after the darkness layer so the chevrons, the end mark, the
 * howl rings and the stun stars burn through the dark the way the hounds' eyes do.
 */
export function drawBlackmuzzleLane(g, game, t, glow = false) {
  for (const c of game.creatures) {
    if (!c.alpha || c.dead) continue;
    const L = c.lane;
    if (L && !L.done && (c.state === 'windup' || c.state === 'lunge')) drawLane(g, c, L, t, glow);
    if (c.state === 'stun') drawStun(g, c, t, glow);
    if (c.state === 'howl') drawHowl(g, c, t, glow);
  }
}

function drawLane(g, c, L, t, glow) {
  const k = c.state === 'lunge' ? 1 : Math.min(1, L.t / L.k);
  const len = Math.hypot(L.x1 - L.x0, L.y1 - L.y0);
  const hw = c.r + 9; // half width: his body plus a margin
  const pulse = 0.5 + 0.5 * Math.sin(t * (10 + k * 14));
  g.save();
  g.translate(L.x0, L.y0); g.rotate(Math.atan2(L.y1 - L.y0, L.x1 - L.x0));
  if (!glow) {
    // the band: dark ember red, hotter the closer he is to going
    const grd = g.createLinearGradient(0, 0, len, 0);
    grd.addColorStop(0, `rgba(255,60,24,${0.2 + 0.25 * k})`);
    grd.addColorStop(1, `rgba(255,110,40,${0.12 + 0.2 * k})`);
    g.fillStyle = grd;
    g.beginPath(); g.roundRect(0, -hw, len, hw * 2, 6); g.fill();
    g.strokeStyle = `rgba(255,120,70,${0.6 + 0.3 * pulse})`; g.lineWidth = 1.6; g.setLineDash([7, 5]);
    g.lineDashOffset = -t * 40;
    g.beginPath(); g.moveTo(0, -hw); g.lineTo(len, -hw); g.moveTo(0, hw); g.lineTo(len, hw); g.stroke();
    g.setLineDash([]);
  } else {
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = `rgba(255,90,40,${0.25 + 0.25 * pulse})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -hw); g.lineTo(len, -hw); g.moveTo(0, hw); g.lineTo(len, hw); g.stroke();
  }
  // chevrons fill from his end to the far end as the windup runs out
  const n = 7, step = (len - 20) / n;
  for (let i = 0; i < n; i++) {
    const x = 26 + i * step, lit = (i + 1) / n <= k + 0.001;
    chevron(g, x, hw * 0.62, 10);
    if (lit) {
      g.fillStyle = glow ? `rgba(255,150,70,${0.55 + 0.35 * pulse})` : '#ff6a2a';
      if (glow) { g.shadowColor = '#ff5a1a'; g.shadowBlur = 10; }
      g.fill(); g.shadowBlur = 0;
    } else if (!glow) {
      g.strokeStyle = 'rgba(255,150,100,0.75)'; g.lineWidth = 1.2; g.stroke();
    } else {
      g.strokeStyle = 'rgba(255,110,60,0.3)'; g.lineWidth = 1; g.stroke();
    }
  }
  // the end mark: a bright bar across the lane with teeth, where the charge stops
  const ex = len;
  g.lineCap = 'round';
  g.strokeStyle = glow ? `rgba(255,220,150,${0.6 + 0.4 * pulse})` : '#ffd08a';
  if (glow) { g.shadowColor = '#ff7a2a'; g.shadowBlur = 14; }
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(ex, -hw - 6); g.lineTo(ex, hw + 6); g.stroke();
  g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(ex - 9, -hw - 6); g.lineTo(ex, -hw - 6); g.moveTo(ex - 9, hw + 6); g.lineTo(ex, hw + 6); g.stroke();
  g.shadowBlur = 0;
  g.restore();
}

function drawStun(g, c, t, glow) {
  const hx = c.x, hy = c.y - 10 * S - 30;
  const k = Math.min(1, c.timer / STUN);
  g.save();
  if (glow) g.globalCompositeOperation = 'lighter';
  // a dizzy ring and four stars wheeling around it
  g.strokeStyle = `rgba(255,226,122,${glow ? 0.35 : 0.6})`; g.lineWidth = 1.4;
  g.beginPath(); g.ellipse(hx, hy, 22, 7, 0, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = t * 5 + i * Math.PI / 2;
    const x = hx + Math.cos(a) * 22, y = hy + Math.sin(a) * 7;
    const r = 5.6 + Math.sin(a) * 1.6; // nearer stars are larger
    star(g, x, y, r);
    g.fillStyle = glow ? 'rgba(255,236,150,0.9)' : '#ffe27a';
    if (glow) { g.shadowColor = '#ffc23a'; g.shadowBlur = 9; }
    g.fill(); g.shadowBlur = 0;
    if (!glow) { g.strokeStyle = 'rgba(60,30,10,0.8)'; g.lineWidth = 0.8; g.stroke(); }
  }
  // the stun clock: a shrinking arc under the stars
  g.strokeStyle = glow ? 'rgba(255,200,110,0.7)' : '#ffc26a'; g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath(); g.arc(hx, hy + 12, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke();
  g.restore();
}

function drawHowl(g, c, t, glow) {
  const flip = Math.cos(c.face) < 0 ? -1 : 1;
  const hx = c.x + flip * 14 * S, hy = c.y - 10 * S - 16;
  const age = HOWL - c.timer;
  g.save();
  if (glow) g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const ph = ((age * 1.4 + i / 3) % 1);
    const r = 10 + ph * 70;
    g.strokeStyle = `rgba(190,215,255,${(1 - ph) * (glow ? 0.5 : 0.7)})`; g.lineWidth = 2.2 * (1 - ph) + 0.6;
    g.beginPath(); g.arc(hx, hy, r, -Math.PI * 0.9, -Math.PI * 0.1); g.stroke();
  }
  g.restore();
  void t;
}

/** Stage a mid-windup for a screenshot: the lane fixed through the keeper, the chevrons half lit. */
export function setupBossShot(game, c, keeper) {
  const p = keeper || game.player, bm = brain(c);
  bm.init = true; bm.howl2 = phaseTwo(c); bm.chain = 0;
  c.vx = 0; c.vy = 0; c.flash = 0;
  startWindup(p === game.player ? game : Object.assign(Object.create(game), { player: p }), c);
  c.lane.t = c.lane.k * 0.62;
  // a settle step before this may have started the opening howl: clear its words and rings
  if (game.pops) game.pops = game.pops.filter((q) => q.text !== 'OLD BLACKMUZZLE HOWLS');
  c.timer = c.lane.k - c.lane.t;
  c.intent = 'LOWERING HIS HEAD · ROLL ASIDE';
  return c.lane;
}
