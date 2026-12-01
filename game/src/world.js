// Emberfall Isle — the simulation. One state object, fixed 1/60 s steps.
// Gathering feeds crafting, crafting answers danger, and the day-night
// rhythm changes what is safe: wolves hunt at night, the storm hunts on Day 5.
import { CRAFTS, DAY_LENGTH, DAY_SECONDS, FEATS, MISSIONS, NODES, PLAYER, RESCUE_DAY, TOTAL_DAYS, UPGRADES, WOLF } from './config.js';
import { range } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_CRAFT = 8;
export const EVENT_GATHER = 16;
export const EVENT_MISSION = 32;

const NODE_SPOTS = [
  ['tree', 150, 300], ['tree', 210, 520], ['tree', 330, 180], ['tree', 520, 560],
  ['tree', 700, 180], ['tree', 880, 520], ['tree', 1050, 300], ['tree', 1150, 540],
  ['rock', 280, 380], ['rock', 470, 250], ['rock', 760, 480], ['rock', 980, 200], ['rock', 1120, 380],
  // Berries grow only in the forest cluster (left, x 80–340, y 200–460).
  ['berry', 140, 300], ['berry', 220, 380], ['berry', 260, 260], ['berry', 120, 420], ['berry', 300, 350],
  // Fish live only on the beach (the shore, y 640–660).
  ['fish', 90, 640], ['fish', 1180, 650], ['fish', 640, 660],
  // Ember glows only on the volcano slope (x 560–760, y 280–380).
  ['ember', 580, 330], ['ember', 700, 300], ['ember', 730, 350],
];

