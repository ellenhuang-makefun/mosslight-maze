// Rendering: hedge garden board, lantern keeper, thorn sprites, the filling
// garden map, HUD (time, steps, score, keys, hearts) and every screen.
import { W, H, BOARD, PANEL, PALETTE as P, LEVELS } from './config.js';
import { mulberry32 } from './maze.js';

export function cellSize(g) {
  return Math.min(BOARD.w / g.cfg.cols, BOARD.h / g.cfg.rows);
}
export function boardOrigin(g) {
  const s = cellSize(g);
  return { x: BOARD.x + (BOARD.w - s * g.cfg.cols) / 2, y: BOARD.y + (BOARD.h - s * g.cfg.rows) / 2, s };
}
export function cellAtPoint(g, mx, my) {
  const { x, y, s } = boardOrigin(g);
  const cx = Math.floor((mx - x) / s), cy = Math.floor((my - y) / s);
  return g.maze ? g.maze.at(cx, cy) : null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.fillText(str, x, y);
}
const fmtTime = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// Deterministic decoration per cell so hedges look planted, not tiled.
function deco(seed, x, y) { return mulberry32(seed * 7919 + x * 131 + y * 17)(); }

function drawBoard(ctx, g, now) {
  const { x: ox, y: oy, s } = boardOrigin(g);
  const bw = s * g.cfg.cols, bh = s * g.cfg.rows;
  // Stone court under the hedge.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  rr(ctx, ox - 14, oy - 14, bw + 28, bh + 28, 18); ctx.fillStyle = '#0a2013'; ctx.fill();
  ctx.restore();
  rr(ctx, ox - 14, oy - 14, bw + 28, bh + 28, 18);
  ctx.strokeStyle = P.gold; ctx.lineWidth = 2; ctx.stroke();

  for (const c of g.maze.cells) {
    const cx = ox + c.x * s, cy = oy + c.y * s;
    const v = deco(g.seed + g.level, c.x, c.y);
    ctx.fillStyle = v < 0.5 ? P.stone : '#e2d2ae';
    ctx.fillRect(cx, cy, s + 0.5, s + 0.5);
    // Moss flecks and paving joints.
    ctx.fillStyle = 'rgba(120,150,90,.35)';
    ctx.beginPath(); ctx.arc(cx + s * (0.2 + v * 0.6), cy + s * (0.25 + ((v * 7) % 0.5)), s * 0.09, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(150,130,90,.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(cx + 0.5, cy + 0.5, s - 1, s - 1);
  }
  // Walked trail: soft footprints so a wrong turn is visible.
  ctx.fillStyle = 'rgba(242,193,78,.5)';
  for (const t of g.trail) {
    ctx.beginPath(); ctx.arc(ox + (t.x + 0.5) * s, oy + (t.y + 0.5) * s, s * 0.07, 0, 7); ctx.fill();
  }
  // Chalk marks.
  for (const k of g.chalk) {
    const [cx, cy] = k.split(',').map(Number);
    const x = ox + (cx + 0.5) * s, y = oy + (cy + 0.5) * s, r = s * 0.22;
    ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = Math.max(2, s * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
  }
  drawItems(ctx, g, ox, oy, s, now);
  drawHedges(ctx, g, ox, oy, s);
  drawExit(ctx, g, ox, oy, s, now);
  // Lantern light: warm pool around the keeper, gentle vignette at edges.
  const p = g.player;
  const px = ox + (p.px + (p.tx - p.px) * p.t + 0.5) * s;
  const py = oy + (p.py + (p.ty - p.py) * p.t + 0.5) * s;
  const grad = ctx.createRadialGradient(px, py, s * 1.2, px, py, s * 7.5);
  grad.addColorStop(0, 'rgba(255,190,90,.20)');
  grad.addColorStop(0.55, 'rgba(255,170,70,.05)');
  grad.addColorStop(1, 'rgba(6,24,14,.34)');
  ctx.fillStyle = grad; ctx.fillRect(ox - 14, oy - 14, bw + 28, bh + 28);
  for (const c of g.chasers) drawSprite(ctx, g, c, ox, oy, s, now);
  drawKeeper(ctx, g, ox, oy, s, now);
  // Particles.
  for (const pt of g.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(ox + pt.x * s, oy + pt.y * s, s * 0.08, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHedges(ctx, g, ox, oy, s) {
  const t = Math.max(7, s * 0.30); // hedge thickness
  ctx.lineCap = 'round';
  const seg = (x1, y1, x2, y2, seedv) => {
    ctx.strokeStyle = P.hedgeLo; ctx.lineWidth = t + 3;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = P.hedge; ctx.lineWidth = t;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    // Leaf bumps along the hedge.
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / (s * 0.34)));
    for (let i = 0; i <= n; i++) {
      const f = i / n, v = deco(seedv, i, Math.round(x1 + y1));
      const bx = x1 + (x2 - x1) * f + (v - 0.5) * t * 0.5;
      const by = y1 + (y2 - y1) * f + (((v * 13) % 1) - 0.5) * t * 0.5;
      ctx.fillStyle = v < 0.45 ? P.hedgeHi : (v < 0.8 ? '#276b3d' : '#3f9957');
      ctx.beginPath(); ctx.arc(bx, by, t * (0.34 + v * 0.18), 0, 7); ctx.fill();
      if (v > 0.86) { // a flower in the hedge
        ctx.fillStyle = v > 0.94 ? '#ffb3c8' : '#ffe08a';
        ctx.beginPath(); ctx.arc(bx, by, t * 0.13, 0, 7); ctx.fill();
      }
    }
  };
  for (const c of g.maze.cells) {
    const x = ox + c.x * s, y = oy + c.y * s;
    if (c.walls[0]) seg(x, y, x + s, y, c.x * 3 + c.y);
    if (c.walls[3]) seg(x, y, x, y + s, c.x + c.y * 5);
    if (c.y === g.cfg.rows - 1 && c.walls[2]) seg(x, y + s, x + s, y + s, c.x * 7);
    if (c.x === g.cfg.cols - 1 && c.walls[1]) seg(x + s, y, x + s, y + s, c.y * 11);
  }
}

function drawItems(ctx, g, ox, oy, s, now) {
  for (const th of g.thorns) {
    const x = ox + (th.x + 0.5) * s, y = oy + (th.y + 0.5) * s;
    ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = Math.max(2, s * 0.06); ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + th.x;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * s * 0.34, y + Math.sin(a) * s * 0.34); ctx.stroke();
    }
    ctx.fillStyle = P.red;
    ctx.beginPath(); ctx.arc(x, y, s * 0.09, 0, 7); ctx.fill();
  }
  for (const m of g.gems) {
    if (m.got) continue;
    const x = ox + (m.x + 0.5) * s, y = oy + (m.y + 0.5) * s + Math.sin(now / 380 + m.x) * s * 0.05;
    const r = s * 0.20;
    ctx.save(); ctx.shadowColor = P.teal; ctx.shadowBlur = 12;
    ctx.fillStyle = P.teal;
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.75, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.75, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.75, y); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const k of g.keys) {
    const x = ox + (k.x + 0.5) * s, y = oy + (k.y + 0.5) * s + Math.sin(now / 320 + k.y) * s * 0.05;
    const r = s * 0.20;
    ctx.save(); ctx.shadowColor = P.gold; ctx.shadowBlur = 16;
    ctx.strokeStyle = P.gold; ctx.lineWidth = Math.max(3, s * 0.09); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x - r * 0.5, y, r * 0.62, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + r * 0.1, y); ctx.lineTo(x + r * 1.25, y);
    ctx.moveTo(x + r * 0.85, y); ctx.lineTo(x + r * 0.85, y + r * 0.55);
    ctx.moveTo(x + r * 1.25, y); ctx.lineTo(x + r * 1.25, y + r * 0.7); ctx.stroke();
    ctx.restore();
    text(ctx, 'KEY', x, y - s * 0.42, Math.max(10, s * 0.26), '#8a5a00', 'center');
  }
}

