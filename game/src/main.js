// main.js — boots Tallowmoor and runs it: the game state, the update order, the render passes
// (ground, tufts, y-sorted world, fog, lighting, rain, callouts, HUD), the F/E/C/B interactions,
// the dusk/nightfall/dawn events, and the title, pause, death and seventh-dawn screens.

import { generateMoor, terrainAt, makeRng, CAMP } from './moor.js';
import { makeClock, readClock, makeWeather, stepWeather, drawRain, drawFog, drawClouds, NIGHTS_TO_SURVIVE } from './sky.js';
import { makePack, addItem, RECIPES, CRAFT_PAGE, craft, countOf, ITEMS } from './crafting.js';
import { makeStructure, stepStructures, lightsOf, feedHearth, fillLantern, loadRack, emptyRack, STRUCTURES, BUILD_ORDER, canAfford, payFor, placementOk, useSnare, useBarrel, feedBrazier, FUEL } from './building.js';
import { makeSurvivor, stepSurvivor } from './survivor.js';
import { stepCreatures, stepSpawner } from './creatures.js';
import { stepFx, drawParticles, drawPops, popText } from './combat.js';
import { drawLighting, drawVignette } from './lighting.js';
import { drawGround, drawTufts, drawNode, drawStandingStone, drawKeeper, drawHound, drawHare, drawAdder, drawWraith, drawWraithGlow, drawHoundEyes, drawStructure, drawDrop } from './art.js';
import * as hud from './hud.js';
import { makeInput } from './input.js';
import { initSound, sfx, stepSound, toggleMute } from './sound.js';
import { currentObjectives, threatAnswers } from './objectives.js';
import { drawAlmanac } from './almanac.js';
import { drawChart, stepChart } from './chart.js';
import { drawBlackmuzzleLane } from './blackmuzzle.js';
import { frostOf, frozenGround, drawIce, drawRime } from './frost.js';
import { spawnBeasts, drawBeast, drawBeastGlow, BEAST_BESTIARY } from './beasts.js';
import { EXTRA_BEASTS } from './almanac.js';

EXTRA_BEASTS.push(...BEAST_BESTIARY);
import { setupShot } from './shots.js';

const canvas = document.getElementById('moor');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const view = { w: 768, h: 480, s: 1, dpr: 1 };

function resize() {
  view.dpr = window.devicePixelRatio || 1;
  const W = innerWidth, H = innerHeight;
  view.s = Math.min(W / 768, H / 480);
  view.w = W / view.s; view.h = H / view.s;
  canvas.width = Math.round(W * view.dpr); canvas.height = Math.round(H * view.dpr);
}
addEventListener('resize', resize);
resize();

export function newGame(seed) {
  const world = generateMoor(seed);
  frozenGround(world);
  const game = {
    seed, world, rng: makeRng(seed + 11), fxRng: makeRng(seed + 23),
    terrain: (x, y) => terrainAt(world, x, y),
    clock: makeClock(1, 0.08), weather: null, player: makeSurvivor(CAMP.x + 26, CAMP.y + 18), pack: makePack(),
    structures: [makeStructure('hearth', CAMP.x, CAMP.y)], creatures: [], drops: [], pops: [], parts: [], lights: [],
    stats: { gathered: 0, built: 0, crafted: 0, hounds: 0, wraiths: 0, fed: 0 },
    ui: { craftOpen: false, buildOpen: false, buildKind: null, buildTurn: 0 },
    banner: null, hint: '', shake: 0, hitstop: 0, flash: 0, time: 0, mode: 'title', spawnTimer: 4,
    mouseWorld: { x: 0, y: 0 }, cam: { x: CAMP.x, y: CAMP.y }, input: null, lastPhase: 'DAWN', lastDay: 1,
  };
  game.weather = makeWeather(game.rng);
  game.structures[0].fuel = 150;
  addItem(game.pack, 'wood', 3);
  addItem(game.pack, 'berries', 4);
  game.clockNow = readClock(game.clock);
  game.frost = frostOf(game.clockNow);
  game.lights = lightsOf(game.structures);
  return game;
}

export function banner(game, title, sub, color, life = 4) {
  game.banner = { title, sub, color, t: 0, life };
}

// ---- update ---------------------------------------------------------------------------------------

