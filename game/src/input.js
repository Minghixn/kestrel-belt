// Kestrel Belt — keyboard and mouse input.
// One job: turn keys and clicks into one tidy input state per frame.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    thrustX: 0, // -1..1, from WASD / arrows
    thrustY: 0,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    pressed: new Set(), // keys pressed since the last frame was read
  };

  const keyName = (event) => {
    const k = event.key;
    if (k === ' ') return 'Space';
    if (k.length === 1) return k.toLowerCase();
    return k;
  };

  window.addEventListener('keydown', (event) => {
    const k = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k) || k === ' ') {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(k);
    input.keys.add(k);
    updateThrust();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(keyName(event));
    updateThrust();
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
    updateThrust();
  });

  function updateThrust() {
    const left = input.keys.has('a') || input.keys.has('ArrowLeft');
    const right = input.keys.has('d') || input.keys.has('ArrowRight');
    const up = input.keys.has('w') || input.keys.has('ArrowUp');
    const down = input.keys.has('s') || input.keys.has('ArrowDown');
    input.thrustX = (right ? 1 : 0) - (left ? 1 : 0);
    input.thrustY = (down ? 1 : 0) - (up ? 1 : 0);
  }

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) input.mouseDown = true;
    if (event.button === 2) input.pressed.add('Scan');
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

/** Was `key` pressed since the last frame? Consumes it. */
export function wasPressed(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

/** Clear the per-frame pressed set at the end of a frame. */
export function endFrame(input) {
  input.pressed.clear();
}
