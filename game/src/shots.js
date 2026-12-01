// shots.js — the screenshot scenes (?shot=night|day|dusk): each stages a moment of real play with
// the game's own state and code, runs the update a few frames so lights, particles and numbers are
// live, and leaves one frame on screen for the camera. Nothing here draws; main.js renders it.

import { CAMP } from './moor.js';
import { makeStructure } from './building.js';
import { makeCreature } from './creatures.js';
import { addItem } from './crafting.js';
import { hitCreature, popText, burst } from './combat.js';
import { gatherFrom, scoopWater } from './survivor.js';
import { DAY_LENGTH } from './sky.js';
import { stepChart } from './chart.js';
import { setupBossShot } from './blackmuzzle.js';
import { makeBeast } from './beasts.js';

function at(game, day, frac) {
  game.clock.t = (day - 1 + frac) * DAY_LENGTH;
}

function fillPack(game, list, sel) {
  game.pack.slots = game.pack.slots.map(() => null);
  for (const [id, n, extra] of list) addItem(game.pack, id, n, extra || {});
  game.pack.sel = sel;
}

function hound(game, x, y, state, extra = {}) {
  const c = makeCreature('hound', x, y, game.rng);
  Object.assign(c, { state, ...extra });
  game.creatures.push(c);
  return c;
}

function clearAround(game, x, y, r) {
  for (const n of game.world.nodes) if (Math.hypot(n.x - x, n.y - y) < r) n.dead = true, n.regrowAt = Infinity, n.kind = n.kind === 'birch' ? n.kind : n.kind;
}