export function step(game, dt) {
  game.time += dt;
  if (game.banner) { game.banner.t += dt; if (game.banner.t > game.banner.life) game.banner = null; }
  if (game.mode !== 'play' || game.ui.almanac || game.ui.chart) return;
  if (game.hitstop > 0) { game.hitstop -= dt; return; }
  game.clock.t += dt;
  game.clockNow = readClock(game.clock);
  game.frost = frostOf(game.clockNow);
  phaseEvents(game);
  stepWeather(game.weather, dt, game.clock, game.rng);
  if (game.clockNow.isNight && game.weather.rain > 0.6 && game.rng() < dt * 0.05) { game.flash = 1; }
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 2.5);
  game.lights = lightsOf(game.structures);
  const held = game.pack.slots[game.pack.sel];
  if (held && held.id === 'torch') game.lights.push({ x: game.player.x, y: game.player.y - 14, r: ITEMS.torch.light, warm: 0.8, flicker: 1.2, src: null });
  handleKeys(game);
  stepSurvivor(game, dt);
  stepChart(game);
  stepCreatures(game, dt);
  stepSpawner(game, dt);
  spawnBeasts(game, dt);
  // the ice shuts Greenteeth under: once the pools freeze she cannot rise
  if (game.frost.frozen) for (const c of game.creatures) if (c.kind === 'greenteeth' && !c.dead) { c.dead = true; c.deadAt = c.t; }
  stepStructures(game, dt);
  stepFx(game, dt);
  for (const n of game.world.nodes) {
    if (n.shake > 0) n.shake -= dt;
    if (n.dead && game.clock.t >= n.regrowAt) { n.dead = false; n.left = n.max * (n.kind === 'bilberry' ? 2 : 1); }
  }
  game.hint = contextHint(game);
  if (!game.player.alive) { game.mode = 'dead'; sfx('hurt'); }
}

function phaseEvents(game) {
  const c = game.clockNow;
  if (c.phase !== game.lastPhase) {
    if (c.phase === 'DUSK') banner(game, `Dusk, Day ${c.day}`, 'NIGHTFALL IN 0:30 · BANK THE FIRE OR FINISH THE WALL', '#ffcf8a');
    if (c.phase === 'NIGHT') { banner(game, `Night ${c.day} of ${NIGHTS_TO_SURVIVE}`, c.day >= NIGHTS_TO_SURVIVE ? 'OLD BLACKMUZZLE LEADS THE PACK · THE TORCH WILL NOT TURN HIM' : c.day >= 2 ? 'THE HOUNDS COME OFF THE FOG · A WRAITH WALKS FOR THE FIRE' : 'THE HOUNDS COME OFF THE FOG · STAY IN THE LIGHT', '#dfe8ff'); sfx('howl'); game.spawnTimer = 2; }
    if (c.phase === 'DAWN') {
      if (c.day > NIGHTS_TO_SURVIVE) { game.mode = 'won'; sfx('dawn'); }
      else { banner(game, `Dawn, Day ${c.day}`, `${NIGHTS_TO_SURVIVE - c.day + 1} NIGHTS STILL TO KEEP · THE HOUNDS SLINK OFF`, '#ffe2a0'); sfx('dawn'); }
    }
    game.lastPhase = c.phase;
  }
  // the dilemma the game is built on: at night, with the fire low and wood in the pack, say it plainly
  const h = hud.nearestHearth(game);
  const wood = countOf(game.pack, 'wood');
  if (c.isNight && h && h.fuel < 100 && wood >= 3 && game.dilemmaNight !== c.day && !game.banner) {
    game.dilemmaNight = c.day;
    banner(game, 'The Fire Eats What the Wall Needs', `${wood} WOOD LEFT · BURN IT FOR ${wood * 40} s OF LIGHT, OR RAISE ${Math.floor(wood / 3)} MORE PALISADE`, '#ffe2a0', 6);
  }
}

function nearest(game, kinds, within) {
  let best = null, bd = within;
  for (const s of game.structures) { if (!kinds.includes(s.kind)) continue; const d = Math.hypot(s.x - game.player.x, s.y - game.player.y); if (d < bd) { bd = d; best = s; } }
  return best;
}