function drawExit(ctx, g, ox, oy, s, now) {
  const x = ox + g.exit.x * s, y = oy + g.exit.y * s;
  const open = g.keysHeld >= g.cfg.keys;
  const pulse = 0.5 + 0.5 * Math.sin(now / 300);
  ctx.save();
  ctx.shadowColor = open ? '#ffd98a' : '#7a8a7a'; ctx.shadowBlur = open ? 26 + pulse * 14 : 6;
  const grad = ctx.createLinearGradient(x, y, x, y + s);
  grad.addColorStop(0, open ? '#fff3c4' : '#9aa78f');
  grad.addColorStop(1, open ? '#f2a93c' : '#5f705c');
  ctx.fillStyle = grad;
  rr(ctx, x + s * 0.10, y + s * 0.06, s * 0.80, s * 0.94, s * 0.36); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = Math.max(2.5, s * 0.07);
  rr(ctx, x + s * 0.10, y + s * 0.06, s * 0.80, s * 0.94, s * 0.36); ctx.stroke();
  // Crescent moon over the gate.
  ctx.fillStyle = open ? '#fff8e0' : '#cfd8c8';
  ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.34, s * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = open ? '#f7c65c' : '#7d8f76';
  ctx.beginPath(); ctx.arc(x + s * 0.58, y + s * 0.30, s * 0.14, 0, 7); ctx.fill();
  if (!open) { // padlock
    ctx.strokeStyle = '#3d2c14'; ctx.lineWidth = Math.max(2.5, s * 0.07);
    ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.62, s * 0.13, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#3d2c14';
    rr(ctx, x + s * 0.36, y + s * 0.62, s * 0.28, s * 0.24, 3); ctx.fill();
    ctx.fillStyle = P.gold;
    ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.74, s * 0.045, 0, 7); ctx.fill();
  } else {
    text(ctx, 'EXIT', x + s * 0.5, y + s * 0.78, Math.max(11, s * 0.30), '#5a3400', 'center');
  }
}

