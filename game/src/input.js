// Keyboard and pointer input. Held keys give throttle/steer/handbrake every frame; one-shot
// presses (confirm, pause, restart) are queued as bit flags and taken once by the loop.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const HANDBRAKE = new Set(['Space', 'ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);

export function createInput(target) {
  const held = { left: false, right: false, up: false, down: false, handbrake: false };
  let actions = 0;
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (HANDBRAKE.has(event.code)) held.handbrake = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (RESTART.has(event.code)) { if (!event.repeat) actions |= ACTION_RESTART; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (HANDBRAKE.has(event.code)) held.handbrake = false;
  });
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = held.handbrake = false;
    pointer = null;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    const rect = target.getBoundingClientRect();
    pointer = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  });
  target.addEventListener('pointermove', (event) => {
    if (!pointer) return;
    const rect = target.getBoundingClientRect();
    pointer = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  });
  const release = () => { pointer = null; };
  target.addEventListener('pointerup', release);
  target.addEventListener('pointercancel', release);

  return {
    /** Current driving controls: throttle -1..1, steer -1..1, handbrake held. */
    controls() {
      let throttle = (held.up ? 1 : 0) - (held.down ? 1 : 0);
      let steer = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      if (pointer) {
        if (pointer.y < 0.45) throttle = 1;
        else if (pointer.y > 0.75) throttle = -1;
        if (pointer.x < 0.42) steer = -1;
        else if (pointer.x > 0.58) steer = 1;
      }
      return { throttle, steer, handbrake: held.handbrake };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