function handleKeys(game) {
  const inp = game.input, ui = game.ui;
  if (inp.pressed('KeyC')) { ui.craftOpen = !ui.craftOpen; ui.buildOpen = false; ui.buildKind = null; }
  if (inp.pressed('KeyB')) { ui.buildOpen = !ui.buildOpen; ui.craftOpen = false; ui.buildKind = null; }
  const digit = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => inp.pressed(`Digit${d}`));
  const pages = Math.ceil(RECIPES.length / CRAFT_PAGE);
  if (ui.craftOpen && (inp.pressed('KeyQ') || inp.pressed('Tab'))) { ui.craftPage = ((ui.craftPage || 0) + 1) % pages; sfx('craft'); }
  const ci = (ui.craftPage || 0) * CRAFT_PAGE + (digit || 0) - 1;
  if (ui.craftOpen && digit && ci < RECIPES.length) {
    const r = craft(game.pack, RECIPES[ci], !!hud.nearestHearth(game, 70));
    popText(game, game.player.x, game.player.y - 36, r.why, r.ok ? '#a9d38a' : '#ff8a70');
    if (r.ok) { game.stats.crafted++; sfx('craft'); } else sfx('deny');
  } else if (ui.buildOpen && digit && digit <= BUILD_ORDER.length) {
    const k = BUILD_ORDER[digit - 1];
    if (canAfford(game.pack, k)) { ui.buildKind = k; ui.buildOpen = false; } else { sfx('deny'); popText(game, game.player.x, game.player.y - 36, 'NOT ENOUGH', '#ff8a70'); }
  } else if (digit && digit <= 8 && !ui.craftOpen && !ui.buildOpen) game.pack.sel = digit - 1;
  if (inp.wheel && !ui.buildKind) game.pack.sel = (game.pack.sel + inp.wheel + 8) % 8;
  if (ui.buildKind) {
    if (inp.pressed('KeyR')) ui.buildTurn += Math.PI / 6;
    if (inp.rclicked || inp.pressed('Escape')) ui.buildKind = null;
    else if (inp.clicked) placeGhost(game);
  }
  if (inp.pressed('KeyF')) {
    const h = nearest(game, ['hearth'], 70);
    if (h) {
      const used = feedHearth(game.pack, h);
      if (used) { game.stats.fed++; sfx('feed'); popText(game, h.x, h.y - 40, `+${FUEL[used] || 14} s FIRE`, '#ffcf6a'); }
      else popText(game, h.x, h.y - 40, 'NO FUEL IN THE PACK', '#ff8a70');
    }
  }
  if (inp.pressed('KeyE')) useStructure(game);
}

export function ghostAngle(game, x, y) {
  const h = hud.nearestHearth(game, 260);
  const base = h ? Math.atan2(y - h.y, x - h.x) + Math.PI / 2 : 0;
  return base + game.ui.buildTurn;
}

function placeGhost(game) {
  const k = game.ui.buildKind, { x, y } = game.mouseWorld;
  if (!canAfford(game.pack, k)) { game.ui.buildKind = null; return; }
  if (!placementOk(game, k, x, y)) { sfx('deny'); popText(game, x, y - 20, 'CANNOT BUILD HERE', '#ff8a70'); return; }
  payFor(game.pack, k);
  game.structures.push(makeStructure(k, x, y, ghostAngle(game, x, y)));
  game.stats.built++;
  sfx('build');
  popText(game, x, y - 30, `${STRUCTURES[k].name.toUpperCase()} RAISED`, '#fff1c8');
  if (!canAfford(game.pack, k)) game.ui.buildKind = null;
}