function drawKeeper(ctx, g, ox, oy, s, now) {
  const p = g.player;
  const fx = p.px + (p.tx - p.px) * p.t, fy = p.py + (p.ty - p.py) * p.t;
  const x = ox + (fx + 0.5) * s, y = oy + (fy + 0.5) * s;
  const bob = p.moving ? Math.abs(Math.sin(now / 90)) * s * 0.05 : Math.sin(now / 500) * s * 0.02;
  if (g.invuln > 0 && Math.floor(now / 110) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow + cloak + hood + face.
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.34, s * 0.26, s * 0.10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c93a26';
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.38 - bob);
  ctx.quadraticCurveTo(x + s * 0.34, y - s * 0.05 - bob, x + s * 0.28, y + s * 0.34);
  ctx.quadraticCurveTo(x, y + s * 0.44, x - s * 0.28, y + s * 0.34);
  ctx.quadraticCurveTo(x - s * 0.34, y - s * 0.05 - bob, x, y - s * 0.38 - bob);
  ctx.fill();
  ctx.strokeStyle = '#6e2417'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.stroke();
  ctx.fillStyle = '#8f3122';
  ctx.beginPath(); ctx.arc(x, y - s * 0.16 - bob, s * 0.24, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath(); ctx.arc(x + p.face * s * 0.03, y - s * 0.13 - bob, s * 0.165, 0, 7); ctx.fill();
  ctx.fillStyle = '#33231a';
  ctx.beginPath(); ctx.arc(x - s * 0.06 + p.face * s * 0.03, y - s * 0.15 - bob, s * 0.028, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 0.07 + p.face * s * 0.03, y - s * 0.15 - bob, s * 0.028, 0, 7); ctx.fill();
  ctx.strokeStyle = '#a35b3a'; ctx.lineWidth = Math.max(1.5, s * 0.035);
  ctx.beginPath(); ctx.arc(x + p.face * s * 0.03, y - s * 0.08 - bob, s * 0.06, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // Lantern in hand, swinging.
  const lx = x + p.face * s * 0.38, ly = y + s * 0.10 - bob + Math.sin(now / 240) * s * 0.03;
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath(); ctx.moveTo(x + p.face * s * 0.20, y + s * 0.02 - bob); ctx.lineTo(lx, ly - s * 0.16); ctx.stroke();
  ctx.save(); ctx.shadowColor = '#ffbe5a'; ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffcf6e';
  rr(ctx, lx - s * 0.11, ly - s * 0.15, s * 0.22, s * 0.30, s * 0.05); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = Math.max(2, s * 0.045);
  rr(ctx, lx - s * 0.11, ly - s * 0.15, s * 0.22, s * 0.30, s * 0.05); ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(lx, ly, s * 0.055, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawSprite(ctx, g, c, ox, oy, s, now) {
  const fx = c.px + (c.tx - c.px) * c.t, fy = c.py + (c.ty - c.py) * c.t;
  const x = ox + (fx + 0.5) * s, y = oy + (fy + 0.5) * s + Math.sin(now / 200 + c.x * 2) * s * 0.04;
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.32, s * 0.24, s * 0.09, 0, 0, 7); ctx.fill();
  // Spiky thorn body.
  ctx.fillStyle = c.stun > 0 ? '#6d7a5f' : '#3d2b4f';
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + now / 900;
    const r = s * (i % 2 ? 0.24 : 0.40);
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.stun > 0 ? '#8a9a7a' : '#57406e';
  ctx.beginPath(); ctx.arc(x, y, s * 0.24, 0, 7); ctx.fill();
  // Eyes: angry slits, or dizzy spirals when stunned.
  if (c.stun > 0) {
    text(ctx, '✕ ✕', x, y - s * 0.02, Math.max(11, s * 0.30), '#fff3c4', 'center');
    text(ctx, 'STUNNED', x, y - s * 0.48, Math.max(9, s * 0.22), '#5a6b4a', 'center');
  } else {
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.ellipse(x - s * 0.09, y - s * 0.04, s * 0.055, s * 0.085, 0.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + s * 0.09, y - s * 0.04, s * 0.055, s * 0.085, -0.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = Math.max(2, s * 0.045); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y + s * 0.16, s * 0.10, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
  }
}

// The garden map: blank parchment that fills in cell by cell as you explore.
function drawMap(ctx, g) {
  const x = PANEL.x + 18, y = PANEL.y + 118, w = PANEL.w - 36, h = 196;
  text(ctx, 'GARDEN MAP — fills as you walk', PANEL.x + PANEL.w / 2, y - 16, 14, P.gold, 'center');
  rr(ctx, x - 6, y - 6, w + 12, h + 12, 10);
  ctx.fillStyle = '#e9dcba'; ctx.fill();
  ctx.strokeStyle = '#8a6b3a'; ctx.lineWidth = 2; ctx.stroke();
  const cw = w / g.cfg.cols, ch = h / g.cfg.rows;
  for (const c of g.maze.cells) {
    const cx = x + c.x * cw, cy = y + c.y * ch;
    if (!g.explored.has(c.x + ',' + c.y)) {
      ctx.fillStyle = '#cbbd97'; ctx.fillRect(cx, cy, cw, ch);
      continue;
    }
    ctx.fillStyle = '#f7efD8'; ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = P.hedge; ctx.lineWidth = Math.max(1.6, cw * 0.22); ctx.lineCap = 'round';
    ctx.beginPath();
    if (c.walls[0]) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy); }
    if (c.walls[3]) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + ch); }
    if (c.walls[2]) { ctx.moveTo(cx, cy + ch); ctx.lineTo(cx + cw, cy + ch); }
    if (c.walls[1]) { ctx.moveTo(cx + cw, cy); ctx.lineTo(cx + cw, cy + ch); }
    ctx.stroke();
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + (cx + 0.5) * cw, y + (cy + 0.5) * ch, r, 0, 7); ctx.fill();
  };
  for (const k of g.keys) if (g.explored.has(k.x + ',' + k.y)) dot(k.x, k.y, '#d99400', 4);
  for (const m of g.gems) if (!m.got && g.explored.has(m.x + ',' + m.y)) dot(m.x, m.y, P.teal, 3);
  dot(g.exit.x, g.exit.y, g.keysHeld >= g.cfg.keys ? '#f2a93c' : '#7a8a7a', 5.5);
  ctx.strokeStyle = '#5a3400'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x + (g.exit.x + 0.5) * cw, y + (g.exit.y + 0.5) * ch, 5.5, 0, 7); ctx.stroke();
  const exploredPct = Math.round(100 * g.explored.size / (g.cfg.cols * g.cfg.rows));
  dot(g.player.x, g.player.y, '#b8432f', 5);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(x + (g.player.x + 0.5) * cw, y + (g.player.y + 0.5) * ch, 5, 0, 7); ctx.stroke();
  text(ctx, `explored ${exploredPct}%   ·   ● you   ● gate   ● key`, PANEL.x + PANEL.w / 2, y + h + 24, 13, '#cfe3cf', 'center', 'normal');
}

