// Mouse and keyboard input, in logical field coordinates. The game loop reads
// the pointer state each frame; tool actions live in main.js.
import { FIELD } from './config.js';

export const ACTION_PAUSE = 1;
export const ACTION_CLEAR = 2;
export const ACTION_GRAVITY = 4;
export const ACTION_WIND = 8;
export const ACTION_SOUND = 16;

export function createInput(canvas) {
  const pointer = {
    x: FIELD.width / 2, y: FIELD.height / 2,
    down: false, justPressed: false, justReleased: false,
    dragX: 0, dragY: 0, moved: false,
  };
  let actions = 0;
  let toolKey = null;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const pos = toLogical(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.dragX = pos.x;
    pointer.dragY = pos.y;
    pointer.down = true;
    pointer.justPressed = true;
    pointer.moved = false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const pos = toLogical(event);
    if (pointer.down && Math.hypot(pos.x - pointer.dragX, pos.y - pointer.dragY) > 6) pointer.moved = true;
    pointer.x = pos.x;
    pointer.y = pos.y;
  });
  canvas.addEventListener('pointerup', (event) => {
    const pos = toLogical(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.down = false;
    pointer.justReleased = true;
  });
  canvas.addEventListener('pointercancel', () => {
    pointer.down = false;
    pointer.justReleased = true;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space') {
      event.preventDefault();
      actions |= ACTION_PAUSE;
    } else if (event.key === 'c' || event.key === 'C') actions |= ACTION_CLEAR;
    else if (event.key === 'g' || event.key === 'G') actions |= ACTION_GRAVITY;
    else if (event.key === 'w' || event.key === 'W') actions |= ACTION_WIND;
    else if (event.key === 'm' || event.key === 'M') actions |= ACTION_SOUND;
    else if (/^[1-8]$/.test(event.key)) toolKey = event.key;
  });

  return {
    pointer,
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    takeToolKey() {
      const out = toolKey;
      toolKey = null;
      return out;
    },
    endFrame() {
      pointer.justPressed = false;
      pointer.justReleased = false;
    },
  };
}
