// Ember Ascent — keyboard and mouse input.
// One job: turn raw DOM events into a single intent object the world reads
// each step: steer (-1/0/1), burst (held), restart (edge), mute (edge).
export const KEY_LEFT = ['ArrowLeft', 'a', 'A'];
export const KEY_RIGHT = ['ArrowRight', 'd', 'D'];
export const KEY_BURST = ['ArrowUp', 'w', 'W', ' '];
export const KEY_RESTART = ['r', 'R', 'Enter'];
export const KEY_START = [' ', 'Enter'];
export const KEY_MUTE = ['m', 'M'];
export const KEY_PAUSE = ['p', 'P', 'Escape'];

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set(); // edges, consumed by the world each step
  let mouseX = null;
  let mouseDown = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.key);
    pressed.add(event.key);
    if (KEY_BURST.includes(event.key) || KEY_LEFT.includes(event.key) || KEY_RIGHT.includes(event.key)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    held.delete(event.key);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseDown = true;
    pressed.add('mouse');
  }
  function onMouseUp() {
    mouseDown = false;
  }
  function onBlur() {
    held.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  function has(keys) {
    return keys.some((key) => held.has(key));
  }
  function wasPressed(keys) {
    return keys.some((key) => pressed.has(key));
  }

  return {
    /** Intent for this step; call once per step, it clears the edge set. */
    readIntent() {
      const steer = (has(KEY_RIGHT) ? 1 : 0) - (has(KEY_LEFT) ? 1 : 0);
      const intent = {
        steer,
        burst: has(KEY_BURST) || mouseDown,
        mouseX,
        restart: wasPressed(KEY_RESTART),
        start: wasPressed(KEY_START),
        mute: wasPressed(KEY_MUTE),
        pause: wasPressed(KEY_PAUSE),
      };
      pressed.clear();
      return intent;
    },
  };
}
