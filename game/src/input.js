// Keyboard and mouse: WASD/arrows walk, Shift dashes, Space flares the
// lantern, C chalks, P pauses, R restarts the garden, M mutes. Clicking a
// corridor walks there along the shortest path; buttons are clickable.
import { cellAtPoint } from './render.js';
import { clickTo, flare, chalkMark } from './world.js';
import { toggleMute } from './audio.js';

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

export function bindInput(canvas, g, actions) {
  const held = { dir: null, dash: false };
  const pressed = new Set();
  const refresh = () => {
    held.dir = null;
    for (const code of pressed) if (KEY_DIRS[code]) held.dir = KEY_DIRS[code];
    held.dash = pressed.has('ShiftLeft') || pressed.has('ShiftRight');
  };
  window.addEventListener('keydown', e => {
    if (KEY_DIRS[e.code] || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    pressed.add(e.code); refresh();
    if (e.code === 'Space') flare(g);
    if (e.code === 'KeyC') chalkMark(g);
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'KeyP' || e.code === 'Escape') actions.togglePause();
    if (e.code === 'KeyR') actions.restart();
    if (e.code === 'Enter' && g.screen !== 'play') actions.confirm();
  });
  window.addEventListener('keyup', e => { pressed.delete(e.code); refresh(); });
  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
    if (g.screen !== 'play') {
      const b = g.button;
      if (b && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) actions.confirm();
      return;
    }
    clickTo(g, cellAtPoint(g, mx, my));
  });
  return held;
}
