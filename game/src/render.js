// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 field is scaled to fit the window. Every HUD element is a
// system, not decoration: health, hunger, stamina, day clock, mission,
// inventory, feats and the dog's warning all read straight from the state.
import { CRAFTS, DAY_LENGTH, DAY_SECONDS, MISSIONS, PALETTE, UPGRADES, VIEW_H, VIEW_W, ZONE_HINTS } from './config.js';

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
    const storm = state.storm;
    let top = PALETTE.daySkyTop;
    let low = PALETTE.daySkyLow;
    if (state.day >= 6 || state.rescued) { top = PALETTE.dawnSkyTop; low = PALETTE.dawnSkyLow; }
    else if (storm) { top = PALETTE.stormSkyTop; low = PALETTE.stormSkyLow; }
    else if (night) { top = PALETTE.nightSkyTop; low = PALETTE.nightSkyLow; }
    else if (dayFrac > 0.42) { top = mix(PALETTE.daySkyTop, PALETTE.duskSkyTop, (dayFrac - 0.42) / 0.18); low = mix(PALETTE.daySkyLow, PALETTE.duskSkyLow, (dayFrac - 0.42) / 0.18); }
    const grad = context.createLinearGradient(0, 0, 0, 180);
    grad.addColorStop(0, top); grad.addColorStop(1, low);
    context.fillStyle = grad;
    context.fillRect(0, 0, VIEW_W, 180);
    // Sun or moon, in the visible sky strip below the HUD (y 120-170),
    // so day and night read at a glance in every shot. Dawn is a sun, not a moon.
    // A storm night has no sun or moon: dark clouds carry it instead.
    if (storm && !state.rescued) {
      context.fillStyle = 'rgba(20,24,44,0.9)';
      for (const [cx, cy, cw] of [[180, 148, 190], [430, 158, 160], [700, 144, 210], [950, 156, 150]]) {
        context.beginPath();
        context.ellipse(cx, cy, cw / 2, 15, 0, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#c9d4ff';
      context.beginPath(); context.moveTo(1140, 128); context.lineTo(1128, 152); context.lineTo(1140, 148); context.lineTo(1132, 168); context.lineTo(1152, 142); context.lineTo(1140, 146); context.closePath(); context.fill();
      text('STORM', 1090, 154, 15, '#fff', 'left', true);
    } else if (night && !state.rescued) {
      context.fillStyle = '#f4ead0';
      context.beginPath(); context.arc(1172, 148, 24, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#c9bd9a';
      context.beginPath(); context.arc(1164, 142, 6, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(1180, 154, 4, 0, Math.PI * 2); context.fill();
      for (let i = 0; i < 24; i += 1) {
        const sx = (i * 137) % 1240 + 20;
        const sy = 126 + ((i * 71) % 34);
        context.fillStyle = 'rgba(255,255,255,0.85)';
        context.fillRect(sx, sy, 3, 3);
      }
      text('NIGHT', 1090, 154, 15, '#fff', 'left', true);
    } else {
      context.fillStyle = '#ffd23e';
      context.beginPath(); context.arc(1172, 148, 26, 0, Math.PI * 2); context.fill();
      context.fillStyle = 'rgba(255,210,62,0.35)';
      context.beginPath(); context.arc(1172, 148, 36, 0, Math.PI * 2); context.fill();
      text(state.day >= 6 ? 'DAWN' : 'DAY', 1090, 154, 15, '#5a3d00', 'left', true);
    }
    // Clouds in the same visible sky strip, so no shot is half empty.
    // Storm already drew its own dark clouds above.
    if (!storm) {
      context.fillStyle = night ? 'rgba(180,190,230,0.3)' : 'rgba(255,255,255,0.9)';
      for (const [cx, cy, cw] of [[180, 148, 150], [430, 158, 120], [700, 144, 170], [950, 156, 110]]) {
        context.beginPath();
        context.ellipse(cx, cy, cw / 2, 12, 0, 0, Math.PI * 2);
        context.fill();
      }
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
    // Ground texture: grass tufts, flowers and a dirt path, so no big
    // patch of flat green is left empty.
    context.strokeStyle = PALETTE.grassDark;
    context.lineWidth = 2;
    for (let i = 0; i < 130; i += 1) {
      const gx = (i * 173) % 1240 + 20;
      const gy = 190 + ((i * 97) % 390);
      context.beginPath();
      context.moveTo(gx, gy); context.lineTo(gx - 3, gy - 8);
      context.moveTo(gx + 4, gy); context.lineTo(gx + 7, gy - 9);
      context.stroke();
    }
    for (let i = 0; i < 26; i += 1) {
      const fx = (i * 251) % 1220 + 30;
      const fy = 200 + ((i * 149) % 380);
      context.fillStyle = ['#ffd23e', '#fff', '#ff9ab0'][i % 3];
      context.beginPath(); context.arc(fx, fy, 3, 0, Math.PI * 2); context.fill();
    }
    // A dirt path linking the camp: campfire -> shelter -> pyre.
    context.fillStyle = 'rgba(201,173,109,0.8)';
    for (const [px, py, pr] of [[700, 500, 26], [760, 480, 24], [820, 460, 24], [880, 440, 22], [940, 430, 22], [990, 460, 24], [1030, 500, 24], [1060, 540, 22]]) {
      context.beginPath(); context.ellipse(px, py, pr, 12, 0, 0, Math.PI * 2); context.fill();
    }
    // Zones that read at a glance: a dense forest cluster on the left,
    // a rocky beach on the right shore, berry bushes near the south.
    context.fillStyle = '#35682c';
    context.beginPath(); context.ellipse(170, 330, 170, 130, 0, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.ellipse(1120, 480, 120, 90, 0, 0, Math.PI * 2); context.fill();
    for (let i = 0; i < 14; i += 1) {
      const tx = 60 + ((i * 67) % 220);
      const ty = 210 + ((i * 89) % 240);
      context.fillStyle = '#6b4423'; context.fillRect(tx - 4, ty - 4, 8, 22);
      context.fillStyle = i % 2 ? '#2f7a2e' : '#3f8a35';
      context.beginPath(); context.arc(tx, ty - 14, 24, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#7ee081';
      context.beginPath(); context.arc(tx - 8, ty - 22, 9, 0, Math.PI * 2); context.fill();
    }
    for (const [bx, by, br] of [[1140, 560, 26], [1190, 580, 20], [1100, 590, 16], [90, 580, 20], [60, 610, 16]]) {
      context.fillStyle = '#8d97a3'; context.beginPath(); context.ellipse(bx, by, br, br * 0.6, 0, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#c8d0da'; context.beginPath(); context.ellipse(bx - 5, by - 5, br * 0.4, br * 0.25, 0, 0, Math.PI * 2); context.fill();
    }
    // Berry bushes grow only in the forest — same zone as the berry nodes.
    for (const [bx, by] of [[200, 320], [280, 400], [150, 380]]) {
      context.fillStyle = '#2f7a2e'; context.beginPath(); context.arc(bx, by, 22, 0, Math.PI * 2); context.fill();
      context.fillStyle = PALETTE.berry;
      for (const [dx, dy] of [[-9, -4], [7, -8], [0, 7], [10, 3]]) { context.beginPath(); context.arc(bx + dx, by + dy, 4, 0, Math.PI * 2); context.fill(); }
    }
    // Volcano slope: dark rock at the base, glowing ember cracks on it.
    context.fillStyle = '#4a2f3d';
    context.beginPath(); context.ellipse(640, 276, 130, 18, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#ff7a2f';
    for (const [ex, ey] of [[600, 262], [640, 272], [680, 260], [620, 282], [662, 280]]) {
      context.beginPath(); context.arc(ex, ey, 4, 0, Math.PI * 2); context.fill();
    }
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
        context.fillStyle = '#6b4423'; context.fillRect(node.x - 6, node.y - 8, 12, 32);
        context.fillStyle = '#2f7a2e'; context.beginPath(); context.arc(node.x, node.y - 24, 34, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#7ee081'; context.beginPath(); context.arc(node.x - 10, node.y - 34, 12, 0, Math.PI * 2); context.fill();
      } else if (node.kind === 'rock') {
        context.fillStyle = '#8d97a3'; context.beginPath(); context.ellipse(node.x, node.y, 30, 20, 0, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#c8d0da'; context.beginPath(); context.ellipse(node.x - 8, node.y - 7, 12, 7, 0, 0, Math.PI * 2); context.fill();
      } else if (node.kind === 'berry') {
        context.fillStyle = '#2f7a2e'; context.beginPath(); context.arc(node.x, node.y, 23, 0, Math.PI * 2); context.fill();
        context.fillStyle = PALETTE.berry;
        for (const [bx, by] of [[-10, -5], [8, -10], [0, 8], [11, 4]]) { context.beginPath(); context.arc(node.x + bx, node.y + by, 6, 0, Math.PI * 2); context.fill(); }
      } else if (node.kind === 'fish') {
        context.fillStyle = 'rgba(255,255,255,0.5)'; context.beginPath(); context.ellipse(node.x, node.y + 34, 22, 8, 0, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#7ec8f2'; context.beginPath(); context.ellipse(node.x, node.y + 34, 14, 6, 0, 0, Math.PI * 2); context.fill();
      } else {
        context.fillStyle = 'rgba(255,122,47,0.35)'; context.beginPath(); context.arc(node.x, node.y, 20, 0, Math.PI * 2); context.fill();
        context.fillStyle = PALETTE.ember; context.beginPath(); context.arc(node.x, node.y, 14, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#ffd23e'; context.beginPath(); context.arc(node.x, node.y - 4, 6, 0, Math.PI * 2); context.fill();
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
      // Big, readable silhouette: body ~1.6x the R1 size, dark outline,
      // ember stripe on the back, two glowing ember eyes.
      context.lineWidth = 4;
      context.strokeStyle = '#1d0f1d';
      context.fillStyle = flash ? '#e8a06a' : '#3a2a3a';
      context.beginPath(); context.ellipse(wolf.x, wolf.y, 48, 26, 0, 0, Math.PI * 2); context.fill(); context.stroke();
      context.beginPath(); context.arc(wolf.x - 44, wolf.y - 13, 19, 0, Math.PI * 2); context.fill(); context.stroke();
      context.fillStyle = '#ff7a2f';
      context.beginPath(); context.ellipse(wolf.x + 6, wolf.y - 20, 26, 6, 0, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#3a2a3a';
      context.beginPath(); context.moveTo(wolf.x - 56, wolf.y - 28); context.lineTo(wolf.x - 48, wolf.y - 42); context.lineTo(wolf.x - 40, wolf.y - 26); context.closePath(); context.fill();
      context.beginPath(); context.moveTo(wolf.x - 38, wolf.y - 30); context.lineTo(wolf.x - 32, wolf.y - 44); context.lineTo(wolf.x - 26, wolf.y - 28); context.closePath(); context.fill();
      context.fillStyle = '#ff5a2f';
      context.beginPath(); context.moveTo(wolf.x + 40, wolf.y - 6); context.lineTo(wolf.x + 60, wolf.y - 18); context.lineTo(wolf.x + 60, wolf.y + 6); context.closePath(); context.fill();
      // Two glowing ember eyes (drawn again after the night overlay, so
      // they shine through the dark).
      for (const [ex, ey] of [[-50, -16], [-38, -16]]) {
        context.fillStyle = 'rgba(255,122,47,0.4)';
        context.beginPath(); context.arc(wolf.x + ex, wolf.y + ey, 9, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#ffd23e';
        context.beginPath(); context.arc(wolf.x + ex, wolf.y + ey, 5, 0, Math.PI * 2); context.fill();
      }
      bar(wolf.x - 38, wolf.y - 56, 76, 8, wolf.health / 34, '#ff5a4a', null);
      text('EMBER WOLF', wolf.x, wolf.y - 62, 13, '#ffd0c0', 'center', true);
    }
  }

  function drawDog(state) {
    const dog = state.dog;
    context.lineWidth = 3;
    context.strokeStyle = '#4a2c14';
    context.fillStyle = '#c98a4a';
    context.beginPath(); context.ellipse(dog.x, dog.y, 28, 15, 0, 0, Math.PI * 2); context.fill(); context.stroke();
    context.beginPath(); context.arc(dog.x - 25, dog.y - 8, 12, 0, Math.PI * 2); context.fill(); context.stroke();
    context.fillStyle = '#fff8e6';
    context.beginPath(); context.ellipse(dog.x - 6, dog.y + 8, 10, 6, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#8a5a2e';
    context.beginPath(); context.moveTo(dog.x - 33, dog.y - 16); context.lineTo(dog.x - 28, dog.y - 28); context.lineTo(dog.x - 22, dog.y - 16); context.closePath(); context.fill();
    if (dog.warn) text('PIP WARNS: WOLF NEAR!', dog.x - 70, dog.y + 52, 14, '#ffd23e', 'left', true);
  }

  function drawPlayer(state) {
    const p = state.player;
    const blink = p.hurt > 0 && Math.floor(p.hurt * 10) % 2 === 0;
    // Ground ring, so Mara is found at one glance in every shot.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath(); context.ellipse(p.x, p.y + 42, 38, 11, 0, 0, Math.PI * 2); context.fill();
    context.strokeStyle = '#ffd23e';
    context.lineWidth = 3;
    context.beginPath(); context.ellipse(p.x, p.y + 42, 38, 11, 0, 0, Math.PI * 2); context.stroke();
    if (!blink) {
      // ~1.8x the R1 hero, crimson tunic (never grass-green) with a thick
      // dark outline, so she never blends into the field again.
      context.lineWidth = 4;
      context.strokeStyle = '#3a1410';
      context.fillStyle = '#3a2a1a';
      context.fillRect(p.x - 16, p.y + 22, 13, 20);
      context.fillRect(p.x + 4, p.y + 22, 13, 20);
      context.fillStyle = '#c23b2e';
      context.beginPath(); context.ellipse(p.x, p.y + 8, 28, 32, 0, 0, Math.PI * 2); context.fill(); context.stroke();
      context.fillStyle = '#5a1f16';
      context.fillRect(p.x - 26, p.y + 2, 52, 8);
      context.fillStyle = '#ffd23e';
      context.fillRect(p.x - 4, p.y + 2, 8, 8);
      context.fillStyle = '#f2b28a';
      context.beginPath(); context.arc(p.x, p.y - 30, 22, 0, Math.PI * 2); context.fill(); context.stroke();
      context.fillStyle = '#7a4a22';
      context.beginPath(); context.arc(p.x, p.y - 34, 22, Math.PI * 1.05, Math.PI * 1.95); context.fill();
      context.fillStyle = '#1d0f1d';
      context.beginPath(); context.arc(p.x - 8, p.y - 30, 3, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(p.x + 8, p.y - 30, 3, 0, Math.PI * 2); context.fill();
      // Spear or axe in hand, swung when attacking.
      const swing = p.swing > 0 ? -0.9 : 0.3;
      context.save();
      context.translate(p.x + 30 * p.facing, p.y + 2);
      context.rotate(swing * p.facing);
      context.fillStyle = state.upgrades.spear2 ? '#ffd23e' : state.owned.spear ? '#c8d0da' : '#8a5a2e';
      context.fillRect(0, -38, 6, 78);
      if (state.owned.spear) { context.fillStyle = state.upgrades.spear2 ? '#fff3c4' : '#e8eef4'; context.beginPath(); context.moveTo(3, -56); context.lineTo(-8, -36); context.lineTo(14, -36); context.closePath(); context.fill(); }
      context.restore();
    }
    text('MARA', p.x + 2, p.y - 60, 17, '#1d0f1d', 'center', true);
    text('MARA', p.x, p.y - 62, 17, '#fff', 'center', true);
    for (const float of state.floats) {
      text(float.text, float.x, float.y, 16, '#7ee081', 'center', true);
    }
  }

  function costText(up) {
    const parts = [];
    if (up.wood) parts.push(`${up.wood}W`);
    if (up.stone) parts.push(`${up.stone}S`);
    if (up.ember) parts.push(`${up.ember}E`);
    if (up.berry) parts.push(`${up.berry}B`);
    if (up.fish) parts.push(`${up.fish}F`);
    return parts.join(' ');
  }
  function canAfford(state, id) {
    const up = UPGRADES[id];
    const inv = state.inventory;
    if (id === 'axe2' && !state.owned.axe) return false;
    if (id === 'spear2' && !state.owned.spear) return false;
    return inv.wood >= up.wood && inv.stone >= up.stone && inv.ember >= up.ember && inv.berry >= up.berry && inv.fish >= up.fish;
  }
  function drawUpgrades(state) {
    // The progression system, readable at a glance: each upgrade names its
    // key, its price in resources, and what it does. Owned = green check,
    // affordable = bright, out of reach = dim.
    chip(912, 186, 356, 118, PALETTE.hudBack);
    text('UPGRADES — keys 6–9', 924, 206, 14, PALETTE.text, 'left', true);
    Object.entries(UPGRADES).forEach(([id, up], i) => {
      const owned = state.upgrades[id];
      const afford = canAfford(state, id);
      const color = owned ? PALETTE.good : afford ? '#ffd23e' : PALETTE.muted;
      const mark = owned ? '✓' : up.key;
      text(`${mark} ${up.name} — ${costText(up)} — ${up.text}`, 924, 226 + i * 16, 13, color, 'left', owned);
    });
    text(ZONE_HINTS, 924, 294, 11, PALETTE.muted, 'left');
  }

  function drawHud(state, screen) {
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
    // Upgrades show only while playing: the centred title / pause / end
    // panels would cover the panel's left edge on those screens.
    if (screen === SCREEN_PLAY) drawUpgrades(state);
    if (state.message && state.messageTime > 0) {
      chip(340, 128, 560, 34, 'rgba(12,16,28,0.85)');
      text(state.message, 620, 152, 16, '#fff', 'center', true);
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
    text('INVENTORY — E gather • Q eat • SPACE attack • 1–5 craft • 6–9 upgrade', 24, 658, 12, PALETTE.muted, 'left', true);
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
    // Night (and the storm night) must darken the WORLD, not just the sky:
    // a deep blue overlay over the whole field, then warm radial light
    // pooled around the campfire, pyre and shelter — and Mara's own ember
    // glow — so the fires are the centre of a dark frame. Wolf eyes are
    // re-drawn after the overlay, so they shine through the dark.
    const dark = !state.rescued && (state.clock >= DAY_LENGTH || state.storm);
    if (dark) {
      context.fillStyle = state.storm ? 'rgba(8,10,30,0.52)' : 'rgba(6,8,26,0.58)';
      context.fillRect(0, 0, VIEW_W, VIEW_H);
      const glow = (x, y, r, inner, outer) => {
        const g = context.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, inner);
        g.addColorStop(1, outer);
        context.fillStyle = g;
        context.beginPath(); context.arc(x, y, r, 0, Math.PI * 2); context.fill();
      };
      context.globalCompositeOperation = 'lighter';
      if (state.built.campfire) glow(640, 492, 210, 'rgba(255,170,60,0.55)', 'rgba(255,120,30,0)');
      if (state.built.pyre) glow(1075, 500, 190, 'rgba(255,170,60,0.5)', 'rgba(255,120,30,0)');
      if (state.built.shelter) glow(945, 410, 130, 'rgba(255,190,90,0.28)', 'rgba(255,120,30,0)');
      // Lantern doubles Mara's own light radius at night.
      glow(state.player.x, state.player.y, state.upgrades.lantern ? 220 : 110, 'rgba(255,180,80,0.22)', 'rgba(255,120,30,0)');
      context.globalCompositeOperation = 'source-over';
      for (const wolf of state.wolves) {
        for (const [ex, ey] of [[-50, -16], [-38, -16]]) {
          context.fillStyle = 'rgba(255,122,47,0.5)';
          context.beginPath(); context.arc(wolf.x + ex, wolf.y + ey, 10, 0, Math.PI * 2); context.fill();
          context.fillStyle = '#ffd23e';
          context.beginPath(); context.arc(wolf.x + ex, wolf.y + ey, 5, 0, Math.PI * 2); context.fill();
        }
        // Labels too: re-drawn at full brightness, the overlay dimmed them.
        text('EMBER WOLF', wolf.x, wolf.y - 62, 13, '#ffd0c0', 'center', true);
      }
    }
    drawHud(state, screen);
    drawInventory(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERFALL ISLE', ['5 days, 4 crafts, 1 rescue — Mara + Pip, stranded.', 'Gather wood, stone, berries and ember. Craft, upgrade (6–9), survive.', 'Night brings ember wolves. Day 5 brings the storm. Dawn brings the boat.'], 'WASD move • E gather • SPACE attack • Press ENTER to start', '#ffd23e');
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
