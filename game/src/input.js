// Keyboard and pointer input. Held keys steer the catcher; one-shot presses (bank the word,
// pause) are queued as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. The mouse steers the catcher directly and a click banks.

export const ACTION_BANK = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CONFIRM = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const BANK = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target, onMouseMove) {
  let left = false;
  let right = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (BANK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BANK | ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    onMouseMove((event.clientX - rect.left) / rect.width);
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    onMouseMove((event.clientX - rect.left) / rect.width);
    actions |= ACTION_BANK | ACTION_CONFIRM;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