function drawHud(ctx, g) {
  // Top bar: title, garden, timer, steps, score, hearts.
  const grad = ctx.createLinearGradient(0, 0, 0, 84);
  grad.addColorStop(0, '#173d26'); grad.addColorStop(1, '#0e2a19');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, 84);
  ctx.fillStyle = P.gold; ctx.fillRect(0, 84, W, 3);
  text(ctx, '🌿 MOSSLIGHT MAZE', 28, 30, 27, P.paper);
  text(ctx, g.cfg ? g.cfg.name : '', 28, 62, 16, '#a9cfae', 'left', 'normal');
  const stat = (label, value, x, color = P.paper) => {
    text(ctx, label, x, 24, 13, '#8fb996', 'center');
    text(ctx, value, x, 54, 27, color, 'center');
  };
  const urgent = g.timeLeft !== undefined && g.timeLeft < 30 && g.screen === 'play';
  stat('TIME LEFT', g.timeLeft !== undefined ? fmtTime(Math.max(0, g.timeLeft)) : '--:--', 560, urgent ? '#ff7a5c' : P.paper);
  stat('STEPS', String(g.steps || 0), 680);
  stat('PAR', String(g.par || 0), 770, '#a9cfae');
  stat('SCORE', String(g.score), 880, P.gold);
  // Hearts.
  for (let i = 0; i < 3; i++) {
    text(ctx, i < g.hearts ? '♥' : '♡', 1010 + i * 38, 42, 34, i < g.hearts ? '#ff6b5c' : '#4a6b52', 'center');
  }
  text(ctx, g.best ? `best ${g.best}` : '', 1150, 66, 14, '#8fb996', 'center', 'normal');
}

