# Riverside Kickoff

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/buanad/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/buanad/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete five-a-side football game in plain static files: one rainy night in Riverside, played with keyboard and mouse in a desktop browser, no network requests. You are the Rovers in blue; the Hornets in amber defend the other end. Two minutes on the clock — most goals when the whistle blows wins.

## Play it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts
# open http://localhost:8080
```

Move with `WASD` or the arrow keys. The game switches control to the Rover nearest the ball, so you are always the player who can do something about it.

| Input | Does |
| --- | --- |
| `WASD` / arrow keys | Move the controlled Rover (white ring and arrow) |
| `Shift` (hold) | Sprint — stamina drains while you sprint and comes back when you ease off |
| Click / `Space` | Shoot toward the pointer (or the goal, when the pointer never moved) |
| Right-click / `X` | Pass to the best-placed team-mate |
| `P` / `Esc` | Pause and resume |
| `Space` / click on a panel | Kick off, or play again after full time |

## How a match flows

A match is two minutes of playing time, and the clock only runs while the ball is live.

1. Kick off from the centre spot — the Rovers attack the right-hand goal.
2. Dribble, pass and shoot. The ball has real physics: it rolls, slows, bounces off the touchlines and the posts, and only counts when it crosses the line inside the goal mouth.
3. The Hornets press, tackle and shoot back; their keeper holds the line and rushes a loose ball. Your own team-mates hold a shape, press when they are nearest, and make runs.
4. A goal stops the clock for a celebration — the crowd jumps, confetti falls, the scoreboard changes — then the team that conceded kicks off again.
5. At 00:00 the whistle blows three times and the full-time panel shows the final score and every goal with its minute. Press `Space` to play again.

A note on balance: the Hornets press, tackle and shoot back, and their keeper comes off the line at a dribbler who gets too close. Most two-minute matches end with a few goals each way rather than a blowout — a draw goes to whoever wants it more in the last minute.

To watch a match play itself, open `index.html?demo=1` — the autopilot steers the Rovers too. Add `&seed=N` to replay a particular match, or `&timescale=8` to run it fast.

## What is in the game

- A marked pitch drawn entirely in code on canvas: mowing stripes, halfway line, centre circle, penalty boxes, goal areas, penalty spots, corner arcs, and two goals with nets.
- Two readable kits (blue Rovers, amber Hornets, keepers in their own colours) with shirt numbers, a controlled-player ring and arrow, and a stamina bar under your feet.
- A ball that reads at speed — a fading trail, spin, and a shadow — plus crowd stands that bounce when a goal goes in.
- A live scoreboard and clock up top, kickoff and goal banners, a pause screen and a full-time panel.
- Synthesised sound only (WebAudio kick thump, whistle and crowd swell); nothing is fetched.

## Files

| Path | Job |
| --- | --- |
| `game/index.html` | Page shell: canvas and the status line screen readers announce |
| `game/src/config.js` | Every tuning number, colour and layout constant |
| `game/src/random.js` | Seeded random (mulberry32) so a seed replays the same match |
| `game/src/ball.js` | Ball physics: friction, wall bounces, goal detection |
| `game/src/players.js` | The two teams: formations, keepers, shirt colours |
| `game/src/ai.js` | Pressing, marking, runs, keeper positioning, shoot/pass choices |
| `game/src/input.js` | Keyboard and pointer input, mouse aiming |
| `game/src/world.js` | The match: clock, goals, celebrations, kickoffs, full time |
| `game/src/render.js` | Drawing only: pitch, stands, players, ball, HUD, panels |
| `game/src/sound.js` | Synthesised whistle, kick and crowd (WebAudio, no files) |
| `game/src/shots.js` | The four screenshot scenes, played forward from real rules |
| `game/src/main.js` | Boot and the one loop: title, play, paused, full time |
| `main.ts` | The hand-in program: copies game/ and screenshots/ to /output and writes dossier.json |
| `serve.ts` | A tiny static server for playing locally |
| `shots.json` | The four screenshot scenes and their URLs |
