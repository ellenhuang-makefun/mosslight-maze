# Mosslight Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ellenhuang-makefun/mosslight-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ellenhuang-makefun/mosslight-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Competition: https://make.fun/bounty/best-maze-game-20261212-1200

Five hedge gardens, one lantern. Brass keys hide in dead ends, thorn sprites
hunt your light, and the Moon Gate at the far corner only opens with every
key of the garden in hand. Your parchment map fills in cell by cell as you
walk, so a wrong turn is something you can see, chalk-mark, and never repeat.

## How to play

- **WASD / arrow keys** walk the hedge; **click a corridor** to walk there.
- **Shift** dashes (stamina meter), **Space** flares the lantern to stun
  nearby thorn sprites, **C** chalk-marks a dead end.
- **P** pauses, **R** restarts the garden, **M** mutes.
- Every garden is timed and counted: time left, steps against par, score,
  hearts, keys and gems are all on screen. Thorns and sprite catches cost a
  heart and 8 seconds; running out of time or hearts ends the run.
- Gardens grow harder for a reason: bigger hedges, more locks, more sprites,
  more thorns — Garden 5, the Moon Gate, has all of it at once.

## Run it

Static files, no build step, no network. Serve `game/` with any static
server and open `game/index.html` in desktop Chrome:

```
python3 -m http.server --directory game 8080
```

Hand-in program (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/src/config.js` — the five gardens and palette
- `game/src/maze.js` — maze generation (backtracker + braiding) and BFS paths
- `game/src/world.js` — rules: keys, gates, sprites, flare, chalk, scoring
- `game/src/render.js` — hedge board, keeper, filling map, HUD, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio synth, no audio files
- `game/src/shots.js` — screenshot staging (`?shot=cover|start|deep|won`)

MIT licensed. Original game, art and names.