const SCENES = {
  /** Night three in driving rain: a hound lunges into the torchlight, another chews the wall. */
  night(game, api) {
    at(game, 3, 0.69);
    const p = game.player;
    p.x = CAMP.x + 44; p.y = CAMP.y + 30; p.hp = 64; p.hunger = 47; p.thirst = 52; p.warmth = 58; p.stamina = 71;
    const w = game.weather;
    w.rain = w.rainTarget = 0.62; w.fog = w.fogTarget = 0.3; w.wind = 17; w.windA = -0.6; w.nextShift = 999;
    fillPack(game, [['torch', 1, { burn: 52 }], ['spear', 1], ['wood', 4], ['drypeat', 2], ['peat', 3], ['tallow', 1], ['cooked', 2], ['water', 2]], 0);
    clearAround(game, CAMP.x, CAMP.y, 175);
    const h = game.structures[0]; h.fuel = 86;
    const ring = 92;
    for (const a of [-2.5, -2.05, -1.6, -1.15, -0.7, 2.9, 2.45]) {
      const s = makeStructure('palisade', CAMP.x + Math.cos(a) * ring, CAMP.y + Math.sin(a) * ring * 0.8, a + Math.PI / 2);
      if (a === 2.9) { s.hp = 26; s.hit = 0.2; }
      game.structures.push(s);
    }
    const rack = makeStructure('rack', CAMP.x - 46, CAMP.y + 36); rack.wet = 2; rack.dry = 2; game.structures.push(rack);
    const lan = makeStructure('lantern', CAMP.x - 58, CAMP.y - 34); lan.fuel = 52; game.structures.push(lan);
    game.structures.push(makeStructure('stakes', CAMP.x + 108, CAMP.y + 64));
    const a = hound(game, p.x + 46, p.y - 10, 'lunge', { timer: 0.2, face: Math.PI, hp: 30 });
    const chewer = hound(game, CAMP.x - 116, CAMP.y + 22, 'circle', { face: 0 });
    hound(game, CAMP.x + 112, CAMP.y - 6, 'circle', { face: 2.6, timer: 3 });
    const wr = makeCreature('wraith', CAMP.x + 150, CAMP.y + 44, game.rng); game.creatures.push(wr);
    game.camBias = { x: 0, y: -60 };
    hound(game, CAMP.x + 560, CAMP.y + 120, 'prowl', { face: Math.PI });
    game.mode = 'play'; game.shotMode = true; game.camSnap = true;
    game.lastPhase = 'NIGHT';
    game.spawnTimer = 999;
    game.mouseWorld = { x: a.x, y: a.y };
    for (let i = 0; i < 8; i++) api.step(game, 1 / 60);
    p.aim = Math.atan2(a.y - p.y, a.x - p.x); p.swing = 0.14; p.swingDir = p.aim;
    a.x = p.x + 40; a.y = p.y - 8; a.state = 'lunge';
    hitCreature(game, a, 26, p.aim, 'torch'); a.state = 'lunge'; a.intent = 'LUNGING · TORCH-BURNED'; a.flash = 0;
    burst(game, p.x + 20, p.y - 4, 'spark', 10);
    // past the hit-stop and a few frames on, so the number has landed and the sparks have flown
    game.hitstop = 0;
    for (let i = 0; i < 5; i++) api.step(game, 1 / 60);
    // the hound's own tag sits above it, so the number reads in the clear ground just below
    const hit = game.pops.find((q) => q.big);
    if (hit) { hit.x = p.x + 50; hit.y = p.y + 22; }
    a.intent = 'LUNGING · TORCH-BURNED'; a.state = 'lunge'; a.face = Math.PI; a.vx = 0; a.vy = 0;
    game.flash = 0;
    a.x = p.x + 52; a.y = p.y - 6;
    // keep the torch's embers, drop the blood spray that would read as spots on the hound's coat
    game.parts = game.parts.filter((q) => !['#7a1e1e', '#a33a2a', '#3a1010'].includes(q.c));
    chewer.x = CAMP.x - 112; chewer.y = CAMP.y + 24; chewer.intent = 'CHEWING THE WALL'; chewer.face = 0; chewer.state = 'windup';
    api.banner(game, 'The Fire Eats What the Wall Needs', '4 WOOD LEFT · BURN IT FOR 160 s OF LIGHT, OR RAISE ONE MORE PALISADE', '#ffe2a0', 6);
    game.banner.t = 1.2;
    game.hint = '';
  },

  /** Midday on day two: cutting peat at the bog edge, a hare bolting, the craft board open. */
  day(game, api) {
    at(game, 2, 0.24);
    const p = game.player;
    // the wettest peat bank within reach of camp: the frame should read as bog, pools and cuttings
    const bank = game.world.nodes
      .filter((n) => n.kind === 'peatbank' && !n.dead && Math.hypot(n.x - CAMP.x, n.y - CAMP.y) < 1100 && n.y > 300)
      .map((n) => ({ n, e: game.terrain(n.x, n.y).e }))
      .sort((a, b) => a.e - b.e)[0].n;
    p.x = bank.x - 22; p.y = bank.y + 8; p.hp = 88; p.hunger = 61; p.thirst = 36; p.warmth = 79; p.stamina = 54;
    const w = game.weather;
    w.rain = w.rainTarget = 0; w.fog = w.fogTarget = 0.28; w.wind = 9; w.nextShift = 999;
    fillPack(game, [['axe', 1], ['wood', 7], ['stone', 3], ['peat', 2], ['reed', 4], ['meat', 1], ['bogwater', 2], ['berries', 6]], 0);
    const rack = makeStructure('rack', p.x - 150, p.y + 34); rack.wet = 2; rack.dry = 2; rack.timer = 6; game.structures.push(rack);
    // the day's other trades: a snared hare to take, a barrel half full, crows on the unlit rack
    const snare = makeStructure('snare', p.x - 84, p.y - 30); snare.caught = 1; game.structures.push(snare);
    const barrel = makeStructure('barrel', p.x - 30, p.y - 62); barrel.water = 2; game.structures.push(barrel);
    const hare = makeCreature('hare', p.x + 92, p.y + 40, game.rng); hare.state = 'flee'; hare.face = 0.3; game.creatures.push(hare);
    const hare2 = makeCreature('hare', p.x + 138, p.y - 104, game.rng); hare2.state = 'graze'; hare2.face = Math.PI; game.creatures.push(hare2);
    const adder = makeCreature('adder', p.x + 34, p.y - 58, game.rng); game.creatures.push(adder);
    game.mode = 'play'; game.shotMode = true; game.camSnap = true; game.lastPhase = 'DAY'; game.spawnTimer = 999;
    game.mouseWorld = { x: bank.x, y: bank.y };
    for (let i = 0; i < 6; i++) api.step(game, 1 / 60);
    p.aim = Math.atan2(bank.y - p.y, bank.x - p.x);
    gatherFrom(game, bank, game.pack.slots[0]);
    gatherFrom(game, bank, game.pack.slots[0]);
    p.swing = 0.12; p.swingDir = p.aim;
    for (let i = 0; i < 4; i++) api.step(game, 1 / 60);
    game.ui.craftOpen = true;
    game.hint = '';
    game.camBias = { x: 40, y: 0 };
    for (let i = 0; i < 4; i++) {
      const c = makeBeast('crow', rack.x + (i - 1.5) * 13, rack.y + 6 + (i % 2) * 7, game.rng);
      Object.assign(c, i < 3 ? { state: 'peck', z: 0, aim: { kind: 'rack', ref: rack }, peckT: 9, lx: c.x, ly: c.y, intent: 'AFTER YOUR PEAT', face: i % 2 ? 0 : Math.PI } : { state: 'circle', z: 42, cx: rack.x, cy: rack.y - 30, intent: 'CIRCLING' });
      game.creatures.push(c);
    }
  },

  /** Dusk on day four: the storm coming in, a palisade ghost being placed to close the ring. */
  dusk(game, api) {
    at(game, 4, 0.507);
    const p = game.player;
    p.x = CAMP.x + 74; p.y = CAMP.y + 2; p.hp = 92; p.hunger = 70; p.thirst = 63; p.warmth = 66;
    const w = game.weather;
    w.rain = w.rainTarget = 0.22; w.fog = w.fogTarget = 0.4; w.wind = 21; w.windA = -0.3; w.nextShift = 999;
    fillPack(game, [['spear', 1], ['wood', 6], ['torch', 1, { burn: 75 }], ['drypeat', 3], ['stone', 2], ['cooked', 1], ['bandage', 1], ['tallow', 2]], 1);
    clearAround(game, CAMP.x, CAMP.y, 120);
    game.structures[0].fuel = 140;
    const ring = 92;
    for (const a of [-2.5, -2.05, -1.6, 2.9, 2.45, 2.0]) game.structures.push(makeStructure('palisade', CAMP.x + Math.cos(a) * ring, CAMP.y + Math.sin(a) * ring * 0.8, a + Math.PI / 2));
    const rack = makeStructure('rack', CAMP.x - 52, CAMP.y + 34); rack.wet = 1; rack.dry = 3; game.structures.push(rack);
    const lan = makeStructure('lantern', CAMP.x + 20, CAMP.y + 70); lan.fuel = 80; game.structures.push(lan);
    hound(game, CAMP.x + 250, CAMP.y + 40, 'prowl', { face: Math.PI * 0.95 });
    hound(game, CAMP.x + 190, CAMP.y - 20, 'prowl', { face: Math.PI * 1.05 });
    game.camBias = { x: -10, y: -52 };
    game.mode = 'play'; game.shotMode = true; game.camSnap = true; game.lastPhase = 'DUSK'; game.spawnTimer = 999;
    for (let i = 0; i < 6; i++) api.step(game, 1 / 60);
    game.ui.buildKind = 'palisade';
    const ga = -1.15;
    game.mouseWorld = { x: CAMP.x + Math.cos(ga) * ring, y: CAMP.y + Math.sin(ga) * ring * 0.8 };
    p.aim = Math.atan2(game.mouseWorld.y - p.y, game.mouseWorld.x - p.x);
    api.banner(game, 'Dusk, Day 4', 'NIGHTFALL IN 0:28 · CLOSE THE RING OR BANK THE FIRE: 6 WOOD WILL NOT DO BOTH', '#ffcf8a', 6);
    game.banner.t = 1.2;
    game.hint = 'PLACE PALISADE · R TURNS · RIGHT-CLICK CANCELS';
  },
};

