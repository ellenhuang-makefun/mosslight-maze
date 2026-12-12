// Screenshot staging (?shot=cover|start|deep|won): real game states reached
// by walking the solution, so every screenshot is the game's own render.
import { startLevel, say, burst } from './world.js';
import { findPath } from './maze.js';

function walkAlong(g, path, upto) {
  for (let i = 0; i <= upto && i < path.length; i++) {
    const c = path[i];
    g.player.x = g.player.px = g.player.tx = c.x;
    g.player.y = g.player.py = g.player.ty = c.y;
    g.trail.push({ x: c.x, y: c.y });
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 3) continue;
      const n = g.maze.at(c.x + dx, c.y + dy);
      if (n) g.explored.add(n.x + ',' + n.y);
    }
  }
  g.steps = upto + 9; g.totalSteps = g.steps;
}

export function stageShot(g, kind) {
  if (kind === 'start') {
    startLevel(g, 0); g.screen = 'start';
    walkAlong(g, g.solution, Math.floor(g.solution.length * 0.35));
    g.score = 0; g.steps = 0; g.timeLeft = g.cfg.time;
    return;
  }
  if (kind === 'cover') {
    // Mid-run in Garden 2: one key in hand, sprite close, map half filled.
    startLevel(g, 1);
    walkAlong(g, g.solution, Math.floor(g.solution.length * 0.55));
    g.keysHeld = 1; g.keys = [];
    g.gemsGot = 4; g.gems.slice(0, 4).forEach(m => m.got = true);
    g.score = 1240; g.timeLeft = 96; g.hearts = 3;
    const near = g.solution[Math.min(g.solution.length - 1, Math.floor(g.solution.length * 0.55) + 4)];
    if (g.chasers[0]) Object.assign(g.chasers[0], { x: near.x, y: near.y, px: near.x, py: near.y, tx: near.x, ty: near.y, t: 1 });
    g.chalk.add(g.solution[3].x + ',' + g.solution[3].y);
    say(g, 'Key in hand — the Moon Gate is open. A thorn sprite is close: Space to flare!', 99);
    return;
  }
  if (kind === 'deep') {
    // Garden 4, deep in: two locks, sprites stunned by a flare, map mostly drawn.
    startLevel(g, 3);
    walkAlong(g, g.solution, Math.floor(g.solution.length * 0.72));
    g.keysHeld = 1; g.keys = g.keys.slice(0, 1);
    g.gemsGot = 7; g.gems.slice(0, 7).forEach(m => m.got = true);
    g.score = 3860; g.timeLeft = 74; g.hearts = 2; g.flareCd = 4.2; g.stamina = 0.55;
    g.chasers.forEach((c, i) => {
      const cell = g.solution[Math.max(0, Math.floor(g.solution.length * 0.72) - 3 - i * 5)];
      Object.assign(c, { x: cell.x, y: cell.y, px: cell.x, py: cell.y, tx: cell.x, ty: cell.y, t: 1, stun: i === 0 ? 2.4 : 0 });
    });
    say(g, 'Lantern flare! One sprite stunned — one more key hides in a dead end.', 99);
    return;
  }
  if (kind === 'won') {
    startLevel(g, 4);
    walkAlong(g, g.solution, g.solution.length - 1);
    g.keysHeld = 3; g.keys = []; g.gemsGot = 11;
    g.gems.slice(0, 11).forEach(m => m.got = true);
    g.score = 9120; g.best = 9120; g.totalSteps = 412; g.totalTime = 754;
    g.timeLeft = 88; g.screen = 'won';
    burst(g, g.exit.x, g.exit.y, '#f2c14e', 30);
    return;
  }
  // Default: a fresh Garden 1 behind the start card.
  startLevel(g, 0); g.screen = 'start';
}
