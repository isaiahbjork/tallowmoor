// objectives.js — what the moor asks of the keeper today and tonight: a short checklist that changes
// with the hour (bank fuel and raise the ring by day; keep the fire, hold the walls, stay warm by night),
// and the bestiary of answers: each threat abroad with what stops it and whether the keeper has it ready.

import { countOf } from './crafting.js';
import { FUEL } from './building.js';

function fuelBanked(game) {
  const p = game.pack;
  const inPack = countOf(p, 'wood') * FUEL.wood + countOf(p, 'drypeat') * FUEL.drypeat + countOf(p, 'peat') * FUEL.peat;
  const inFire = game.structures.filter((s) => s.kind === 'hearth').reduce((n, s) => n + s.fuel, 0);
  return Math.round(inPack + inFire);
}

/** The checklist for this moment of the day: [{ text, done, progress }]. */
export function currentObjectives(game) {
  const c = game.clockNow, p = game.player;
  const walls = game.structures.filter((s) => s.kind === 'palisade');
  const wallTarget = Math.min(10, 2 + c.day * 2);
  const rack = game.structures.find((s) => s.kind === 'rack');
  if (c.isNight) {
    const hearth = game.structures.find((s) => s.kind === 'hearth');
    const nightLeft = Math.ceil(c.secsToNext);
    const fireLasts = hearth ? Math.floor(hearth.fuel / (1 + game.weather.rain * 0.6)) : 0;
    const standing = walls.filter((w) => w.hp > w.max * 0.5).length;
    return {
      title: `Tonight · Night ${c.day}`,
      items: [
        { text: `Keep the fire past dawn`, note: `${fireLasts} s of ${nightLeft} s`, done: fireLasts >= nightLeft },
        { text: `Hold the ring`, note: `${standing}/${walls.length} walls whole`, done: walls.length > 0 && standing === walls.length },
        { text: `Stay warm`, note: `warmth ${Math.round(p.warmth)}`, done: p.warmth >= 30 },
        { text: `Drive off the hounds`, note: `${game.stats.hounds} down`, done: game.stats.hounds >= c.day },
      ],
    };
  }
  const banked = fuelBanked(game);
  const fuelTarget = 180 + c.day * 60;
  return {
    title: c.phase === 'DUSK' ? `Before nightfall · Day ${c.day}` : `Today · Day ${c.day}`,
    items: [
      { text: `Bank fuel for the night`, note: `${banked}/${fuelTarget} s`, done: banked >= fuelTarget },
      { text: `Raise the ring`, note: `${walls.length}/${wallTarget} walls`, done: walls.length >= wallTarget },
      rack ? { text: `Dry peat on the rack`, note: `${rack.dry} dry · ${rack.wet} wet`, done: rack.dry >= 2 } : { text: `Build a peat rack`, note: '3 wood + 2 reed', done: false },
      { text: `Eat before dark`, note: `hunger ${Math.round(p.hunger)}`, done: p.hunger >= 50 },
    ],
  };
}

/** Each threat the moor holds, what stops it, and whether that answer is in hand. */
export function threatAnswers(game) {
  const abroad = (k) => game.creatures.filter((c) => c.kind === k && !c.dead).length;
  const torch = countOf(game.pack, 'torch') > 0;
  const spear = countOf(game.pack, 'spear') + countOf(game.pack, 'hspear') > 0;
  const walls = game.structures.filter((s) => s.kind === 'palisade').length;
  const stakes = game.structures.filter((s) => s.kind === 'stakes').length;
  const hearth = game.structures.find((s) => s.kind === 'hearth');
  const alpha = game.creatures.filter((c) => c.alpha && !c.dead).length;
  const rows = [
    { kind: 'alpha', name: 'OLD BLACKMUZZLE', n: alpha, answer: 'charges in a line', kit: [['ROLL ASIDE', game.player.stamina >= 24], ['LURE TO A WALL', walls > 0], ['STAKES', stakes > 0]] },
    { kind: 'hound', name: 'MOORHOUND', n: abroad('hound') - alpha, answer: 'fears light', kit: [['TORCH', torch], [`${walls} WALLS`, walls > 0], [`${stakes} STAKES`, stakes > 0]] },
    { kind: 'wraith', name: 'WRAITH', n: abroad('wraith'), answer: 'drinks fire', kit: [['TORCH ×3 DMG', torch], ['FED FIRE', !!hearth && hearth.fuel > 60]] },
    { kind: 'adder', name: 'BOG ADDER', n: abroad('adder'), answer: 'bites, poisons', kit: [['SPEAR REACH', spear], ['ROLL CLEAR', game.player.stamina >= 24]] },
    { kind: 'greenteeth', name: 'GREENTEETH', n: abroad('greenteeth'), answer: 'drags you under', kit: [['ROLL FREE', game.player.stamina >= 24], ['TORCH SINKS HER', torch]] },
    { kind: 'crow', name: 'BOG CROWS', n: abroad('crow'), answer: 'steal your peat', kit: [['LIT LANTERN', game.structures.some((s) => s.kind === 'lantern' && s.fuel > 0)], ['SCARE THEM', true]] },
  ];
  const c = game.clockNow;
  // the board keeps to what is abroad, plus the night's regulars once it is dark; at most four rows fit
  return rows.filter((r) => r.n > 0 || (c.isNight && (r.kind === 'hound' || r.kind === 'wraith')) || (!c.isNight && r.kind === 'adder')).slice(0, 4);
}