export function createWorld(random) {
  const state = {
    day: 1, clock: 0, time: 0,
    health: 100, hunger: 82, stamina: 100,
    score: 0, feats: [],
    inventory: { wood: 0, stone: 0, berry: 2, fish: 0, ember: 0 },
    owned: { axe: false, spear: false, torch: false },
    upgrades: { axe2: false, spear2: false, lantern: false, boots: false },
    built: { campfire: false, shelter: false, pyre: false },
    wolvesDriven: 0, gathered: 0, crafted: 0,
    missionDone: [false, false, false, false, false],
    missionIndex: 0, storm: false, rescued: false, over: false,
    player: { x: 640, y: 420, vx: 0, vy: 0, facing: 1, swing: 0, hurt: 0, moving: false },
    dog: { x: 600, y: 450, warn: false },
    nodes: [], wolves: [], floats: [], rain: [],
    message: '', messageTime: 0,
  };

  function freshNodes() {
    state.nodes = NODE_SPOTS.map(([kind, x, y]) => ({
      kind, x, y, active: true, timer: 0, amount: NODES[kind].amount,
    }));
  }

  function spawnWolf(night) {
    const edge = Math.floor(random() * 4);
    const x = edge === 0 ? 60 : edge === 1 ? 1220 : range(random, 120, 1160);
    const y = edge === 2 ? 130 : edge === 3 ? 660 : range(random, 180, 620);
    state.wolves.push({ x, y, health: WOLF.health, cooldown: 0, hitFlash: 0, night });
  }

  function nightNow() {
    return state.clock >= DAY_LENGTH;
  }

  function isStorm() {
    return state.day === TOTAL_DAYS && state.clock >= DAY_LENGTH * 0.5;
  }

  function say(text) {
    state.message = text;
    state.messageTime = 3;
  }

  function addFeat(name) {
    if (!state.feats.includes(name)) {
      state.feats.push(name);
      state.score += 50;
    }
  }

  function checkMissions() {
    const done = state.missionDone;
    if (!done[0] && state.built.campfire) { done[0] = true; addFeat(FEATS[0]); say('Mission done: the campfire burns!'); }
    if (!done[1] && state.built.shelter) { done[1] = true; addFeat(FEATS[1]); say('Mission done: shelter stands!'); }
    if (!done[2] && state.owned.spear && state.wolvesDriven >= 2) { done[2] = true; addFeat(FEATS[2]); say('Mission done: two wolves driven off!'); }
    if (!done[3] && state.built.pyre) { done[3] = true; addFeat(FEATS[3]); say('Mission done: the pyre is lit!'); }
    if (!done[4] && state.day === TOTAL_DAYS && nightNow()) { done[4] = true; addFeat(FEATS[4]); }
    const next = done.findIndex((value) => !value);
    state.missionIndex = next === -1 ? 4 : next;
  }

  function gatherNear() {
    const p = state.player;
    let best = null;
    let bestDist = 64;
    for (const node of state.nodes) {
      if (!node.active) continue;
      const dx = node.x - p.x;
      const dy = node.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) { bestDist = dist; best = node; }
    }
    if (!best) return 0;
    const mult = state.owned.axe ? 2 : 1;
    // Axe II: +1 wood on every tree hit, before the axe multiplier.
    const bonus = best.kind === 'tree' && state.upgrades.axe2 ? 1 : 0;
    const got = (best.amount + bonus) * mult;
    const gives = NODES[best.kind].gives;
    state.inventory[gives] += got;
    state.gathered += got;
    state.score += got * 2;
    best.active = false;
    best.timer = NODES[best.kind].respawn;
    state.floats.push({ x: best.x, y: best.y - 20, text: `+${got} ${gives}`, time: 1.2 });
    return EVENT_GATHER;
  }

  function craft(id) {
    const recipe = CRAFTS[id];
    if (!recipe) return 0;
    if (id === 'axe' && state.owned.axe) { say('Axe already forged.'); return 0; }
    if (id === 'spear' && state.owned.spear) { say('Spear already forged.'); return 0; }
    if (id === 'campfire' && state.built.campfire) { say('Campfire already burning.'); return 0; }
    if (id === 'shelter' && state.built.shelter) { say('Shelter already built.'); return 0; }
    if (id === 'pyre' && state.built.pyre) { say('Pyre already lit.'); return 0; }
    const inv = state.inventory;
    if (inv.wood < recipe.wood || inv.stone < recipe.stone || inv.ember < recipe.ember) {
      say(`Need ${recipe.wood} wood, ${recipe.stone} stone, ${recipe.ember} ember for ${recipe.name}.`);
      return 0;
    }
    inv.wood -= recipe.wood; inv.stone -= recipe.stone; inv.ember -= recipe.ember;
    state.crafted += 1;
    state.score += 30;
    if (id === 'axe') state.owned.axe = true;
    if (id === 'spear') state.owned.spear = true;
    if (id === 'campfire') { state.built.campfire = true; state.player.x = 640; }
    if (id === 'shelter') state.built.shelter = true;
    if (id === 'pyre') state.built.pyre = true;
    say(`${recipe.name} ready — ${recipe.text}.`);
    checkMissions();
    return EVENT_CRAFT;
  }

  function upgrade(id) {
    const up = UPGRADES[id];
    if (!up) return 0;
    if (state.upgrades[id]) { say(`${up.name} already owned.`); return 0; }
    if (id === 'axe2' && !state.owned.axe) { say('Forge the axe first (key 1).'); return 0; }
    if (id === 'spear2' && !state.owned.spear) { say('Forge the spear first (key 4).'); return 0; }
    const inv = state.inventory;
    if (inv.wood < up.wood || inv.stone < up.stone || inv.ember < up.ember || inv.berry < up.berry || inv.fish < up.fish) {
      say(`Need ${up.wood} wood, ${up.stone} stone, ${up.ember} ember, ${up.berry} berry, ${up.fish} fish for ${up.name}.`);
      return 0;
    }
    inv.wood -= up.wood; inv.stone -= up.stone; inv.ember -= up.ember; inv.berry -= up.berry; inv.fish -= up.fish;
    state.upgrades[id] = true;
    state.crafted += 1;
    state.score += 40;
    say(`${up.name} ready — ${up.text}.`);
    return EVENT_CRAFT;
  }

  function eat() {
    if (state.inventory.berry > 0) {
      state.inventory.berry -= 1;
      state.hunger = Math.min(100, state.hunger + 34);
      state.health = Math.min(100, state.health + 6);
      say('Ate a berry. Hunger +34.');
      return true;
    }
    if (state.inventory.fish > 0) {
      state.inventory.fish -= 1;
      state.hunger = Math.min(100, state.hunger + 48);
      state.health = Math.min(100, state.health + 10);
      say('Ate grilled fish. Hunger +48.');
      return true;
    }
    say('Nothing to eat — gather berries or fish.');
    return false;
  }

  function attack() {
    const p = state.player;
    if (p.swing > 0) return 0;
    p.swing = 0.28;
    let events = 0;
    const reach = PLAYER.attackRange + (state.upgrades.spear2 ? 40 : state.owned.spear ? 26 : 0);
    const damage = PLAYER.attackDamage * (state.upgrades.spear2 ? 3 : state.owned.spear ? 2 : 1);
    for (const wolf of state.wolves) {
      const dist = Math.hypot(wolf.x - p.x, wolf.y - p.y);
      if (dist < reach + WOLF.radius) {
        wolf.health -= damage;
        wolf.hitFlash = 0.18;
        const push = 90;
        wolf.x += ((wolf.x - p.x) / (dist || 1)) * push;
        wolf.y += ((wolf.y - p.y) / (dist || 1)) * push;
        if (wolf.health <= 0) {
          state.wolvesDriven += 1;
          state.score += 40;
          say('Wolf driven off! +40');
          checkMissions();
        }
        events |= EVENT_HIT;
      }
    }
    return events;
  }

  function step(dt, move, sprint, actions) {
    if (state.over || state.rescued) return 0;
    let events = 0;
    state.time += dt;
    state.clock += dt;
    if (state.clock >= DAY_SECONDS) {
      state.clock = 0;
      state.day += 1;
      if (state.day === RESCUE_DAY) {
        if (state.built.pyre) {
          state.rescued = true;
          // Reaching this dawn means day 5's storm night was survived:
          // mission 5 completes here, because the rollover below — the
          // only other place checkMissions runs — never executes on the
          // win path. Without this, a winning run ended 4/5 missions
          // and 5/6 feats, missing 'Storm Rider' (found by FINAL QA).
          state.missionDone[4] = true;
          addFeat(FEATS[4]);
          addFeat(FEATS[5]);
          state.score += 200;
          return EVENT_WIN;
        }
        state.day = TOTAL_DAYS;
        state.clock = DAY_LENGTH;
        say('No pyre lit — the boat passed Emberfall by.');
      } else if (state.built.shelter) {
        state.health = Math.min(100, state.health + 20);
        say(`Day ${state.day} dawns. Shelter rest: +20 health.`);
      } else {
        say(`Day ${state.day} dawns.`);
      }
      checkMissions();
    }
    state.storm = isStorm();
    const night = nightNow();
    // Hunger is the slow clock: eat, or health starts to fall.
    state.hunger = Math.max(0, state.hunger - PLAYER.hungerPerSecond * dt);
    if (state.hunger <= 0) state.health -= PLAYER.starvePerSecond * dt;
    if (night && !state.built.campfire) state.health -= 0.8 * dt;
    if (state.messageTime > 0) state.messageTime -= dt;

    const p = state.player;
    // Boots: +25% move speed, walk and sprint alike.
    const speed = (sprint && state.stamina > 0 ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (state.upgrades.boots ? 1.25 : 1);
    if (sprint && (move.x !== 0 || move.y !== 0)) state.stamina = Math.max(0, state.stamina - PLAYER.sprintStamina * dt);
    else state.stamina = Math.min(100, state.stamina + 14 * dt);
    p.x = Math.max(48, Math.min(1232, p.x + move.x * speed * dt));
    p.y = Math.max(120, Math.min(680, p.y + move.y * speed * dt));
    p.moving = move.x !== 0 || move.y !== 0;
    if (move.x !== 0) p.facing = move.x > 0 ? 1 : -1;
    if (p.swing > 0) p.swing -= dt;
    if (p.hurt > 0) p.hurt -= dt;

    // The dog follows, and warns when a wolf closes in.
    const dog = state.dog;
    dog.x += (p.x - 34 * p.facing - dog.x) * Math.min(1, dt * 4);
    dog.y += (p.y + 26 - dog.y) * Math.min(1, dt * 4);
    dog.warn = state.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 190);

    if (actions.gather) events |= gatherNear();
    if (actions.craft) events |= craft(actions.craft);
    if (actions.upgrade) events |= upgrade(actions.upgrade);
    if (actions.eat) eat();
    if (actions.attack) events |= attack();

    for (const node of state.nodes) {
      if (!node.active) {
        node.timer -= dt;
        if (node.timer <= 0) node.active = true;
      }
    }
    for (const float of state.floats) { float.y -= 22 * dt; float.time -= dt; }
    state.floats = state.floats.filter((f) => f.time > 0);

    // Night spawns wolves; the storm night spawns more, faster.
    const want = night ? (state.storm ? WOLF.spawnStorm : WOLF.spawnNight) : 0;
    if (state.wolves.length < want && random() < dt * 0.5) spawnWolf(night);
    for (const wolf of state.wolves) {
      const dist = Math.hypot(p.x - wolf.x, p.y - wolf.y);
      const wSpeed = (night ? WOLF.nightSpeed : WOLF.speed) * (state.storm ? 1.15 : 1);
      if (dist > 46) {
        wolf.x += ((p.x - wolf.x) / dist) * wSpeed * dt;
        wolf.y += ((p.y - wolf.y) / dist) * wSpeed * dt;
      } else if (wolf.cooldown <= 0) {
        state.health -= WOLF.damage;
        p.hurt = 0.5;
        wolf.cooldown = WOLF.attackCooldown;
        events |= EVENT_HIT;
        say('An ember wolf bit Mara! -9 health.');
      }
      if (wolf.cooldown > 0) wolf.cooldown -= dt;
      if (wolf.hitFlash > 0) wolf.hitFlash -= dt;
    }
    state.wolves = state.wolves.filter((w) => w.health > 0);
    if (state.storm) {
      if (state.rain.length < 90 && random() < 0.6) {
        state.rain.push({ x: range(random, 0, 1280), y: -10, speed: range(random, 420, 640) });
      }
    } else state.rain = [];
    for (const drop of state.rain) { drop.y += drop.speed * dt; drop.x -= 60 * dt; }
    state.rain = state.rain.filter((d) => d.y < 730);

    if (state.health <= 0) {
      state.health = 0;
      state.over = true;
      return events | EVENT_OVER;
    }
    return events;
  }

  function reset() {
    state.day = 1; state.clock = 0; state.time = 0;
    state.health = 100; state.hunger = 82; state.stamina = 100;
    state.score = 0; state.feats = [];
    state.inventory = { wood: 0, stone: 0, berry: 2, fish: 0, ember: 0 };
    state.owned = { axe: false, spear: false, torch: false };
    state.upgrades = { axe2: false, spear2: false, lantern: false, boots: false };
    state.built = { campfire: false, shelter: false, pyre: false };
    state.wolvesDriven = 0; state.gathered = 0; state.crafted = 0;
    state.missionDone = [false, false, false, false, false];
    state.missionIndex = 0; state.storm = false; state.rescued = false; state.over = false;
    state.player = { x: 640, y: 420, vx: 0, vy: 0, facing: 1, swing: 0, hurt: 0, moving: false };
    state.dog = { x: 600, y: 450, warn: false };
    state.wolves = []; state.floats = []; state.rain = [];
    state.message = ''; state.messageTime = 0;
    freshNodes();
    checkMissions();
  }

  freshNodes();
  return {
    state, reset, step, craft, upgrade, eat, attack, gatherNear, checkMissions, nightNow, isStorm, say,
    mission: () => MISSIONS[state.missionIndex],
  };
}