/** The chart (M) on day two: three days of walking unfogged, every creature abroad in its own ground. */
SCENES.chart = (game, api) => {
  SCENES.day(game, api);
  game.ui.craftOpen = false; game.hint = '';
  const p = game.player, home = { x: p.x, y: p.y };
  const ring = game.world.stones[0];
  const track = game.world.track.filter((s, i) => i % 5 === 0).map(([x, y]) => ({ x, y }));
  const path = [CAMP, ...track, { x: CAMP.x - 300, y: CAMP.y - 520 }, { x: ring.x, y: ring.y }, CAMP, home];
  for (let i = 1; i < path.length; i++) {
    for (let t = 0; t <= 1; t += 0.04) { p.x = path[i - 1].x + (path[i].x - path[i - 1].x) * t; p.y = path[i - 1].y + (path[i].y - path[i - 1].y) * t; stepChart(game); }
  }
  p.x = home.x; p.y = home.y;
  // hares on the open moor, adders in the heather: placed only where the spawner itself would put them
  let hares = 0, adders = 0;
  for (let i = 0; i < 600 && (hares < 6 || adders < 3); i++) {
    const x = CAMP.x + (game.rng() - 0.5) * 2200, y = CAMP.y + (game.rng() - 0.5) * 2200, band = game.terrain(x, y).band;
    if (band === 'heather' && adders < 3) { game.creatures.push(makeCreature('adder', x, y, game.rng)); adders++; }
    else if (band === 'grass' && hares < 6) { game.creatures.push(makeCreature('hare', x, y, game.rng)); hares++; }
  }
  game.ui.chart = true;
};