function useStructure(game) {
  const s = nearest(game, ['rack', 'lantern', 'snare', 'barrel', 'brazier'], 50);
  if (!s) return;
  if (s.kind === 'rack') {
    const got = emptyRack(game.pack, s);
    if (got) { popText(game, s.x, s.y - 36, `+${got} DRY PEAT`, '#fff1c8'); sfx('pickup'); return; }
    const n = loadRack(game.pack, s);
    popText(game, s.x, s.y - 36, n ? `${n} WET PEAT HUNG TO DRY` : 'NO WET PEAT', n ? '#fff1c8' : '#ff8a70');
    if (n) sfx('build');
  } else if (s.kind === 'lantern') {
    if (fillLantern(game.pack, s)) { popText(game, s.x, s.y - 44, '+90 s TALLOW', '#ffd27a'); sfx('feed'); }
    else popText(game, s.x, s.y - 44, 'NEEDS TALLOW', '#ff8a70');
  } else if (s.kind === 'snare' || s.kind === 'barrel') {
    const r = s.kind === 'snare' ? useSnare(game.pack, s) : useBarrel(game.pack, s);
    popText(game, s.x, s.y - 34, r.text, r.ok ? '#fff1c8' : '#ff8a70'); sfx(r.ok ? 'pickup' : 'deny');
  } else if (s.kind === 'brazier') {
    if (feedBrazier(game.pack, s)) { popText(game, s.x, s.y - 40, '+90 s BRAZIER', '#ffcf6a'); sfx('feed'); }
    else popText(game, s.x, s.y - 40, 'NEEDS DRY PEAT', '#ff8a70');
  }
}

function contextHint(game) {
  const p = game.player;
  if (game.ui.buildKind) return `PLACE ${STRUCTURES[game.ui.buildKind].name.toUpperCase()} · R TURNS · RIGHT-CLICK CANCELS`;
  const h = nearest(game, ['hearth'], 70);
  if (h && h.fuel < 60) return countOf(game.pack, 'wood') + countOf(game.pack, 'drypeat') ? 'F · FEED THE FIRE BEFORE IT SHRINKS' : 'THE FIRE IS LOW AND YOUR PACK HAS NO FUEL';
  const r = nearest(game, ['rack'], 50);
  if (r) return r.dry ? 'E · TAKE DRY PEAT' : countOf(game.pack, 'peat') ? 'E · HANG WET PEAT TO DRY' : '';
  const sn = nearest(game, ['snare', 'barrel'], 50);
  if (sn && (sn.caught || sn.water >= 1)) return sn.kind === 'snare' ? 'E · TAKE THE SNARED HARE' : 'E · DRAW CLEAN WATER';
  const l = nearest(game, ['lantern'], 50);
  if (l && l.fuel <= 0) return countOf(game.pack, 'tallow') ? 'E · FILL THE LANTERN WITH TALLOW' : 'LANTERN NEEDS TALLOW: RENDER 2 FAT AT THE HEARTH';
  if (p.hunger < 30) return 'HUNGRY · SELECT FOOD AND CLICK TO EAT';
  if (p.warmth < 30) return 'COLD · GET TO THE FIRE';
  if (game.clockNow.phase === 'DUSK') return 'DUSK · GET BACK TO THE HEARTH';
  return '';
}

// ---- render --------------------------------------------------------------------------------------

const ZOOM = 1.25; // the world is drawn closer than the HUD, so the keeper and the hounds read at a glance

export function render(game) {
  g.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, 0, 0);
  g.fillStyle = '#0b0f17'; g.fillRect(0, 0, view.w, view.h);
  updateCamera(game);
  const cam = game.cam;
  const wv = { w: view.w / ZOOM, h: view.h / ZOOM };
  const sh = game.shake ? (game.fxRng() - 0.5) * game.shake : 0;
  const ox = wv.w / 2 - cam.x + sh, oy = wv.h / 2 - cam.y + (game.shake ? (game.fxRng() - 0.5) * game.shake : 0);
  if (!game.shotMode) game.mouseWorld = { x: game.input.mx / (view.s * ZOOM) - wv.w / 2 + cam.x, y: game.input.my / (view.s * ZOOM) - wv.h / 2 + cam.y };
  g.save(); g.scale(ZOOM, ZOOM);
  renderWorld(game, cam, wv, ox, oy);
  g.restore();
  drawRain(g, game.weather, view, game.time);
  drawVignette(g, game, view);
  g.save(); g.scale(ZOOM, ZOOM);
  g.save(); g.translate(ox, oy);
  if (game.mode === 'play' || game.shotMode) hud.drawCallouts(g, game);
  drawPops(g, game);
  g.restore();
  g.restore();
  renderHud(game);
  // arrows for threats still out of sight are drawn last and steer clear of the panels
  if (game.mode !== 'title') { g.save(); g.scale(ZOOM, ZOOM); hud.drawEdgeArrows(g, game, wv, cam, ZOOM); g.restore(); }
}

