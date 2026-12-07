// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (shoot,
// pass, start, pause) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. The mouse aims: a left click shoots toward
// the pointer, a right click (or X) passes to the best team-mate in that direction.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS_KEY = new Set(['KeyX', 'KeyC']);

/**
 * `toLogical(clientX, clientY)` converts a pointer position on the canvas to the game's
 * logical 1280x720 coordinates; the renderer owns the scale, so input asks it.
 */
export function createInput(target, toLogical) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let actions = 0;
  let aimX = FIELD.width / 2;
  let aimY = FIELD.height / 2;
  let aimSeen = false;

  function trackAim(event) {
    const rect = target.getBoundingClientRect();
    const logical = toLogical(event.clientX - rect.left, event.clientY - rect.top);
    aimX = logical.x;
    aimY = logical.y;
    aimSeen = true;
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (PASS_KEY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    sprint = false;
  });
  target.addEventListener('pointermove', trackAim);
  target.addEventListener('pointerdown', (event) => {
    trackAim(event);
    if (event.button === 2) actions |= ACTION_PASS;
    else actions |= ACTION_SHOOT | ACTION_CONFIRM;
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Normalised steering direction from the held keys, or (0, 0) when none are held. */
    steering() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      const len = Math.hypot(x, y);
      return len === 0 ? { mx: 0, my: 0 } : { mx: x / len, my: y / len };
    },
    sprinting() {
      return sprint;
    },
    /** Where the pointer last aimed in logical coordinates, and whether it ever moved. */
    aim() {
      return { x: aimX, y: aimY, seen: aimSeen };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