/** The almanac (J) open over the dusk camp on day four: the whole moor on one page. */
SCENES.almanac = (game, api) => {
  SCENES.dusk(game, api);
  game.banner = null; game.hint = ''; game.ui.buildKind = null;
  game.ui.almanac = true;
};

/** The last night: Old Blackmuzzle through the broken east wall and into the firelight, met with the spear. */
SCENES.boss = (game, api) => {
  at(game, 7, 0.72);
  const p = game.player;
  p.x = CAMP.x - 4; p.y = CAMP.y + 34; p.hp = 58; p.hunger = 52; p.warmth = 61; p.stamina = 40;
  const w = game.weather;
  w.rain = w.rainTarget = 0.4; w.fog = w.fogTarget = 0.3; w.wind = 15; w.windA = -0.5; w.nextShift = 999;
  fillPack(game, [['spear', 1], ['torch', 1, { burn: 40 }], ['wood', 2], ['drypeat', 1], ['stone', 2], ['cooked', 1], ['bandage', 1], ['tallow', 1]], 0);
  clearAround(game, CAMP.x, CAMP.y, 175);
  game.structures[0].fuel = 104;
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI + i * (Math.PI * 2 / 12);
    if (Math.abs(a - 0.52) < 0.3 || Math.abs(a) < 0.2) continue;
    const s = makeStructure('palisade', CAMP.x + Math.cos(a) * 96, CAMP.y + Math.sin(a) * 96 * 0.8, a + Math.PI / 2);
    if (Math.abs(a + 2.62) < 0.1) { s.hp = 18; s.hit = 0.2; }
    game.structures.push(s);
  }
  const lan = makeStructure('lantern', CAMP.x - 58, CAMP.y - 34); lan.fuel = 64;
  game.structures.push(lan, makeStructure('stakes', CAMP.x + 124, CAMP.y + 30));
  const boss = hound(game, p.x + 96, p.y - 2, 'lunge', { alpha: true, hp: 118, max: 140, r: 14, face: Math.PI });
  hound(game, CAMP.x - 124, CAMP.y + 18, 'windup', { face: 0, intent: 'CHEWING THE WALL' });
  hound(game, CAMP.x + 150, CAMP.y - 84, 'circle', { face: 2.8 });
  hound(game, CAMP.x + 520, CAMP.y - 160, 'prowl', { face: Math.PI });
  game.camBias = { x: 24, y: -34 };
  game.mode = 'play'; game.shotMode = true; game.camSnap = true; game.lastPhase = 'NIGHT'; game.spawnTimer = 999; game.alphaOut = true;
  game.mouseWorld = { x: boss.x, y: boss.y };
  for (let i = 0; i < 8; i++) api.step(game, 1 / 60);
  boss.x = p.x + 96; boss.y = p.y - 2;
  p.aim = Math.atan2(boss.y - p.y, boss.x - p.x); p.swing = 0.12; p.swingDir = p.aim;
  hitCreature(game, boss, 26, p.aim, 'spear');
  game.hitstop = 0;
  for (let i = 0; i < 5; i++) api.step(game, 1 / 60);
  Object.assign(boss, { x: p.x + 135, y: p.y + 62, face: Math.PI, vx: 0, vy: 0, flash: 0 });
  setupBossShot(game, boss, p);
  const hit = game.pops.find((q) => q.big);
  if (hit) { hit.x = boss.x + 66; hit.y = boss.y - 14; }
  game.parts = game.parts.filter((q) => !['#7a1e1e', '#a33a2a', '#3a1010'].includes(q.c));
  api.banner(game, 'The Last Night', 'OLD BLACKMUZZLE LEADS THE PACK · NO TORCH TURNS HIM · THE STAKES AND THE SPEAR WILL', '#ffb090', 6);
  game.banner.t = 1.2;
  game.hint = '';
};

