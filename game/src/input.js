// Keyboard + mouse input, read once per frame by main.js. No game logic lives here:
// it only reports what the player is doing right now, including edge-triggered
// presses (shoot/pass/pause/confirm) that the loop consumes once.

export const ACTION_SHOOT = 'shoot';
export const ACTION_PASS = 'pass';
export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const released = new Set();
  const mouse = { x: 0, y: 0, clicked: false, rightClicked: false, rightHeld: false, rightReleased: false };

  function onKeyDown(e) {
    if (e.code === 'Space') e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
  }
  function onKeyUp(e) {
    held.delete(e.code);
    if (!e.repeat) released.add(e.code);
  }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    if (e.button === 0) mouse.clicked = true;
    if (e.button === 2) { mouse.rightClicked = true; mouse.rightHeld = true; }
  }
  function onMouseUp(e) {
    if (e.button === 2) { mouse.rightHeld = false; mouse.rightReleased = true; }
  }
  function onContextMenu(e) { e.preventDefault(); }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    /** Normalised move vector from WASD / arrow keys, (0,0) when idle. */
    moveVector() {
      let x = 0, y = 0;
      for (const code of held) {
        const v = MOVE_KEYS[code];
        if (v) { x += v[0]; y += v[1]; }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprinting() { return held.has('ShiftLeft') || held.has('ShiftRight'); },
    mousePosition() { return { x: mouse.x, y: mouse.y }; },
    /** True once when the player pressed shoot this frame (Space, J, or right-click). */
    shootPressed() {
      return this.consume(ACTION_SHOOT);
    },
    /** True while the shoot key / right mouse button is held down (charge a shot). */
    shootHeld() {
      return held.has('Space') || held.has('KeyJ') || mouse.rightHeld;
    },
    /** True once when the shoot key / right mouse button is released (fire the shot). */
    shootReleased() {
      if (released.has('Space') || released.has('KeyJ') || mouse.rightReleased) {
        released.delete('Space'); released.delete('KeyJ'); mouse.rightReleased = false;
        return true;
      }
      return false;
    },
    /** True once when the player pressed pass this frame (K, or left-click). */
    passPressed() {
      return this.consume(ACTION_PASS);
    },
    consume(action) {
      if (action === ACTION_SHOOT) {
        if (pressed.has('Space') || pressed.has('KeyJ') || mouse.rightClicked) {
          pressed.delete('Space'); pressed.delete('KeyJ'); mouse.rightClicked = false;
          return true;
        }
        return false;
      }
      if (action === ACTION_PASS) {
        if (pressed.has('KeyK') || mouse.clicked) {
          pressed.delete('KeyK'); mouse.clicked = false;
          return true;
        }
        return false;
      }
      if (action === ACTION_PAUSE) {
        if (pressed.has('KeyP') || pressed.has('Escape')) {
          pressed.delete('KeyP'); pressed.delete('Escape');
          return true;
        }
        return false;
      }
      if (action === ACTION_CONFIRM) {
        if (pressed.has('Enter') || pressed.has('Space') || mouse.clicked) {
          pressed.delete('Enter'); pressed.delete('Space'); mouse.clicked = false;
          return true;
        }
        return false;
      }
      return false;
    },
    /** Clear one-frame presses at the end of each frame so nothing fires twice. */
    endFrame() {
      pressed.clear();
      released.clear();
      mouse.clicked = false;
      mouse.rightClicked = false;
      mouse.rightReleased = false;
    },
  };
}
