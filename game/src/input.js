// Keyboard + mouse, translated into a small event queue the main loop
// drains each frame. Coordinates arrive already converted to the game's
// 1280x800 logical space, so nothing downstream knows about window size.

export function createInput(canvas, toLogical) {
  const input = {
    holding: false,       // mouse button or SPACE currently down
    pointerX: 820,
    pointerY: 540,
    events: [],           // {type:'press'|'release'|'key', x, y, key}
  };
  let mouseDown = false;
  let spaceDown = false;
  const syncHolding = () => { input.holding = mouseDown || spaceDown; };

  canvas.addEventListener('pointermove', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.pointerX = p.x;
    input.pointerY = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.pointerX = p.x;
    input.pointerY = p.y;
    mouseDown = true;
    syncHolding();
    input.events.push({ type: 'press', x: p.x, y: p.y });
  });
  window.addEventListener('pointerup', (e) => {
    if (!mouseDown) return;
    mouseDown = false;
    syncHolding();
    const p = toLogical(e.clientX, e.clientY);
    input.events.push({ type: 'release', x: p.x, y: p.y });
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (key === ' ') {
      spaceDown = true;
      syncHolding();
      input.events.push({ type: 'press', x: input.pointerX, y: input.pointerY, key: 'space' });
      e.preventDefault();
      return;
    }
    input.events.push({ type: 'key', key });
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') {
      spaceDown = false;
      syncHolding();
      input.events.push({ type: 'release', x: input.pointerX, y: input.pointerY, key: 'space' });
    }
  });
  // Right-clicks are just enthusiasm; never let them open a menu mid-fight.
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}