/** Dusk on day six in hard frost: the Black Pools frozen white, the keeper breaking the ice for water
 *  with the axe while two hounds come across the ice that used to guard the camp's flank. */
SCENES.frost = (game, api) => {
  at(game, 6, 0.6);
  const p = game.player;
  const bank = game.world.nodes
    .filter((n) => n.kind === 'peatbank' && !n.dead && Math.hypot(n.x - CAMP.x, n.y - CAMP.y) < 1100 && n.y > 300)
    .map((n) => ({ n, e: game.terrain(n.x, n.y).e }))
    .sort((a, b) => a.e - b.e)[0].n;
  // the nearest open pool to that bank, and the shore just short of it
  let wpt = null;
  for (let r = 20; r < 500 && !wpt; r += 8) for (let a = 0; a < Math.PI * 2; a += 0.15) {
    const x = bank.x + Math.cos(a) * r, y = bank.y + Math.sin(a) * r;
    if (game.terrain(x, y).band === 'water') { wpt = { x, y, a }; break; }
  }
  let sx = wpt.x, sy = wpt.y;
  for (let k = 0; k < 80 && game.terrain(sx, sy).band === 'water'; k++) { sx -= Math.cos(wpt.a) * 4; sy -= Math.sin(wpt.a) * 4; }
  p.x = sx - Math.cos(wpt.a) * 10; p.y = sy - Math.sin(wpt.a) * 10;
  p.hp = 74; p.hunger = 58; p.thirst = 21; p.warmth = 46; p.stamina = 62;
  const w = game.weather;
  w.rain = w.rainTarget = 0; w.fog = w.fogTarget = 0.16; w.wind = 14; w.windA = 0.4; w.nextShift = 999;
  fillPack(game, [['axe', 1], ['cloak', 1], ['hotstone', 1], ['stew', 1], ['torch', 1, { burn: 60 }], ['brick', 3], ['wood', 4]], 0);
  // a lantern left burning on the shore: the only light out here
  const lan = makeStructure('lantern', p.x - Math.cos(wpt.a) * 34 + 30, p.y - Math.sin(wpt.a) * 34); lan.fuel = 70; game.structures.push(lan);
  game.camBias = { x: 60, y: -25 };
  game.mode = 'play'; game.shotMode = true; game.camSnap = true; game.lastPhase = 'NIGHT'; game.spawnTimer = 999;
  for (let i = 0; i < 6; i++) api.step(game, 1 / 60);
  // two hounds out on the ice, coming straight over what was water
  // kept in the open middle of the frame, clear of the pack bar and the threat board
  const ice = [];
  for (let dy = -30; dy <= 90 && ice.length < 2; dy += 10) for (let dx = 250; dx >= -330 && ice.length < 2; dx -= 20) {
    const x = p.x + dx, y = p.y + dy;
    if (Math.hypot(dx, dy) > 110 && game.terrain(x, y).band === 'water' && ice.every((q) => Math.hypot(q.x - x, q.y - y) > 120)) ice.push({ x, y });
  }
  for (const q of ice) hound(game, q.x, q.y, 'prowl', { face: Math.atan2(p.y - q.y, p.x - q.x), intent: 'ACROSS THE ICE' });
  game.mouseWorld = { x: wpt.x, y: wpt.y };
  p.aim = Math.atan2(wpt.y - p.y, wpt.x - p.x);
  scoopWater(game, game.pack.slots[0]);
  p.swing = 0.12; p.swingDir = p.aim;
  for (let i = 0; i < 4; i++) api.step(game, 1 / 60);
  for (const c of game.creatures) if (c.kind === 'hound') c.intent = 'COMING OVER THE ICE';
  api.banner(game, 'Night 6 · Hard Frost', 'THE BLACK POOLS HOLD · THE HOUNDS CROSS WHERE THE WATER KEPT THEM OFF', '#bfe0ff', 6);
  game.banner.t = 1.2;
  game.hint = '';
};

