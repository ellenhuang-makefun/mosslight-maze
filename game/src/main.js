// Mosslight Maze entry point: game loop, screen flow, screenshot staging.
import { newGame, startLevel, update } from './world.js';
import { draw } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';
import { LEVELS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const g = newGame(seed);

const actions = {
  confirm() {
    if (g.screen === 'start') { g.score = 0; g.hearts = 3; g.totalSteps = 0; g.totalTime = 0; startLevel(g, 0); }
    else if (g.screen === 'clear') startLevel(g, g.level + 1);
    else if (g.screen === 'won') { g.score = 0; g.hearts = 3; g.totalSteps = 0; g.totalTime = 0; g.seed++; startLevel(g, 0); }
    else if (g.screen === 'over') { g.hearts = 3; startLevel(g, g.level); }
    else if (g.screen === 'pause') g.screen = 'play';
  },
  togglePause() {
    if (g.screen === 'play') g.screen = 'pause';
    else if (g.screen === 'pause') g.screen = 'play';
  },
  restart() {
    if (g.screen === 'play' || g.screen === 'pause' || g.screen === 'over') {
      g.hearts = Math.max(g.hearts, 1);
      if (g.screen === 'over') g.hearts = 3;
      startLevel(g, g.level);
    }
  },
};

const held = bindInput(canvas, g, actions);
if (params.get('shot')) stageShot(g, params.get('shot'));
else stageShot(g, 'start');

// Fit the 1280x720 stage into the window, keeping aspect.
function fit() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(720 * scale) + 'px';
}
addEventListener('resize', fit); fit();

let last = performance.now();
function frame(now) {
  // Screenshot staging freezes the clock so the staged state renders exactly.
  const dt = params.get('shot') ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  update(g, dt, held);
  draw(ctx, g, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for playtesting in the console; harmless in play.
window.mosslight = { g, startLevel, LEVELS };
