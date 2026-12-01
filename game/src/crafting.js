// crafting.js — what can be carried and what it makes: the item book, the eight-slot pack, and the
// recipes. Every recipe spends one thing to save another: tallow lights a lantern OR binds a wound,
// boiled water quenches you OR steeps bilberry tea that warms you too, and hide from hares and
// hounds sews into a cloak that keeps out the night air and the rain.

export const ITEMS = {
  wood: { name: 'Birch', short: 'WOOD', stack: 20, note: 'Burns 40 s · builds walls' },
  stone: { name: 'Stone', short: 'STONE', stack: 20, note: 'Hearths, axes, traps' },
  peat: { name: 'Wet peat', short: 'PEAT', stack: 20, note: 'Smoulders. Dry it on a rack' },
  drypeat: { name: 'Dry peat', short: 'DRY PEAT', stack: 20, note: 'Burns 120 s, three logs' },
  reed: { name: 'Reed', short: 'REED', stack: 20, note: 'Torches, racks, binding' },
  berries: { name: 'Bilberries', short: 'BERRY', stack: 20, food: 9, note: 'Eat: hunger +9' },
  meat: { name: 'Raw hare', short: 'RAW', stack: 10, food: 12, harm: 6, note: 'Eat raw: +12, sickens' },
  cooked: { name: 'Roast hare', short: 'ROAST', stack: 10, food: 38, note: 'Eat: hunger +38' },
  fat: { name: 'Hare fat', short: 'FAT', stack: 10, note: 'Render at the hearth' },
  tallow: { name: 'Tallow', short: 'TALLOW', stack: 10, note: 'Lantern 90 s or bandage' },
  axe: { name: 'Stone axe', short: 'AXE', stack: 1, tool: true, dmg: 14, chop: 2, note: 'Chops twice as fast' },
  spear: { name: 'Ash spear', short: 'SPEAR', stack: 1, tool: true, dmg: 26, reach: 1.45, note: 'Long reach, 26 dmg' },
  torch: { name: 'Torch', short: 'TORCH', stack: 1, tool: true, dmg: 10, burn: 75, light: 120, note: 'Hounds keep back' },
  bandage: { name: 'Bandage', short: 'BANDAGE', stack: 5, heal: 32, note: 'Use: health +32' },
  bogwater: { name: 'Bog water', short: 'BOG WATER', stack: 5, drink: 26, harm: 4, note: 'Drink raw: +26, sickens' },
  water: { name: 'Boiled water', short: 'BOILED', stack: 5, drink: 40, note: 'Drink: thirst +40' },
  hide: { name: 'Hide', short: 'HIDE', stack: 10, note: 'From hares and hounds · cloaks' },
  cloak: { name: 'Hide cloak', short: 'CLOAK', stack: 1, tool: true, note: 'In the pack: night and rain chill −40%' },
  tea: { name: 'Bilberry tea', short: 'TEA', stack: 5, drink: 30, warm: 25, note: 'Drink: thirst +30, warmth +25' },
  stew: { name: 'Hare stew', short: 'STEW', stack: 5, food: 46, drink: 10, warm: 15, note: 'Eat: hunger +46, warmth +15' },
  cake: { name: 'Bilberry cake', short: 'CAKE', stack: 6, food: 30, note: 'Eat: hunger +30' },
  salve: { name: 'Bog salve', short: 'SALVE', stack: 5, heal: 14, note: 'Use: health +14' },
  hotstone: { name: 'Hearth stone', short: 'HOT STONE', stack: 3, warm: 35, note: 'Hold it close: warmth +35' },
  broth: { name: 'Hide broth', short: 'BROTH', stack: 5, food: 20, drink: 16, warm: 10, note: 'Hunger +20, thirst +16' },
  crush: { name: 'Bilberry crush', short: 'CRUSH', stack: 5, drink: 30, food: 6, harm: 2, note: 'Thirst +30, a little sour' },
  brick: { name: 'Peat brick', short: 'BRICK', stack: 10, note: 'Burns 70 s · no rack needed' },
  bundle: { name: 'Tallow bundle', short: 'BUNDLE', stack: 5, note: 'Burns 150 s · costs a lantern' },
  hspear: { name: 'Hardened spear', short: 'HARD SPEAR', stack: 1, tool: true, dmg: 34, reach: 1.5, note: 'Fire-hard, 34 dmg' },
  maul: { name: 'Tor maul', short: 'MAUL', stack: 1, tool: true, dmg: 38, reach: 0.95, note: 'Short and heavy, 38 dmg' },
  wrap: { name: 'Hide wrap', short: 'WRAP', stack: 3, heal: 10, warm: 20, note: 'Use: health +10, warmth +20' },
};

