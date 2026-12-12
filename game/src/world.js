// World state and rules: gardens, keys and locked gates, gems, thorn sprites,
// lantern flare, chalk marks, dash stamina, timer, steps and score.
import { LEVELS } from './config.js';
import { generateMaze, findPath, distances, mulberry32, neighbours } from './maze.js';
import { sfx } from './audio.js';

export function newGame(seed = 7) {
  return {
    seed, screen: 'start', level: 0, score: 0, totalSteps: 0, totalTime: 0,
    hearts: 3, message: '', messageT: 0, shake: 0, flash: 0, particles: [],
    best: Number(localStorage.getItem('mosslight-best') || 0),
  };
}

export function startLevel(g, levelIdx) {
  const cfg = LEVELS[levelIdx];
  const rng = mulberry32(g.seed * 1000 + levelIdx * 137 + 11);
  const maze = generateMaze(cfg.cols, cfg.rows, cfg.braid, rng);
  const start = maze.at(0, cfg.rows - 1);
  const exit = maze.at(cfg.cols - 1, 0);
  const dist = distances(maze, start);
  const solution = findPath(maze, start, exit);
  const solSet = new Set(solution.map(c => c.x + ',' + c.y));

  // Place keys in far dead ends off the solution, gems spread out, thorns on
  // tempting shortcuts, chasers far from the start. Everything reachable.
  const deadEnds = maze.cells.filter(c =>
    c.walls.filter(Boolean).length === 3 && c !== start && c !== exit);
  const shuffled = [...maze.cells].sort(() => rng() - 0.5);
  const far = (c, d) => (dist.get(c.x + ',' + c.y) || 0) >= d;
  const taken = new Set([start.x + ',' + start.y, exit.x + ',' + exit.y]);
  const place = (pool, n, minDist) => {
    const out = [];
    for (const c of pool) {
      if (out.length >= n) break;
      const k = c.x + ',' + c.y;
      if (taken.has(k) || !far(c, minDist)) continue;
      taken.add(k); out.push({ x: c.x, y: c.y });
    }
    return out;
  };
  const keys = place([...deadEnds].sort(() => rng() - 0.5).concat(shuffled), cfg.keys, 6);
  const gems = place(shuffled, cfg.gems, 3).map(p => ({ ...p, got: false }));
  const thorns = place(shuffled, cfg.thorns, 5);
  const chasers = place(shuffled.filter(c => far(c, Math.floor(cfg.cols * 0.7))), cfg.chasers, 8)
    .map(p => ({ x: p.x, y: p.y, px: p.x, py: p.y, tx: p.x, ty: p.y, t: 1, stun: 0, wait: rng() * 0.6 }));

  Object.assign(g, {
    screen: 'play', level: levelIdx, cfg, maze, start, exit, solution,
    keys, gems, thorns, chasers,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, tx: start.x, ty: start.y, t: 1, face: 1, moving: false },
    keysHeld: 0, keysUsed: 0, gemsGot: 0, steps: 0, timeLeft: cfg.time, elapsed: 0,
    explored: new Set(), chalk: new Set(), trail: [], stamina: 1, flareCd: 0,
    invuln: 0, clickPath: [], par: solution.length,
  });
  reveal(g, start);
  say(g, cfg.note, 4.5);
  return g;
}

export function say(g, text, secs = 2.6) { g.message = text; g.messageT = secs; }

function reveal(g, cell) {
  // The garden map fills in as you walk: reveal a small radius around you.
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (Math.abs(dx) + Math.abs(dy) > 3) continue;
    const c = g.maze.at(cell.x + dx, cell.y + dy);
    if (c) g.explored.add(c.x + ',' + c.y);
  }
}

export function cellOf(g, p) { return g.maze.at(p.x, p.y); }