function drawPanel(ctx, g, now) {
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fillStyle = P.panel; ctx.fill();
  ctx.strokeStyle = P.panelLine; ctx.lineWidth = 2; ctx.stroke();
  const cx = PANEL.x + PANEL.w / 2;
  text(ctx, 'OBJECTIVE', cx, PANEL.y + 26, 14, P.gold, 'center');
  const need = g.cfg.keys - g.keysHeld;
  text(ctx, need > 0 ? `Find ${need} brass key${need > 1 ? 's' : ''}` : 'Gate open — reach the glow!',
    cx, PANEL.y + 52, 19, P.paper, 'center');
  // Key + gem counters with icons.
  for (let i = 0; i < g.cfg.keys; i++) {
    text(ctx, '⚷', PANEL.x + 62 + i * 34, PANEL.y + 84, 26, i < g.keysHeld ? P.gold : '#41584a', 'center');
  }
  text(ctx, `◆ ${g.gemsGot}/${g.cfg.gems}`, PANEL.x + PANEL.w - 62, PANEL.y + 84, 19, P.teal, 'center');
  drawMap(ctx, g);
  // Meters: dash stamina + lantern flare cooldown.
  const meter = (label, frac, y, color, hint) => {
    text(ctx, label, PANEL.x + 20, y, 13, '#a9cfae');
    text(ctx, hint, PANEL.x + PANEL.w - 20, y, 12, '#7fa58a', 'right', 'normal');
    rr(ctx, PANEL.x + 20, y + 12, PANEL.w - 40, 12, 6);
    ctx.fillStyle = '#0a1f12'; ctx.fill();
    if (frac > 0.01) {
      rr(ctx, PANEL.x + 20, y + 12, (PANEL.w - 40) * Math.min(1, frac), 12, 6);
      ctx.fillStyle = color; ctx.fill();
    }
  };
  meter('DASH STAMINA', g.stamina, PANEL.y + 372, P.teal, 'hold Shift');
  meter('LANTERN FLARE', g.flareCd > 0 ? 1 - g.flareCd / 6 : 1, PANEL.y + 420,
    g.flareCd > 0 ? '#8a6b3a' : P.gold, g.flareCd > 0 ? `${g.flareCd.toFixed(0)}s` : 'Space — stuns sprites');
  // Controls card.
  const cy = PANEL.y + 478;
  rr(ctx, PANEL.x + 16, cy, PANEL.w - 32, 104, 10);
  ctx.fillStyle = 'rgba(244,234,210,.07)'; ctx.fill();
  const lines = [
    'WASD / arrows — walk the hedge',
    'Click a path — walk there',
    'C — chalk-mark a dead end',
    'P pause · R restart · M mute',
  ];
  lines.forEach((l, i) => text(ctx, l, cx, cy + 20 + i * 24, 15, '#d8e8d8', 'center', 'normal'));
}

