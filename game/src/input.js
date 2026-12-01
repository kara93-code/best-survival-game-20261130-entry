// Keyboard + mouse input for Emberfall Isle. WASD or arrows move, Shift sprints,
// E gathers, Q eats, Space or click attacks, 1–5 craft, P pauses, M mutes.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let queuedCraft = null;
  let queuedUpgrade = null;
  let queuedGather = false;
  let queuedEat = false;
  let queuedAttack = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') { actions |= ACTION_CONFIRM; queuedAttack = true; event.preventDefault(); }
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyE') queuedGather = true;
    if (event.code === 'KeyQ') queuedEat = true;
    if (event.code === 'Digit1') queuedCraft = 'axe';
    if (event.code === 'Digit2') queuedCraft = 'campfire';
    if (event.code === 'Digit3') queuedCraft = 'shelter';
    if (event.code === 'Digit4') queuedCraft = 'spear';
    if (event.code === 'Digit5') queuedCraft = 'pyre';
    if (event.code === 'Digit6') queuedUpgrade = 'axe2';
    if (event.code === 'Digit7') queuedUpgrade = 'spear2';
    if (event.code === 'Digit8') queuedUpgrade = 'lantern';
    if (event.code === 'Digit9') queuedUpgrade = 'boots';
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) { keys.delete(event.code); }
  function onMouse(event) { queuedAttack = true; event.preventDefault(); }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouse);

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
    return { x, y };
  }

  function sprinting() {
    return keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeQueued() {
    const queued = { gather: queuedGather, eat: queuedEat, attack: queuedAttack, craft: queuedCraft, upgrade: queuedUpgrade };
    queuedGather = false; queuedEat = false; queuedAttack = false; queuedCraft = null; queuedUpgrade = null;
    return queued;
  }

  return { direction, sprinting, takeActions, takeQueued };
}
