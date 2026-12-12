// Maze generation (recursive backtracker + braiding) and pathfinding (BFS).
// A cell is {x,y,walls:[N,E,S,W]}. Braiding removes some walls so loops exist:
// a wrong turn can be recovered, but the short way must still be found.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opp: 2 },
  { dx: 1, dy: 0, wall: 1, opp: 3 },
  { dx: 0, dy: 1, wall: 2, opp: 0 },
  { dx: -1, dy: 0, wall: 3, opp: 1 },
];

export function generateMaze(cols, rows, braid, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    cells.push({ x, y, walls: [true, true, true, true], seen: false });
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, 0)]; at(0, 0).seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const opts = DIRS.map(d => ({ d, n: at(cur.x + d.dx, cur.y + d.dy) })).filter(o => o.n && !o.n.seen);
    if (!opts.length) { stack.pop(); continue; }
    const { d, n } = opts[Math.floor(rng() * opts.length)];
    cur.walls[d.wall] = false; n.walls[d.opp] = false; n.seen = true; stack.push(n);
  }
  // Braid: knock through a few walls at dead ends to make loops.
  let opened = 0, guard = 0;
  while (opened < braid && guard++ < 400) {
    const c = cells[Math.floor(rng() * cells.length)];
    const dead = c.walls.filter(Boolean).length === 3;
    const d = DIRS[Math.floor(rng() * 4)];
    const n = at(c.x + d.dx, c.y + d.dy);
    if (n && c.walls[d.wall] && (dead || rng() < 0.3)) {
      c.walls[d.wall] = false; n.walls[d.opp] = false; opened++;
    }
  }
  for (const c of cells) delete c.seen;
  return { cols, rows, cells, at };
}

export function neighbours(maze, c) {
  const out = [];
  for (const d of DIRS) {
    if (c.walls[d.wall]) continue;
    const n = maze.at(c.x + d.dx, c.y + d.dy);
    if (n) out.push(n);
  }
  return out;
}

// BFS shortest path of cells from a to b, or null. blocked: Set of "x,y" to avoid.
export function findPath(maze, a, b, blocked) {
  const key = c => c.x + ',' + c.y;
  const prev = new Map([[key(a), null]]);
  const queue = [a];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === b.x && cur.y === b.y) {
      const path = [];
      let k = key(cur), node = cur;
      while (node) { path.unshift(node); node = prev.get(k); k = node ? key(node) : null; }
      return path;
    }
    for (const n of neighbours(maze, cur)) {
      const k = key(n);
      if (prev.has(k)) continue;
      if (blocked && blocked.has(k) && !(n.x === b.x && n.y === b.y)) continue;
      prev.set(k, cur); queue.push(n);
    }
  }
  return null;
}

export function distances(maze, from) {
  const dist = new Map([[from.x + ',' + from.y, 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(cur.x + ',' + cur.y);
    for (const n of neighbours(maze, cur)) {
      const k = n.x + ',' + n.y;
      if (!dist.has(k)) { dist.set(k, d + 1); queue.push(n); }
    }
  }
  return dist;
}
