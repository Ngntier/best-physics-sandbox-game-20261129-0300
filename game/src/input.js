// TUMBLEWORKS input: mouse (place, drag, erase) and keyboard shortcuts.
// Coordinates arrive in field space (1280x720); the renderer owns the scale.
export const ACTION_TOGGLE_PLAY = 1;
export const ACTION_RESET = 2;
export const ACTION_SLOWMO = 4;
export const ACTION_QUAKE = 8;
export const ACTION_CANNON = 16;
export const ACTION_LAUNCH = 32;
export const ACTION_CLEAR = 64;
export const ACTION_MUTE = 128;

const TOOL_KEYS = {
  Digit1: 'beam', Digit2: 'plank', Digit3: 'box', Digit4: 'ball', Digit5: 'wheel',
  Digit6: 'rope', Digit7: 'spring', Digit8: 'bomb', Digit9: 'fan', Digit0: 'anchor',
  KeyE: 'eraser',
};

export function createInput(canvas) {
  const mouse = { x: 0, y: 0, down: false, dragStart: null, moved: false };
  let actions = 0;
  let tool = 'beam';
  const toolListeners = [];
  const clickListeners = [];

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = toField(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.dragStart = p;
    mouse.moved = false;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = toField(e.clientX, e.clientY);
    if (mouse.down && mouse.dragStart && Math.hypot(p.x - mouse.dragStart.x, p.y - mouse.dragStart.y) > 6) mouse.moved = true;
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerup', (e) => {
    const p = toField(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = false;
    for (const fn of clickListeners) fn({ ...p, dragStart: mouse.dragStart, dragged: mouse.moved });
    mouse.dragStart = null;
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (TOOL_KEYS[e.code]) {
      tool = TOOL_KEYS[e.code];
      for (const fn of toolListeners) fn(tool);
      return;
    }
    switch (e.code) {
      case 'Space': actions |= ACTION_TOGGLE_PLAY; e.preventDefault(); break;
      case 'KeyR': actions |= ACTION_RESET; break;
      case 'KeyS': actions |= ACTION_SLOWMO; break;
      case 'KeyQ': actions |= ACTION_QUAKE; break;
      case 'KeyC': actions |= ACTION_CANNON; break;
      case 'KeyL': actions |= ACTION_LAUNCH; break;
      case 'KeyM': actions |= ACTION_MUTE; break;
      case 'Delete': case 'Backspace': actions |= ACTION_CLEAR; break;
      default: break;
    }
  });

  return {
    mouse,
    get tool() { return tool; },
    setTool(t) { tool = t; for (const fn of toolListeners) fn(tool); },
    onTool(fn) { toolListeners.push(fn); },
    onClick(fn) { clickListeners.push(fn); },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
