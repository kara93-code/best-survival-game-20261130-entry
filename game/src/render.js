// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 field is scaled to fit the window. Every HUD element is a
// system, not decoration: health, hunger, stamina, day clock, mission,
// inventory, feats and the dog's warning all read straight from the state.
import { CRAFTS, DAY_LENGTH, DAY_SECONDS, MISSIONS, PALETTE, VIEW_H, VIEW_W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp01(value) { return Math.max(0, Math.min(1, value)); }

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const b2 = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${b2})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}-${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${'system-ui, sans-serif'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function bar(x, y, width, height, fraction, color, label) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * clamp01(fraction), height);
    context.strokeStyle = 'rgba(255,255,255,0.7)';
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
    if (label) text(label, x + 6, y + height - 5, 13, '#fff', 'left', true);
  }
  function chip(x, y, width, height, fill) {
    context.fillStyle = fill || PALETTE.hudBack;
    context.fillRect(x, y, width, height);
  }
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width; canvas.height = height;
    view.scale = Math.min(width / VIEW_W, height / VIEW_H);
    view.x = (width - VIEW_W * view.scale) / 2;
    view.y = (height - VIEW_H * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawSky(state) {
    const dayFrac = state.clock / DAY_SECONDS;
    const night = state.clock >= DAY_LENGTH;
    let top = PALETTE.daySkyTop;
    let low = PALETTE.daySkyLow;
    if (state.day >= 6 || state.rescued) { top = PALETTE.dawnSkyTop; low = PALETTE.dawnSkyLow; }
    else if (night) { top = PALETTE.nightSkyTop; low = PALETTE.nightSkyLow; }
    else if (dayFrac > 0.42) { top = mix(PALETTE.daySkyTop, PALETTE.duskSkyTop, (dayFrac - 0.42) / 0.18); low = mix(PALETTE.daySkyLow, PALETTE.duskSkyLow, (dayFrac - 0.42) / 0.18); }
    const grad = context.createLinearGradient(0, 0, 0, 180);
    grad.addColorStop(0, top); grad.addColorStop(1, low);
    context.fillStyle = grad;
    context.fillRect(0, 0, VIEW_W, 180);
    // Sun or moon, in the visible sky strip below the HUD (y 120-170),
    // so day and night read at a glance in every shot. Dawn is a sun, not a moon.
    if (night && !state.rescued) {
      context.fillStyle = '#f4ead0';
      context.beginPath(); context.arc(1150, 148, 24, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#c9bd9a';
      context.beginPath(); context.arc(1142, 142, 6, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(1158, 154, 4, 0, Math.PI * 2); context.fill();
      for (let i = 0; i < 24; i += 1) {
        const sx = (i * 137) % 1240 + 20;
        const sy = 126 + ((i * 71) % 34);
        context.fillStyle = 'rgba(255,255,255,0.85)';
        context.fillRect(sx, sy, 3, 3);
      }
      text('NIGHT', 1090, 154, 15, '#fff', 'left', true);
    } else {
      context.fillStyle = '#ffd23e';
      context.beginPath(); context.arc(1150, 148, 26, 0, Math.PI * 2); context.fill();
      context.fillStyle = 'rgba(255,210,62,0.35)';
      context.beginPath(); context.arc(1150, 148, 36, 0, Math.PI * 2); context.fill();
      text(state.day >= 6 ? 'DAWN' : 'DAY', 1090, 154, 15, '#5a3d00', 'left', true);
    }
    // Clouds in the same visible sky strip, so no shot is half empty.
    context.fillStyle = night ? 'rgba(180,190,230,0.3)' : 'rgba(255,255,255,0.9)';
    for (const [cx, cy, cw] of [[180, 148, 150], [430, 158, 120], [700, 144, 170], [950, 156, 110]]) {
      context.beginPath();
      context.ellipse(cx, cy, cw / 2, 12, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawIsland(state) {
    // Sea at the bottom, sand shore, grass island, forest on the left.
    context.fillStyle = PALETTE.sea;
    context.fillRect(0, 620, VIEW_W, 100);
    context.fillStyle = PALETTE.seaLight;
    context.fillRect(0, 620, VIEW_W, 6);
    context.fillStyle = PALETTE.sand;
    context.fillRect(0, 590, VIEW_W, 34);
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 170, VIEW_W, 424);
    context.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const gx = (i * 173) % 1240 + 20;
      const gy = 200 + ((i * 97) % 360);
      context.fillRect(gx, gy, 26, 4);
    }
    context.fillStyle = PALETTE.forest;
    context.beginPath(); context.ellipse(180, 260, 150, 90, 0, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.ellipse(1080, 500, 130, 80, 0, 0, Math.PI * 2); context.fill();
    // A named landmark: the Emberfall volcano, smoking on the island itself
    // (below the HUD, so its name is never cut off).
    context.fillStyle = '#5a3a4a';
    context.beginPath(); context.moveTo(560, 272); context.lineTo(640, 198); context.lineTo(720, 272); context.closePath(); context.fill();
    context.fillStyle = '#ff7a2f';
    context.beginPath(); context.moveTo(622, 218); context.lineTo(640, 198); context.lineTo(658, 218); context.lineTo(640, 210); context.closePath(); context.fill();
    context.fillStyle = 'rgba(220,220,220,0.7)';
    context.beginPath(); context.ellipse(640, 182, 26, 10, 0, 0, Math.PI * 2); context.fill();
    text('EMBERFALL VOLCANO', 640, 290, 13, '#fff', 'center', true);
    // Rescue boat on the shore on the dawn day.
    if (state.day >= 6 || state.rescued || state.built.pyre) {
      context.fillStyle = '#7a4a22';
      context.fillRect(150, 636, 130, 22);
      context.fillStyle = '#fff8e6';
      context.fillRect(200, 596, 8, 44);
      context.beginPath(); context.moveTo(208, 596); context.lineTo(252, 622); context.lineTo(208, 622); context.closePath(); context.fill();
      text('RESCUE BOAT', 215, 588, 13, '#fff', 'center', true);
    }
  }

  function drawNodes(state) {
    for (const node of state.nodes) {
      if (!node.active) continue;
      if (node.kind === 'tree') {
        context.fillStyle = '#6b4423'; context.fillRect(node.x - 5, node.y - 6, 10, 26);
        context.fillStyle = '#2f7a2e'; context.beginPath(); context.arc(node.x, node.y - 18, 26, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#7ee081'; context.beginPath(); context.arc(node.x - 8, node.y - 26, 10, 0, Math.PI * 2); context.fill();
      } else if (node.kind === 'rock') {
        context.fillStyle = '#8d97a3'; context.beginPath(); context.ellipse(node.x, node.y, 24, 16, 0, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#c8d0da'; context.beginPath(); context.ellipse(node.x - 6, node.y - 6, 10, 6, 0, 0, Math.PI * 2); context.fill();
      } else if (node.kind === 'berry') {
        context.fillStyle = '#2f7a2e'; context.beginPath(); context.arc(node.x, node.y, 18, 0, Math.PI * 2); context.fill();
        context.fillStyle = PALETTE.berry;
        for (const [bx, by] of [[-8, -4], [6, -8], [0, 6]]) { context.beginPath(); context.arc(node.x + bx, node.y + by, 5, 0, Math.PI * 2); context.fill(); }
      } else if (node.kind === 'fish') {
        context.fillStyle = 'rgba(255,255,255,0.5)'; context.beginPath(); context.ellipse(node.x, node.y + 34, 22, 8, 0, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#7ec8f2'; context.beginPath(); context.ellipse(node.x, node.y + 34, 14, 6, 0, 0, Math.PI * 2); context.fill();
      } else {
        context.fillStyle = PALETTE.ember; context.beginPath(); context.arc(node.x, node.y, 12, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#ffd23e'; context.beginPath(); context.arc(node.x, node.y - 4, 5, 0, Math.PI * 2); context.fill();
      }
    }
  }

  function drawBuilt(state) {
    if (state.built.campfire) {
      context.fillStyle = '#6b4423';
      context.fillRect(596, 500, 88, 10); context.fillRect(600, 496, 80, 8);
      context.fillStyle = '#ff7a2f'; context.beginPath(); context.moveTo(640, 462); context.lineTo(626, 500); context.lineTo(654, 500); context.closePath(); context.fill();
      context.fillStyle = '#ffd23e'; context.beginPath(); context.moveTo(640, 476); context.lineTo(632, 500); context.lineTo(648, 500); context.closePath(); context.fill();
      context.fillStyle = 'rgba(255,180,60,0.25)'; context.beginPath(); context.arc(640, 492, 52, 0, Math.PI * 2); context.fill();
      text('CAMPFIRE', 640, 524, 13, '#fff', 'center', true);
    }
    if (state.built.shelter) {
      context.fillStyle = '#8a5a2e'; context.fillRect(880, 420, 130, 14);
      context.beginPath(); context.moveTo(872, 434); context.lineTo(936, 372); context.lineTo(1018, 434); context.closePath(); context.fill();
      context.fillStyle = '#5a3a1a'; context.fillRect(920, 400, 34, 34);
      text('SHELTER', 945, 452, 13, '#fff', 'center', true);
    }
    if (state.built.pyre) {
      context.fillStyle = '#5a5a5a'; context.fillRect(1040, 560, 70, 12);
      context.fillStyle = '#8a5a2e'; context.fillRect(1052, 520, 8, 42); context.fillRect(1090, 520, 8, 42);
      context.fillStyle = '#ff7a2f'; context.beginPath(); context.moveTo(1075, 470); context.lineTo(1052, 522); context.lineTo(1098, 522); context.closePath(); context.fill();
      context.fillStyle = '#ffd23e'; context.beginPath(); context.moveTo(1075, 488); context.lineTo(1062, 522); context.lineTo(1088, 522); context.closePath(); context.fill();
      text('SIGNAL PYRE', 1075, 588, 13, '#fff', 'center', true);
    }
  }

  function drawWolves(state) {
    for (const wolf of state.wolves) {
      const flash = wolf.hitFlash > 0;
      context.fillStyle = flash ? '#fff' : '#3a2a3a';
      context.beginPath(); context.ellipse(wolf.x, wolf.y, 30, 16, 0, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(wolf.x - 28, wolf.y - 8, 12, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#ff5a2f'; context.beginPath(); context.arc(wolf.x - 32, wolf.y - 10, 3, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#3a2a3a';
      context.beginPath(); context.moveTo(wolf.x - 36, wolf.y - 18); context.lineTo(wolf.x - 30, wolf.y - 26); context.lineTo(wolf.x - 26, wolf.y - 16); context.closePath(); context.fill();
      context.fillStyle = '#ff5a2f';
      context.beginPath(); context.moveTo(wolf.x + 24, wolf.y - 4); context.lineTo(wolf.x + 38, wolf.y - 12); context.lineTo(wolf.x + 38, wolf.y + 4); context.closePath(); context.fill();
      bar(wolf.x - 24, wolf.y - 34, 48, 6, wolf.health / 34, '#ff5a4a', null);
      text('EMBER WOLF', wolf.x, wolf.y - 40, 12, '#ffd0c0', 'center', true);
    }
  }

  function drawDog(state) {
    const dog = state.dog;
    context.fillStyle = '#c98a4a';
    context.beginPath(); context.ellipse(dog.x, dog.y, 20, 11, 0, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(dog.x - 18, dog.y - 6, 9, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#8a5a2e';
    context.beginPath(); context.moveTo(dog.x - 24, dog.y - 12); context.lineTo(dog.x - 20, dog.y - 20); context.lineTo(dog.x - 16, dog.y - 12); context.closePath(); context.fill();
    if (dog.warn) text('PIP WARNS: WOLF NEAR!', dog.x - 70, dog.y + 44, 14, '#ffd23e', 'left', true);
  }

  function drawPlayer(state) {
    const p = state.player;
    const blink = p.hurt > 0 && Math.floor(p.hurt * 10) % 2 === 0;
    if (!blink) {
      context.fillStyle = '#2f6b2e';
      context.beginPath(); context.arc(p.x, p.y + 14, 20, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#f2b28a';
      context.beginPath(); context.arc(p.x, p.y - 12, 14, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#7a4a22';
      context.beginPath(); context.arc(p.x, p.y - 18, 14, Math.PI, 0); context.fill();
      context.fillStyle = '#ffd23e';
      context.fillRect(p.x - 3, p.y - 34, 6, 8);
      // Spear or axe in hand, swung when attacking.
      const swing = p.swing > 0 ? -0.9 : 0.3;
      context.save();
      context.translate(p.x + 18 * p.facing, p.y + 4);
      context.rotate(swing * p.facing);
      context.fillStyle = state.owned.spear ? '#c8d0da' : '#8a5a2e';
      context.fillRect(0, -26, 5, 52);
      if (state.owned.spear) { context.fillStyle = '#e8eef4'; context.beginPath(); context.moveTo(2, -38); context.lineTo(-6, -24); context.lineTo(10, -24); context.closePath(); context.fill(); }
      context.restore();
    }
    text('MARA', p.x, p.y - 40, 13, '#fff', 'center', true);
    for (const float of state.floats) {
      text(float.text, float.x, float.y, 16, '#7ee081', 'center', true);
    }
  }

  function drawHud(state) {
    chip(12, 12, 560, 108, PALETTE.hudBack);
    text('EMBERFALL ISLE — 5 DAYS, 4 CRAFTS, 1 RESCUE', 24, 34, 17, PALETTE.text, 'left', true);
    bar(24, 44, 240, 16, state.health / 100, '#e84a4a', `HEALTH ${Math.round(state.health)}`);
    bar(24, 66, 240, 16, state.hunger / 100, '#ff9a3c', `HUNGER ${Math.round(state.hunger)}`);
    bar(280, 44, 160, 16, state.stamina / 100, '#7ec8f2', `STAMINA ${Math.round(state.stamina)}`);
    text(`SCORE ${state.score}  •  FEATS ${state.feats.length}/6  •  WOLVES ${state.wolvesDriven}`, 280, 78, 14, PALETTE.muted, 'left', true);
    text(`GATHERED ${state.gathered}  •  CRAFTED ${state.crafted}`, 24, 108, 13, PALETTE.muted, 'left');
    chip(592, 12, 300, 108, PALETTE.hudBack);
    const mission = MISSIONS[state.missionIndex];
    text(state.rescued ? 'DAY 6 — RESCUED AT DAWN' : `DAY ${state.day} OF 5 — ${state.storm ? 'STORM NIGHT' : state.clock >= DAY_LENGTH ? 'NIGHT' : 'DAY'}`, 604, 34, 16, PALETTE.text, 'left', true);
    const clockFrac = state.clock / DAY_SECONDS;
    bar(604, 44, 276, 12, clockFrac, state.clock >= DAY_LENGTH ? '#8a7cff' : '#ffd23e', null);
    text(`MISSION ${state.missionIndex + 1}/5: ${mission.title}`, 604, 78, 14, '#ffd23e', 'left', true);
    text(mission.detail, 604, 98, 12, PALETTE.muted, 'left');
    chip(912, 12, 356, 108, PALETTE.hudBack);
    text('MISSIONS', 924, 34, 14, PALETTE.text, 'left', true);
    MISSIONS.forEach((m, i) => {
      const done = state.missionDone[i];
      text(`${done ? '✓' : '○'} Day ${m.day} — ${m.title}`, 924, 56 + i * 13, 12, done ? PALETTE.good : PALETTE.muted, 'left');
    });
    if (state.message && state.messageTime > 0) {
      chip(340, 128, 600, 34, 'rgba(12,16,28,0.85)');
      text(state.message, 640, 152, 16, '#fff', 'center', true);
    }
    if (state.storm) {
      context.strokeStyle = 'rgba(180,200,255,0.6)';
      context.lineWidth = 2;
      for (const drop of state.rain) {
        context.beginPath(); context.moveTo(drop.x, drop.y); context.lineTo(drop.x - 8, drop.y + 18); context.stroke();
      }
    }
  }

  function drawInventory(state) {
    const items = [
      ['WOOD', state.inventory.wood, '#8a5a2e'], ['STONE', state.inventory.stone, '#8d97a3'],
      ['BERRY', state.inventory.berry, '#e84a6f'], ['FISH', state.inventory.fish, '#7ec8f2'],
      ['EMBER', state.inventory.ember, '#ff7a2f'],
      ['AXE', state.owned.axe ? 1 : 0, '#ffd23e'], ['SPEAR', state.owned.spear ? 1 : 0, '#c8d0da'],
      ['FIRE', state.built.campfire ? 1 : 0, '#ff7a2f'],
    ];
    chip(12, 640, 600, 68, PALETTE.hudBack);
    text('INVENTORY — E gather • Q eat • SPACE attack • 1–5 craft', 24, 658, 12, PALETTE.muted, 'left', true);
    items.forEach(([name, count, color], i) => {
      const x = 24 + i * 72;
      context.fillStyle = color;
      context.fillRect(x, 666, 16, 16);
      text(name, x + 20, 678, 12, count > 0 ? PALETTE.text : PALETTE.muted, 'left', true);
      text(String(count), x, 700, 13, '#fff', 'left', true);
    });
    chip(1050, 640, 218, 68, PALETTE.hudBack);
    text('CONTROLS', 1062, 658, 12, PALETTE.text, 'left', true);
    text('WASD move • SHIFT sprint', 1062, 676, 12, PALETTE.muted, 'left');
    text('Click / Space: attack', 1062, 694, 12, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 150 + lines.length * 30;
    const x = (VIEW_W - 640) / 2;
    const y = (VIEW_H - height) / 2;
    context.fillStyle = 'rgba(8,10,18,0.88)';
    context.fillRect(x, y, 640, height);
    context.strokeStyle = accent || PALETTE.hudLine;
    context.lineWidth = 3;
    context.strokeRect(x + 1, y + 1, 638, height - 2);
    text(title, VIEW_W / 2, y + 62, 40, PALETTE.text, 'center', true);
    lines.forEach((line, i) => text(line, VIEW_W / 2, y + 108 + i * 30, 19, PALETTE.muted, 'center'));
    text(prompt, VIEW_W / 2, y + height - 28, 18, PALETTE.hudLine, 'center', true);
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0b1026';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawIsland(state);
    drawNodes(state);
    drawBuilt(state);
    drawWolves(state);
    drawDog(state);
    drawPlayer(state);
    if (state.clock >= DAY_LENGTH && !state.rescued) {
      context.fillStyle = 'rgba(8,10,30,0.28)';
      context.fillRect(0, 0, VIEW_W, VIEW_H);
      context.fillStyle = 'rgba(255,180,60,0.18)';
      if (state.built.campfire) { context.beginPath(); context.arc(640, 492, 130, 0, Math.PI * 2); context.fill(); }
      if (state.built.pyre) { context.beginPath(); context.arc(1075, 500, 110, 0, Math.PI * 2); context.fill(); }
    }
    drawHud(state);
    drawInventory(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERFALL ISLE', ['5 days, 4 crafts, 1 rescue — Mara + Pip, stranded.', 'Gather wood, stone, berries and ember. Craft, build, survive.', 'Night brings ember wolves. Day 5 brings the storm. Dawn brings the boat.'], 'WASD move • E gather • SPACE attack • Press ENTER to start', '#ffd23e');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The island waits for you.'], 'Press P to keep surviving', '#7ec8f2');
    } else if (screen === SCREEN_OVER) {
      drawPanel('MARA DID NOT MAKE IT', [`Survived ${state.day} day${state.day === 1 ? '' : 's'} • Score ${state.score} • Best ${best}`, 'The wolves keep Emberfall.'], 'Press ENTER to try again', '#ff5a4a');
    } else if (screen === SCREEN_WIN) {
      drawPanel('RESCUED!', [`Dawn, Day 6 — the boat saw the pyre. Score ${state.score} • Best ${best}`, `Feats ${state.feats.length}/6: ${state.feats.join(', ') || 'none'}`], 'Press ENTER to play again', '#7ee081');
    }
  }

  return { draw, resize };
}