function renderWorld(game, cam, view, ox, oy) {
  g.save(); g.translate(ox, oy);
  drawGround(g, game.world, cam, view);
  drawIce(g, game, cam, view);
  drawTufts(g, game.world, cam, view, game.time, game.weather.wind);
  drawRime(g, game, cam, view);
  for (const d of game.drops) drawDrop(g, d, game.time);
  const ents = [];
  const vis = (x, y, m = 90) => Math.abs(x - cam.x) < view.w / 2 + m && Math.abs(y - cam.y) < view.h / 2 + m;
  for (const n of game.world.nodes) if (vis(n.x, n.y)) ents.push([n.y, () => drawNode(g, n, game.time, game.weather.wind)]);
  for (const s of game.world.stones) if (vis(s.x, s.y)) ents.push([s.y, () => drawStandingStone(g, s)]);
  for (const s of game.structures) if (vis(s.x, s.y)) ents.push([s.y, () => drawStructure(g, s, game.time)]);
  const DRAW = { hound: drawHound, hare: drawHare, wraith: drawWraith, adder: drawAdder, greenteeth: drawBeast, crow: drawBeast };
  for (const c of game.creatures) if (vis(c.x, c.y)) ents.push([c.y, () => DRAW[c.kind](g, c, game.time)]);
  ents.push([game.player.y, () => drawKeeper(g, game.player, game.pack.slots[game.pack.sel], game.time)]);
  if (game.ui.buildKind) {
    const { x, y } = game.mouseWorld, ok = placementOk(game, game.ui.buildKind, x, y);
    ents.push([y, () => drawGhost(game, x, y, ok)]);
  }
  drawBlackmuzzleLane(g, game, game.time);
  ents.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of ents) fn();
  drawParticles(g, game);
  g.restore();
  drawClouds(g, game, cam, view);
  drawFog(g, game.weather, cam, view, game.clockNow.dark);
  drawLighting(g, game, view, cam);
  if (game.clockNow.dark > 0.15) {
    g.save(); g.translate(ox, oy);
    for (const c of game.creatures) {
      if (c.kind === 'wraith') drawWraithGlow(g, c, game.time);
      else if (c.kind === 'hound') drawHoundEyes(g, c);
      else if (c.kind === 'greenteeth') drawBeastGlow(g, c, game.time);
    }
    drawBlackmuzzleLane(g, game, game.time, true);
    g.restore();
  }
}