export const RECIPES = [
  { id: 'axe', out: 'axe', n: 1, cost: { wood: 2, stone: 2 }, why: 'chop 2x' },
  { id: 'spear', out: 'spear', n: 1, cost: { wood: 3, stone: 1 }, why: 'reach + 26 dmg' },
  { id: 'torch', out: 'torch', n: 1, cost: { wood: 1, reed: 1 }, why: 'carried light 75 s' },
  { id: 'cook', out: 'cooked', n: 1, cost: { meat: 1 }, hearth: true, why: '+38 hunger, not +12' },
  { id: 'boil', out: 'water', n: 1, cost: { bogwater: 1 }, hearth: true, why: '+40 thirst, no fever' },
  { id: 'tallow', out: 'tallow', n: 1, cost: { fat: 2 }, hearth: true, why: 'lantern fuel' },
  { id: 'bandage', out: 'bandage', n: 1, cost: { reed: 2, tallow: 1 }, why: 'health +32' },
  { id: 'cloak', out: 'cloak', n: 1, cost: { hide: 3, reed: 1 }, hearth: true, why: 'cold bites 40% less' },
  { id: 'tea', out: 'tea', n: 1, cost: { berries: 2, water: 1 }, hearth: true, why: '+25 warmth too' },
  { id: 'stew', out: 'stew', n: 1, cost: { meat: 1, water: 1 }, hearth: true, why: '+46 food, +15 warm' },
  { id: 'cake', out: 'cake', n: 2, cost: { berries: 3, fat: 1 }, hearth: true, why: 'two, from fat' },
  { id: 'salve', out: 'salve', n: 1, cost: { reed: 1, berries: 2 }, why: '+14 health' },
  { id: 'hotstone', out: 'hotstone', n: 1, cost: { stone: 1 }, hearth: true, why: '+35 warmth, carried' },
  { id: 'broth', out: 'broth', n: 1, cost: { hide: 1, water: 1 }, hearth: true, why: 'eat the hide' },
  { id: 'crush', out: 'crush', n: 1, cost: { berries: 2, bogwater: 1 }, why: 'drink, no fire' },
  { id: 'brick', out: 'brick', n: 1, cost: { peat: 2, reed: 1 }, why: '70 s, no rack' },
  { id: 'bundle', out: 'bundle', n: 1, cost: { wood: 2, tallow: 1 }, why: '150 s of fire' },
  { id: 'hspear', out: 'hspear', n: 1, cost: { spear: 1, tallow: 1 }, hearth: true, why: '34 dmg, reach 1.5' },
  { id: 'maul', out: 'maul', n: 1, cost: { stone: 3, wood: 2 }, why: '38 dmg, short' },
  { id: 'wrap', out: 'wrap', n: 1, cost: { hide: 1, reed: 1 }, why: '+10 health, +20 warm' },
];

export const CRAFT_PAGE = 9;

export const PACK_SLOTS = 8;

export function makePack() {
  return { slots: Array.from({ length: PACK_SLOTS }, () => null), sel: 0 };
}

export function countOf(pack, id) {
  return pack.slots.reduce((n, s) => n + (s && s.id === id ? s.n : 0), 0);
}

/** Put n of an item into the pack; returns how many did not fit. */
export function addItem(pack, id, n = 1, extra = {}) {
  const def = ITEMS[id];
  let left = n;
  for (const s of pack.slots) {
    if (left <= 0) break;
    if (s && s.id === id && s.n < def.stack) { const k = Math.min(left, def.stack - s.n); s.n += k; left -= k; }
  }
  for (let i = 0; i < pack.slots.length && left > 0; i++) {
    if (!pack.slots[i]) { const k = Math.min(left, def.stack); pack.slots[i] = { id, n: k, ...extra }; left -= k; }
  }
  return left;
}

export function takeItem(pack, id, n = 1) {
  if (countOf(pack, id) < n) return false;
  let left = n;
  for (let i = pack.slots.length - 1; i >= 0 && left > 0; i--) {
    const s = pack.slots[i];
    if (s && s.id === id) { const k = Math.min(left, s.n); s.n -= k; left -= k; if (s.n <= 0) pack.slots[i] = null; }
  }
  return true;
}

export function selected(pack) {
  return pack.slots[pack.sel];
}

export function canCraft(pack, recipe, nearHearth) {
  if (recipe.hearth && !nearHearth) return false;
  return Object.entries(recipe.cost).every(([id, n]) => countOf(pack, id) >= n);
}

/** Spend the recipe's cost and add its output; refuses when the pack has no room for it. */
export function craft(pack, recipe, nearHearth) {
  if (!canCraft(pack, recipe, nearHearth)) return { ok: false, why: recipe.hearth && !nearHearth ? 'NEEDS THE HEARTH' : 'MISSING ' + missingList(pack, recipe.cost) };
  const before = pack.slots.map((s) => (s ? { ...s } : null));
  for (const [id, n] of Object.entries(recipe.cost)) takeItem(pack, id, n);
  const extra = recipe.out === 'torch' ? { burn: ITEMS.torch.burn } : {};
  if (addItem(pack, recipe.out, recipe.n, extra) > 0) { pack.slots = before; return { ok: false, why: 'PACK FULL' }; }
  return { ok: true, why: `${ITEMS[recipe.out].name.toUpperCase()} MADE` };
}

export function missingList(pack, cost) {
  return Object.entries(cost)
    .filter(([id, n]) => countOf(pack, id) < n)
    .map(([id, n]) => `${n - countOf(pack, id)} ${ITEMS[id].short}`)
    .join(' + ');
}

export function costText(cost) {
  return Object.entries(cost).map(([id, n]) => `${n} ${ITEMS[id].short}`).join(' + ');
}
