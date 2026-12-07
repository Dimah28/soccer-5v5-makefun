# Harimau vs Elang — 5-a-side arcade soccer

[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Dimah28/soccer-5v5-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Dimah28/soccer-5v5-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, playable 5v5 arcade soccer game in vanilla JS + canvas — no
libraries, no network, no build step. Open `game/index.html` in a browser
and play. Built for make.fun's
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
bounty, $100 in USDC.

## The game

**HARIMAU** (orange) vs **ELANG** (blue), 3-minute match on a fully marked
pitch: touchlines, halfway line, centre circle, penalty boxes, penalty
spots, corner arcs, two goals. Scoreboard and clock up top; the match ends
with a FULL TIME screen and a restart prompt.

- **Passing** — Space passes to the best teammate in your move direction;
  click the pitch to pass toward the click. Teammates make support runs
  into space.
- **Pressing** — the nearest opponent closes down the ball carrier; win it
  back with a tackle.
- **Shooting** — hold S / Enter to charge, release for a powerful rising
  shot at the Elang goal. The ball has fake height: it grows and its
  shadow shrinks as it climbs.
- **Stamina** — Shift sprints drain stamina (bar above your player); tired
  players are slower, walking recovers.
- **Feel** — passes travel with pace, the ball leaves a motion trail, the
  crowd jumps when a goal goes in, with a GOAL! banner, confetti and a
  flashing scoreboard. Goalkeepers track the ball and parry shots.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Space | Pass to the best teammate |
| Click | Pass toward the click |
| Hold S / Enter | Charge a shot, release to shoot |
| Shift | Sprint (drains stamina) |
| P | Pause |
| R | Restart after full time |
| Enter / click | Kick off from the title screen |

## Layout

- `main.ts` — entrypoint: copies `game/` + `screenshots/` to the output
  dir and builds `dossier.json` with the kit helper.
- `game/index.html` — loads `game/src/main.js` as a module.
- `game/src/main.js` — boot, loop, state machine (title → play → goal →
  full time), clock, pass/shoot actions.
- `game/src/pitch.js` — pitch dimensions, markings, goals.
- `game/src/players.js` — teams, formations, AI (pressing, support runs,
  keeper), stamina, auto-switch.
- `game/src/ball.js` — ball physics, friction, fake height, goal detection.
- `game/src/input.js` — keyboard + mouse.
- `game/src/render.js` — all drawing: pitch, crowd, players, ball + trail,
  scoreboard, banners, HUD.
- `game/src/shots.js` — deterministic screenshot states
  (`?shot=start|play|goal|end&seed=1`).
- `game/src/audio.js` — synthesized WebAudio whistle / kick / cheer (no
  audio files; silent if audio is unavailable).
- `screenshots/` — the four dossier images, real renders of this code.

## Run it

```sh
# Play locally
python3 -m http.server --directory game 8000
# then open http://127.0.0.1:8000/

# Grader-style run
MAKEFUN_OUTPUT_DIR=out node main.ts
```
