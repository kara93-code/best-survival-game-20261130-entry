// The screenshot scenes behind ?shot=day|night|storm|dawn. Each one builds a
// real state from the same rules the game plays by — no hand-drawn mock:
// inventory, built structures, wolves and missions are set through the
// world's own fields, then the renderer paints exactly what a player sees.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

function stageDay(world) {
  const s = world.state;
  world.reset();
  s.day = 1; s.clock = 18;
  s.inventory = { wood: 7, stone: 5, berry: 4, fish: 1, ember: 1 };
  s.gathered = 18; s.score = 96;
  s.built.campfire = true;
  s.player.x = 560; s.player.y = 470;
  s.wolves.push({ x: 1080, y: 300, health: 34, cooldown: 0, hitFlash: 0, night: false });
  s.message = 'Campfire lit — Day 1 mission done!';
  s.messageTime = 3;
  world.checkMissions();
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageNight(world) {
  const s = world.state;
  world.reset();
  s.day = 3; s.clock = 78;
  s.health = 74; s.hunger = 46;
  s.inventory = { wood: 9, stone: 6, berry: 2, fish: 2, ember: 4 };
  s.gathered = 42; s.crafted = 3; s.score = 312; s.wolvesDriven = 2;
  s.owned.axe = true; s.owned.spear = true;
  s.built.campfire = true; s.built.shelter = true;
  s.missionDone = [true, true, true, false, false];
  s.feats = ['First Flame', 'Roof Over Head', 'Wolf Bane'];
  s.player.x = 620; s.player.y = 460; s.player.swing = 0.2;
  s.wolves.push(
    { x: 480, y: 380, health: 22, cooldown: 0, hitFlash: 0.12, night: true },
    { x: 860, y: 300, health: 34, cooldown: 0, hitFlash: 0, night: true },
    { x: 1020, y: 520, health: 34, cooldown: 0, hitFlash: 0, night: true },
  );
  s.dog.warn = true;
  s.message = 'Night — Pip warns: wolves close in!';
  s.messageTime = 3;
  world.checkMissions();
  return { screen: SCREEN_PLAY, best: 312 };
}

function stageStorm(world) {
  const s = world.state;
  world.reset();
  s.day = 5; s.clock = 52; s.storm = true;
  s.health = 58; s.hunger = 38;
  s.inventory = { wood: 4, stone: 3, berry: 1, fish: 1, ember: 2 };
  s.gathered = 68; s.crafted = 5; s.score = 540; s.wolvesDriven = 5;
  s.owned.axe = true; s.owned.spear = true;
  s.built.campfire = true; s.built.shelter = true; s.built.pyre = true;
  s.missionDone = [true, true, true, true, false];
  s.feats = ['First Flame', 'Roof Over Head', 'Wolf Bane', 'Beacon Lit'];
  s.player.x = 700; s.player.y = 500;
  s.wolves.push(
    { x: 820, y: 420, health: 18, cooldown: 0, hitFlash: 0, night: true },
    { x: 1140, y: 360, health: 34, cooldown: 0, hitFlash: 0, night: true },
  );
  for (let i = 0; i < 60; i += 1) s.rain.push({ x: (i * 173) % 1280, y: (i * 97) % 700, speed: 520 });
  s.message = 'Storm night — hold the shore until dawn!';
  s.messageTime = 3;
  world.checkMissions();
  return { screen: SCREEN_PLAY, best: 540 };
}

function stageDawn(world) {
  const s = world.state;
  world.reset();
  s.day = 6; s.clock = 4; s.rescued = true;
  s.health = 62; s.hunger = 44;
  s.inventory = { wood: 2, stone: 1, berry: 0, fish: 0, ember: 0 };
  s.gathered = 74; s.crafted = 5; s.score = 812; s.wolvesDriven = 6;
  s.owned.axe = true; s.owned.spear = true;
  s.built.campfire = true; s.built.shelter = true; s.built.pyre = true;
  s.missionDone = [true, true, true, true, true];
  s.feats = ['First Flame', 'Roof Over Head', 'Wolf Bane', 'Beacon Lit', 'Storm Rider', 'Rescued'];
  s.player.x = 320; s.player.y = 600;
  world.checkMissions();
  return { screen: SCREEN_WIN, best: 812 };
}

export function stageShot(name, world) {
  if (name === 'night') return stageNight(world);
  if (name === 'storm') return stageStorm(world);
  if (name === 'dawn') return stageDawn(world);
  if (name === 'title') {
    world.reset();
    world.state.built.campfire = true;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  return stageDay(world);
}