export function tryMove(g, dx, dy) {
  if (g.screen !== 'play' || g.player.moving) return false;
  const cur = cellOf(g, g.player);
  const dirIdx = dy === -1 ? 0 : dx === 1 ? 1 : dy === 1 ? 2 : 3;
  if (cur.walls[dirIdx]) { sfx.bump(); g.shake = Math.max(g.shake, 0.12); return false; }
  const next = g.maze.at(cur.x + dx, cur.y + dy);
  if (!next) return false;
  // The exit gate is locked until every key of this garden is in hand.
  if (next.x === g.exit.x && next.y === g.exit.y && g.keysHeld < g.cfg.keys) {
    sfx.locked();
    say(g, `The Moon Gate is locked — ${g.cfg.keys - g.keysHeld} key${g.cfg.keys - g.keysHeld > 1 ? 's' : ''} still hidden in the hedge.`);
    g.shake = Math.max(g.shake, 0.18);
    return false;
  }
  const p = g.player;
  p.px = p.x; p.py = p.y; p.tx = next.x; p.ty = next.y; p.t = 0; p.moving = true;
  if (dx) p.face = dx;
  g.steps++; g.totalSteps++;
  return true;
}

function arrive(g) {
  const p = g.player;
  p.x = p.tx; p.y = p.ty; p.moving = false;
  const cell = cellOf(g, p);
  reveal(g, cell);
  g.trail.push({ x: p.x, y: p.y });
  if (g.trail.length > 60) g.trail.shift();
  sfx.step();

  const ki = g.keys.findIndex(k => k.x === p.x && k.y === p.y);
  if (ki >= 0) {
    g.keys.splice(ki, 1); g.keysHeld++; g.score += 150; sfx.key();
    burst(g, p.x, p.y, '#f2c14e', 16);
    say(g, g.keysHeld >= g.cfg.keys
      ? 'Last key found — the Moon Gate is open. Run for the glow!'
      : `Brass key ${g.keysHeld} of ${g.cfg.keys}. The hedge rustles…`);
  }
  const gem = g.gems.find(m => !m.got && m.x === p.x && m.y === p.y);
  if (gem) { gem.got = true; g.gemsGot++; g.score += 60; sfx.gem(); burst(g, p.x, p.y, '#37c8a3', 12); }

  if (g.thorns.some(t => t.x === p.x && t.y === p.y) && g.invuln <= 0) hurt(g, 'Thorns! −8 seconds and a heart.');
  if (p.x === g.exit.x && p.y === g.exit.y) finishLevel(g);
}

export function hurt(g, why) {
  if (g.invuln > 0 || g.screen !== 'play') return;
  g.hearts--; g.invuln = 1.6; g.timeLeft = Math.max(0, g.timeLeft - 8);
  g.shake = 0.45; g.flash = 0.35; sfx.hurt();
  burst(g, g.player.x, g.player.y, '#e4572e', 18);
  if (g.hearts <= 0) { g.screen = 'over'; sfx.lose(); }
  else say(g, why + ` ${g.hearts} heart${g.hearts > 1 ? 's' : ''} left.`);
}

export function flare(g) {
  if (g.screen !== 'play' || g.flareCd > 0) return;
  g.flareCd = 6; g.flash = Math.max(g.flash, 0.25); sfx.flare();
  let stunned = 0;
  for (const c of g.chasers) {
    const d = Math.abs(c.x - g.player.x) + Math.abs(c.y - g.player.y);
    if (d <= 4) { c.stun = 3.2; stunned++; burst(g, c.x, c.y, '#ffd98a', 14); }
  }
  say(g, stunned ? `Lantern flare! ${stunned} thorn sprite${stunned > 1 ? 's' : ''} stunned.` : 'Lantern flare — nothing close enough to stun.');
}

export function chalkMark(g) {
  if (g.screen !== 'play') return;
  const k = g.player.x + ',' + g.player.y;
  if (g.chalk.has(k)) g.chalk.delete(k); else g.chalk.add(k);
  sfx.chalk();
}

export function burst(g, cx, cy, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 0.6 + Math.random() * 1.8;
    g.particles.push({ x: cx + 0.5, y: cy + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 0.7 + Math.random() * 0.5, color });
  }
}