/** The seventh dawn: the ring whole, the fire down to embers, and the run's ledger over the camp. */
SCENES.won = (game, api) => {
  at(game, 8, 0.03);
  const p = game.player;
  p.x = CAMP.x + 30; p.y = CAMP.y + 18; p.hp = 41; p.hunger = 33; p.warmth = 52;
  clearAround(game, CAMP.x, CAMP.y, 150);
  game.structures[0].fuel = 22;
  for (let i = 0; i < 12; i++) { const a = -Math.PI + i * (Math.PI * 2 / 12); game.structures.push(makeStructure('palisade', CAMP.x + Math.cos(a) * 96, CAMP.y + Math.sin(a) * 96 * 0.8, a + Math.PI / 2)); }
  game.structures.push(makeStructure('rack', CAMP.x - 50, CAMP.y + 34), makeStructure('lantern', CAMP.x + 52, CAMP.y - 30));
  game.weather.rain = game.weather.rainTarget = 0; game.weather.fog = game.weather.fogTarget = 0.35; game.weather.nextShift = 999;
  Object.assign(game.stats, { gathered: 186, crafted: 17, built: 15, hounds: 21, wraiths: 4, alpha: 1, fed: 38 });
  game.mode = 'play'; game.shotMode = true; game.camSnap = true; game.lastPhase = 'DAWN'; game.spawnTimer = 999;
  for (let i = 0; i < 4; i++) api.step(game, 1 / 60);
  game.mode = 'won'; game.banner = null; game.hint = '';
};

export function setupShot(game, name, api) {
  (SCENES[name] || SCENES.night)(game, api);
  // shotMode keeps mouseWorld where the scene put it (the build ghost, the aim)
  game.shotMode = true;
}
