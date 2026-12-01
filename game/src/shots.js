// shots.js — the screenshot scenes (?shot=night|day|dusk): each stages a moment of real play with
// the game's own state and code, runs the update a few frames so lights, particles and numbers are
// live, and leaves one frame on screen for the camera. Nothing here draws; main.js renders it.

import { CAMP } from './moor.js';
import { makeStructure } from './building.js';
import { makeCreature } from './creatures.js';
import { addItem } from './crafting.js';
import { hitCreature, popText, burst } from './combat.js';
import { gatherFrom } from './survivor.js';
import { DAY_LENGTH } from './sky.js';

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
    p.x = CAMP.x + 44; p.y = CAMP.y + 30; p.hp = 64; p.hunger = 47; p.warmth = 58; p.stamina = 71;
    const w = game.weather;
    w.rain = w.rainTarget = 0.62; w.fog = w.fogTarget = 0.3; w.wind = 17; w.windA = -0.6; w.nextShift = 999;
    fillPack(game, [['torch', 1, { burn: 52 }], ['spear', 1], ['wood', 4], ['drypeat', 2], ['peat', 3], ['tallow', 1], ['cooked', 2], ['reed', 3]], 0);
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
    p.x = bank.x - 22; p.y = bank.y + 8; p.hp = 88; p.hunger = 61; p.warmth = 79; p.stamina = 54;
    const w = game.weather;
    w.rain = w.rainTarget = 0; w.fog = w.fogTarget = 0.28; w.wind = 9; w.nextShift = 999;
    fillPack(game, [['axe', 1], ['wood', 7], ['stone', 3], ['peat', 2], ['reed', 4], ['meat', 1], ['fat', 2], ['berries', 6]], 0);
    const rack = makeStructure('rack', p.x - 58, p.y + 48); rack.wet = 3; rack.timer = 6; game.structures.push(rack);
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
    game.camBias = { x: 90, y: 6 };
  },

  /** Dusk on day four: the storm coming in, a palisade ghost being placed to close the ring. */
  dusk(game, api) {
    at(game, 4, 0.507);
    const p = game.player;
    p.x = CAMP.x + 74; p.y = CAMP.y + 2; p.hp = 92; p.hunger = 70; p.warmth = 66;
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

/** The almanac (J) open over the dusk camp on day four: the whole moor on one page. */
SCENES.almanac = (game, api) => {
  SCENES.dusk(game, api);
  game.banner = null; game.hint = ''; game.ui.buildKind = null;
  game.ui.almanac = true;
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
