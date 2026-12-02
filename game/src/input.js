// LUMEN DRIFT — keyboard and mouse input.
// Reads WASD/arrows to move, the mouse to aim, click/hold or Space to fire,
// P to pause, R to restart, M to mute. Everything is polled once per frame
// so a press answers in the same frame it happens.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEY_ACTIONS = {
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
};

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/**
 * Attach listeners to `canvas` and return the live input state. `pressed`
 * holds one-shot actions until the game loop drains them with takeActions().
 */
export function createInput(canvas) {
  const keys = new Set();
  const pressed = [];
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;
  let mouseSeen = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) pressed.push(action);
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    mouseX = point.x;
    mouseY = point.y;
    mouseSeen = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event);
    mouseX = point.x;
    mouseY = point.y;
    mouseSeen = true;
    mouseDown = true;
    if (event.button === 0) pressed.push(ACTION_CONFIRM);
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Movement vector from held keys, normalised to length 1. */
    move() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    /** Aim point in canvas pixels; before the mouse moves, straight ahead. */
    aim(fallbackX, fallbackY) {
      return mouseSeen ? { x: mouseX, y: mouseY } : { x: fallbackX, y: fallbackY };
    },
    /** True while the mouse button is held or Space is held. */
    firing() {
      return mouseDown || keys.has('Space');
    },
    /** Drain the one-shot actions pressed since the last call. */
    takeActions() {
      const out = pressed.splice(0, pressed.length);
      return out;
    },
  };
}
