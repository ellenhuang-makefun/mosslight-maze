// Mosslight Maze: five hedge gardens, each harder for a reason.
// Level table: size grows, then keys, then chasers, then thorns, then all at once.
export const W = 1280, H = 720;
export const BOARD = { x: 28, y: 92, w: 900, h: 600 };
export const PANEL = { x: 952, y: 92, w: 300, h: 600 };

export const LEVELS = [
  { name: 'Garden 1 · First Light', cols: 15, rows: 11, keys: 1, gems: 6,  chasers: 0, thorns: 0,  time: 150, braid: 3,
    note: 'Find the brass key, then reach the glowing gate.' },
  { name: 'Garden 2 · Thorn Corner', cols: 17, rows: 13, keys: 1, gems: 8,  chasers: 1, thorns: 4,  time: 170, braid: 4,
    note: 'A thorn sprite patrols. Space flares your lantern to stun it.' },
  { name: 'Garden 3 · Two Locks', cols: 19, rows: 13, keys: 2, gems: 10, chasers: 2, thorns: 6,  time: 200, braid: 5,
    note: 'Two keys, two gates. Chalk (C) marks a dead end you never repeat.' },
  { name: 'Garden 4 · The Long Hedge', cols: 21, rows: 15, keys: 2, gems: 12, chasers: 3, thorns: 10, time: 230, braid: 6,
    note: 'Sprites hunt by scent when close. Shift dashes, but costs stamina.' },
  { name: 'Garden 5 · Moon Gate', cols: 23, rows: 15, keys: 3, gems: 14, chasers: 4, thorns: 14, time: 270, braid: 8,
    note: 'Three locks under the moon. Every wrong turn costs time.' },
];

export const PALETTE = {
  ink: '#10231a', paper: '#f4ead2', gold: '#f2c14e', amber: '#ff9d3c',
  hedge: '#1e5631', hedgeHi: '#2e7d46', hedgeLo: '#123d22',
  stone: '#e8dcc0', stoneLo: '#d8c8a4', moss: '#9dbb7a',
  panel: '#132a1e', panelLine: '#2c5a3c', red: '#e4572e', teal: '#37c8a3',
};