function finishLevel(g) {
  const timeBonus = Math.round(g.timeLeft) * 5;
  const stepBonus = Math.max(0, (g.par * 2 - g.steps)) * 4;
  const gemBonus = g.gemsGot * 40;
  g.levelBonus = { timeBonus, stepBonus, gemBonus, total: 500 + timeBonus + stepBonus + gemBonus };
  g.score += g.levelBonus.total;
  g.totalTime += g.elapsed;
  sfx.gate(); setTimeout(() => sfx.win(), 250);
  burst(g, g.exit.x, g.exit.y, '#f2c14e', 42);
  g.screen = g.level >= LEVELS.length - 1 ? 'won' : 'clear';
  if (g.screen === 'won' && g.score > g.best) {
    g.best = g.score;
    try { localStorage.setItem('mosslight-best', String(g.best)); } catch {}
  }
}

function moveChaser(g, c, dt) {
  if (c.stun > 0) { c.stun -= dt; return; }
  if (c.t < 1) { c.t = Math.min(1, c.t + dt * 2.1); return; }
  c.x = c.tx; c.y = c.ty;
  c.wait -= dt;
  if (c.wait > 0) return;
  c.wait = 0.34;
  const here = g.maze.at(c.x, c.y);
  const distToPlayer = Math.abs(c.x - g.player.x) + Math.abs(c.y - g.player.y);
  let next = null;
  if (distToPlayer <= 7) {
    // Hunt: follow the shortest path toward the lantern light.
    const path = findPath(g.maze, here, cellOf(g, g.player));
    if (path && path.length > 1) next = path[1];
  }
  if (!next) {
    const opts = neighbours(g.maze, here);
    next = opts[Math.floor(Math.random() * opts.length)] || here;
  }
  c.px = c.x; c.py = c.y; c.tx = next.x; c.ty = next.y; c.t = 0;
}

export function update(g, dt, held) {
  g.messageT = Math.max(0, g.messageT - dt);
  g.shake = Math.max(0, g.shake - dt);
  g.flash = Math.max(0, g.flash - dt * 1.6);
  for (const pt of g.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 2.2 * dt; pt.life -= dt; }
  g.particles = g.particles.filter(p => p.life > 0);
  if (g.screen !== 'play') return;

  g.elapsed += dt;
  g.timeLeft -= dt;
  g.flareCd = Math.max(0, g.flareCd - dt);
  g.invuln = Math.max(0, g.invuln - dt);
  if (g.timeLeft <= 0) { g.timeLeft = 0; g.screen = 'over'; sfx.lose(); say(g, 'The lantern went out.'); return; }

  const dashing = held.dash && g.stamina > 0.05;
  g.stamina = Math.max(0, Math.min(1, g.stamina + (dashing && g.player.moving ? -dt * 0.55 : dt * 0.3)));

  const p = g.player;
  if (p.moving) {
    p.t = Math.min(1, p.t + dt * (dashing ? 7.5 : 4.6));
    if (p.t >= 1) arrive(g);
  } else if (g.clickPath.length) {
    const n = g.clickPath[0];
    if (tryMove(g, n.x - p.x, n.y - p.y)) g.clickPath.shift();
    else g.clickPath = [];
  } else if (held.dir) {
    tryMove(g, held.dir[0], held.dir[1]);
  }

  for (const c of g.chasers) {
    moveChaser(g, c, dt);
    const cx = c.px + (c.tx - c.px) * c.t, cy = c.py + (c.ty - c.py) * c.t;
    const px = p.px + (p.tx - p.px) * p.t, py = p.py + (p.ty - p.py) * p.t;
    if (Math.hypot(cx - px, cy - py) < 0.45 && c.stun <= 0) hurt(g, 'A thorn sprite caught you!');
  }
}

export function clickTo(g, cell) {
  if (g.screen !== 'play' || !cell) return;
  const from = cellOf(g, g.player);
  if (cell.x === from.x && cell.y === from.y) return;
  // Clicking the locked gate walks you to its doorstep and tells you why.
  const target = (cell.x === g.exit.x && cell.y === g.exit.y && g.keysHeld < g.cfg.keys)
    ? neighbours(g.maze, g.exit)[0] : cell;
  const path = findPath(g.maze, from, target);
  if (path && path.length > 1) g.clickPath = path.slice(1);
}