/** The build ghost: the structure as it would stand, washed pale, with a ring and its cost. */
function drawGhost(game, x, y, ok) {
  const k = game.ui.buildKind;
  const col = ok ? '169,211,138' : '255,110,90';
  g.save();
  g.fillStyle = `rgba(${col},0.16)`; g.beginPath(); g.ellipse(x, y, 26, 11, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = `rgba(${col},0.95)`; g.lineWidth = 1.2; g.setLineDash([4, 3]);
  g.beginPath(); g.ellipse(x, y, 26, 11, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  g.filter = ok ? 'brightness(1.55) saturate(0.35)' : 'brightness(1.2) sepia(1) hue-rotate(-30deg)';
  drawStructure(g, { ...makeStructure(k, x, y, ghostAngle(game, x, y)), fuel: 0 }, game.time, true);
  g.filter = 'none';
  g.font = '700 9.5px "Barlow Condensed"'; g.textAlign = 'center';
  const label = ok ? `NEW ${STRUCTURES[k].name.toUpperCase()} · ${Object.entries(STRUCTURES[k].cost).map(([id, n]) => `${n} ${ITEMS[id].short}`).join(' + ')}` : 'CANNOT BUILD HERE';
  g.lineWidth = 3; g.strokeStyle = 'rgba(14,10,8,0.9)'; g.strokeText(label, x, y + 22);
  g.fillStyle = `rgb(${col})`; g.fillText(label, x, y + 22);
  g.restore();
}

function renderHud(game) {
  if (game.mode === 'title') { hud.drawScreen(g, game, view, 'title'); return; }
  hud.drawVitals(g, game);
  hud.drawDial(g, game, view);
  hud.drawMap(g, game, view);
  hud.drawObjectives(g, game, currentObjectives(game));
  if (!game.ui.craftOpen && !game.ui.buildOpen) hud.drawThreatBoard(g, game, view, threatAnswers(game));
  hud.drawHearthCard(g, game, view);
  if (!game.ui.craftOpen && !game.ui.buildOpen) hud.drawCraftCard(g, game, view);
  hud.drawPack(g, game, view);
  hud.drawHint(g, game, view);
  hud.drawBanner(g, game, view);
  if (game.ui.craftOpen) hud.drawCraftBoard(g, game, view);
  if (game.ui.buildOpen) hud.drawBuildBoard(g, game, view);
  hud.drawControls(g, view);
  if (game.ui.almanac) drawAlmanac(g, game, view);
  if (game.ui.chart) drawChart(g, game, view);
  if (game.mode === 'pause') hud.drawScreen(g, game, view, 'pause');
  if (game.mode === 'dead') hud.drawScreen(g, game, view, 'dead');
  if (game.mode === 'won') hud.drawScreen(g, game, view, 'won');
}

/** Follow the keeper, leaning toward the nearest threat so it enters the frame before it arrives. */
function updateCamera(game) {
  const p = game.player;
  let tx = p.x, ty = p.y;
  let best = null, bd = 420;
  for (const c of game.creatures) { if (c.dead || c.kind === 'hare') continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
  if (best) { const k = Math.min(1, (420 - bd) / 200) * 0.32; tx += (best.x - p.x) * k; ty += (best.y - p.y) * k; }
  if (game.mode === 'title') { tx = CAMP.x + Math.sin(game.time * 0.1) * 160; ty = CAMP.y - 40 + Math.cos(game.time * 0.08) * 80; }
  if (game.camBias) { tx += game.camBias.x; ty += game.camBias.y; }
  if (game.camSnap) { game.cam.x = tx; game.cam.y = ty; return; }
  game.cam.x += (tx - game.cam.x) * 0.08;
  game.cam.y += (ty - game.cam.y) * 0.08;
}

// ---- boot ----------------------------------------------------------------------------------------

async function boot() {
  try { await document.fonts.load('800 30px "Fraunces"'); await document.fonts.load('700 12px "Barlow Condensed"'); await document.fonts.ready; } catch { /* fonts are local; draw anyway */ }
  const shot = params.get('shot');
  let game = newGame(Number(params.get('seed')) || 7);
  game.input = makeInput(canvas);
  // ?clock=3.62 starts on day 3 at 62% of the day (a night), for play-testing the later nights
  if (params.get('clock')) { const c = Number(params.get('clock')); game.clock.t = (c - 1) * 300; game.lastPhase = readClock(game.clock).phase; }
  if (shot) {
    setupShot(game, shot, { step, banner });
    render(game);
    window.__shotReady = true;
    return;
  }
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const inp = game.input;
    if (game.mode === 'title' && (inp.clicked || inp.pressed('Enter'))) { game.mode = 'play'; initSound(); banner(game, 'Day 1 on the Wet Moor', 'GATHER BY DAY · THE HEARTH IS YOUR ONLY SAFE GROUND AT NIGHT', '#ffe2a0', 5); inp.clicked = false; }
    else if ((game.mode === 'dead' || game.mode === 'won') && inp.pressed('Enter')) { const input = game.input; game = newGame((game.seed * 31 + 7) % 100000); game.input = input; game.mode = 'play'; }
    else if ((inp.pressed('KeyP') || (inp.pressed('Escape') && !game.ui.buildKind && !game.ui.craftOpen && !game.ui.buildOpen)) && (game.mode === 'play' || game.mode === 'pause')) game.mode = game.mode === 'play' ? 'pause' : 'play';
    else if (inp.pressed('Escape')) { game.ui.craftOpen = false; game.ui.buildOpen = false; }
    if (inp.pressed('KeyN')) toggleMute();
    // the almanac (J) and the chart (M) pause the moor while open; the same key or Escape closes them
    if (game.mode === 'play' && inp.pressed('KeyJ')) { game.ui.almanac = !game.ui.almanac; game.ui.chart = false; }
    else if (game.mode === 'play' && inp.pressed('KeyM')) { game.ui.chart = !game.ui.chart; game.ui.almanac = false; }
    else if ((game.ui.almanac || game.ui.chart) && inp.pressed('Escape')) { game.ui.almanac = false; game.ui.chart = false; }
    step(game, dt);
    stepSound(game);
    render(game);
    inp.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
boot();