function overlay(ctx, title, lines, button) {
  ctx.fillStyle = 'rgba(8,26,16,.72)'; ctx.fillRect(0, 84, W, H - 84);
  const bw = 620, bh = 120 + lines.length * 34 + 84;
  const x = (W - bw) / 2, y = (H - bh) / 2 + 30;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 30;
  rr(ctx, x, y, bw, bh, 20); ctx.fillStyle = '#f4ead2'; ctx.fill(); ctx.restore();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 3; rr(ctx, x, y, bw, bh, 20); ctx.stroke();
  text(ctx, title, W / 2, y + 52, 40, '#173d26', 'center');
  lines.forEach((l, i) => text(ctx, l, W / 2, y + 104 + i * 34, 19, '#3d4a3a', 'center', 'normal'));
  const by = y + bh - 66;
  rr(ctx, W / 2 - 150, by - 26, 300, 52, 26); ctx.fillStyle = '#1e5631'; ctx.fill();
  text(ctx, button, W / 2, by, 21, '#fff8e6', 'center');
  return { x: W / 2 - 150, y: by - 26, w: 300, h: 52 };
}

export function draw(ctx, g, now) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#10291a'); bg.addColorStop(1, '#081a10');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake * 14, (Math.random() - 0.5) * g.shake * 14);
  if (g.maze) { drawBoard(ctx, g, now); drawPanel(ctx, g, now); }
  ctx.restore();
  drawHud(ctx, g);
  if (g.flash > 0) { ctx.fillStyle = `rgba(255,190,90,${g.flash * 0.5})`; ctx.fillRect(0, 0, W, H); }
  // Message ribbon over the board.
  if (g.messageT > 0 && g.screen === 'play') {
    const w = Math.min(860, 40 + g.message.length * 9.2);
    rr(ctx, BOARD.x + (BOARD.w - w) / 2, BOARD.y + BOARD.h - 48, w, 40, 20);
    ctx.fillStyle = 'rgba(16,35,26,.92)'; ctx.fill();
    ctx.strokeStyle = P.gold; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, g.message, BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 28, 17, '#fff3d6', 'center', 'normal');
  }
  g.button = null;
  if (g.screen === 'start') {
    g.button = overlay(ctx, '🌿 Mosslight Maze', [
      'Five hedge gardens. Brass keys hide in dead ends,',
      'thorn sprites hunt your lantern light, and the',
      'Moon Gate only opens with every key in hand.',
      'Your map fills in as you walk — chalk the dead ends,',
      'flare the sprites, and beat the clock.',
      'WASD / arrows or click a path · Shift dash · Space flare',
    ], '▶  Enter Garden 1');
  } else if (g.screen === 'clear') {
    const b = g.levelBonus;
    g.button = overlay(ctx, '✦ Gate reached!', [
      `${g.cfg.name} cleared in ${g.steps} steps (par ${g.par}).`,
      `Garden bonus 500 · time +${b.timeBonus} · route +${b.stepBonus} · gems +${b.gemBonus}`,
      `Score ${g.score} · hearts ${'♥'.repeat(g.hearts)}`,
      LEVELS[g.level + 1].note,
    ], `▶  ${LEVELS[g.level + 1].name.split('·')[0].trim()}`);
  } else if (g.screen === 'won') {
    g.button = overlay(ctx, '☾ The Moon Gate opens', [
      `All five gardens cleared — ${g.totalSteps} steps in ${fmtTime(g.totalTime)}.`,
      `Final score ${g.score}${g.score >= g.best ? ' — a new best!' : ` · best ${g.best}`}`,
      'The keeper hangs the lantern by the gate. Dawn, at last.',
    ], '▶  Play again');
  } else if (g.screen === 'over') {
    g.button = overlay(ctx, 'The lantern went out', [
      g.hearts <= 0 ? 'The thorn sprites took the last heart.' : 'Time ran out in the hedge.',
      `${g.cfg.name} · ${g.steps} steps · score ${g.score}`,
      'Chalk dead ends, flare early, and watch the map fill.',
    ], '▶  Try this garden again');
  } else if (g.screen === 'pause') {
    g.button = overlay(ctx, 'Paused', ['The hedge waits. So do the sprites.'], '▶  Keep walking');
  }
}
