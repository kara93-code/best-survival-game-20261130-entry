// Emberfall Isle — every tuning number, mission and recipe in one place.
// The island is a fixed 1280x720 field; the renderer scales it to the window,
// so no rule below depends on the screen size.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const DAY_SECONDS = 100;
export const DAY_LENGTH = 60;
export const NIGHT_LENGTH = 40;
export const TOTAL_DAYS = 5;
export const RESCUE_DAY = 6;

export const PLAYER = {
  radius: 20,
  walkSpeed: 210,
  sprintSpeed: 310,
  sprintStamina: 22,
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerPerSecond: 0.55,
  starvePerSecond: 2.2,
  attackRange: 78,
  attackDamage: 12,
  attackCooldown: 0.42,
};

export const WOLF = {
  radius: 18,
  speed: 132,
  nightSpeed: 168,
  health: 34,
  damage: 9,
  attackCooldown: 0.9,
  spawnNight: 3,
  spawnStorm: 4,
};

// Five days, five different jobs. Each day names its own goal, its own
// mechanic and its own reward, so no day repeats the last one.
export const MISSIONS = [
  { day: 1, title: 'Light the campfire', detail: 'Gather 5 wood + 3 stone, craft the campfire', reward: 'Warmth: night no longer drains health' },
  { day: 2, title: 'Build the shelter', detail: 'Gather 8 wood + 4 stone, raise the shelter', reward: 'Rest: shelter restores 20 health a day' },
  { day: 3, title: 'Forge the spear', detail: 'Craft a spear, drive off 2 ember wolves', reward: 'Spear: attack damage x2, reach +26' },
  { day: 4, title: 'Raise the signal pyre', detail: 'Gather 10 wood + 5 ember, build the pyre', reward: 'The rescue boat can see Emberfall' },
  { day: 5, title: 'Survive the storm night', detail: 'Hold the shore through rain, lightning and wolves', reward: 'Dawn brings the rescue boat' },
];

// Four crafts. Each one opens a gather or a fight the player could not do before.
export const CRAFTS = {
  axe: { key: '1', name: 'Axe', wood: 3, stone: 2, ember: 0, text: 'Gather x2' },
  campfire: { key: '2', name: 'Campfire', wood: 5, stone: 3, ember: 0, text: 'Light + cook' },
  shelter: { key: '3', name: 'Shelter', wood: 8, stone: 4, ember: 0, text: 'Rest +20 HP' },
  spear: { key: '4', name: 'Spear', wood: 4, stone: 0, ember: 2, text: 'Damage x2' },
  pyre: { key: '5', name: 'Signal Pyre', wood: 10, stone: 0, ember: 5, text: 'Call the boat' },
};

// Four upgrades. Each one spends resources for a better tool — the next
// unlock after the craft that made it, so progression never stalls after
// the five crafts are done. Axe II needs the axe, Spear II needs the spear.
export const UPGRADES = {
  axe2: { key: '6', name: 'Axe II', wood: 8, stone: 4, ember: 0, berry: 0, fish: 0, text: 'Gather +1 wood' },
  spear2: { key: '7', name: 'Spear II', wood: 6, stone: 0, ember: 6, berry: 0, fish: 0, text: 'Damage x3' },
  lantern: { key: '8', name: 'Lantern', wood: 4, stone: 0, ember: 4, berry: 0, fish: 0, text: 'Night light x2' },
  boots: { key: '9', name: 'Boots', wood: 0, stone: 6, ember: 0, berry: 4, fish: 0, text: 'Move +25%' },
};

// Where each resource lives. Ember only on the volcano slope, fish only on
// the beach, berries only in the forest — zones are mechanical, not just
// visual. Wood and stone grow everywhere.
export const ZONE_HINTS = 'EMBER: volcano • FISH: beach • BERRY: forest';

export const NODES = {
  tree: { kind: 'tree', gives: 'wood', amount: 2, respawn: 18 },
  rock: { kind: 'rock', gives: 'stone', amount: 2, respawn: 22 },
  berry: { kind: 'berry', gives: 'berry', amount: 3, respawn: 14 },
  fish: { kind: 'fish', gives: 'fish', amount: 2, respawn: 20 },
  ember: { kind: 'ember', gives: 'ember', amount: 1, respawn: 26 },
};

export const PALETTE = {
  daySkyTop: '#7ec8f2', daySkyLow: '#ffe9a8',
  duskSkyTop: '#5a3d7a', duskSkyLow: '#ff9a5c',
  nightSkyTop: '#0b1026', nightSkyLow: '#1d2b52',
  stormSkyTop: '#161a2b', stormSkyLow: '#3a3049',
  dawnSkyTop: '#ff9a6b', dawnSkyLow: '#ffe9a8',
  sea: '#1d6f8e', seaLight: '#4fb3d1', sand: '#e8d29a', sandDark: '#c9ad6d',
  grass: '#5da24a', grassDark: '#3e7a35', forest: '#2f6b2e',
  wood: '#8a5a2e', stone: '#8d97a3', berry: '#e84a6f', ember: '#ff7a2f',
  hudBack: 'rgba(12,16,28,0.78)', hudLine: '#ffd23e',
  text: '#fff8e6', muted: '#d8e2f0', danger: '#ff5a4a', good: '#7ee081',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberfall-isle.best';
export const FEATS = [
  'First Flame', 'Roof Over Head', 'Wolf Bane', 'Beacon Lit', 'Storm Rider', 'Rescued',
];
