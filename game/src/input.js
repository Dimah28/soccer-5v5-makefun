// input.js — keyboard + mouse. One job: turn raw events into game intent.
// The game reads this each tick; nothing here touches game state directly
// except through the callbacks main.js registers.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // Movement vector from WASD/arrows, normalised, in canvas space.
    moveX: 0,
    moveY: 0,
    sprint: false,
    // Click-to-pass: set for one tick when the player clicks the pitch.
    clickPass: null, // {x, y} in canvas coords, or null
    // Callbacks main.js wires up.
    onPass: null, // () => void — Space pressed
    onShootStart: null, // () => void — S / Enter pressed
    onShootRelease: null, // () => void — S / Enter released
    onRestart: null, // () => void — R pressed
    onPause: null, // () => void — P pressed
    onStart: null, // () => void — Enter/click on the title screen
    onAnyKey: null, // () => void — first gesture (wakes audio)
  };

  const KEYMAP = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };

  function recompute() {
    let x = 0;
    let y = 0;
    if (input.keys.has('left')) x -= 1;
    if (input.keys.has('right')) x += 1;
    if (input.keys.has('up')) y -= 1;
    if (input.keys.has('down')) y += 1;
    const len = Math.hypot(x, y) || 1;
    input.moveX = x / len;
    input.moveY = y / len;
    input.sprint = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    if (input.onAnyKey) input.onAnyKey();
    if (KEYMAP[e.code]) input.keys.add(KEYMAP[e.code]);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      if (input.onPass) input.onPass();
    }
    if (e.code === 'KeyS' || e.code === 'Enter') {
      if (input.onShootStart) input.onShootStart();
    }
    if (e.code === 'KeyR' && input.onRestart) input.onRestart();
    if (e.code === 'KeyP' && input.onPause) input.onPause();
    recompute();
  });

  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) input.keys.delete(KEYMAP[e.code]);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.keys.delete(e.code);
    if ((e.code === 'KeyS' || e.code === 'Enter') && input.onShootRelease) {
      input.onShootRelease();
    }
    recompute();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (input.onAnyKey) input.onAnyKey();
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * sx;
    const y = (e.clientY - rect.top) * sy;
    // A click on the title screen starts the match; in play it is a pass
    // toward the click (nearest teammate to the click receives it).
    if (input.onStart && input.onStart()) return;
    input.clickPass = { x, y };
  });

  window.addEventListener('blur', () => {
    input.keys.clear();
    recompute();
  });

  return input;
}
