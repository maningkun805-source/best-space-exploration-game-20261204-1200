# Starlight Cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/maningkun805-source/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/maningkun805-source/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original space exploration game for the [best space exploration game](https://make.fun/c/best-space-exploration-game-20261204-1200) competition. Pilot the survey ship **SS Lumen** through the Aurelia star system, chart every world, and find what was lost out there — all offline, from static files, in a desktop browser.

## How to play

Serve `game/` with any static server (for example `node serve.ts`, then open http://localhost:8080) and fly:

| Control | Action |
| --- | --- |
| WASD / arrow keys | Thrust (Newtonian drift — plan your burns) |
| SHIFT | Boost (burns fuel faster) |
| SPACE | Brake |
| E (hold) | Scan a planet in range |
| Click | Set a navigation waypoint (click a planet to fly to it) |
| P / ESC | Pause |
| M | Mute |

## The mission

- **Chart all 5 sites**: ocean world Virelia, desert world Kethra, ice world Nyxara, volcanic world Pyralis — and the derelict **SS Meridian**, hidden until your third chart reveals its faint signal.
- **Fuel is the real route-planner**: thrust and boost burn it; dock at Haven Station to refuel and repair. Run dry and the solar cells trickle you home at low power.
- **The Theros belt** hides ore shards worth data — and rocks that cost hull. Hull at zero ends the run.
- **The discovery log** (top right) records every find with its mission time; the system map (bottom right) tracks planets, the station, your waypoint and your viewport.
- Win by charting every site: your score is survey data plus a fuel bonus for what you bring home.

## Screenshots

All four are real renders of the game's own code in a browser (seed 7):

1. `1-explore.jpg` — mid-survey: Virelia charted, Kethra at 46% scan
2. `2-launch.jpg` — title screen over the live system
3. `3-scan.jpg` — holding Pyralis at 55% scan in the belt
4. `4-triumph.jpg` — survey complete, all 5 sites charted

## Build

Pure static files under `game/` — no build step, no network request, no vendored libraries. Every sound is synthesised with WebAudio; every planet, star and nebula is drawn procedurally on canvas. `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the kit's `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page; `game/src/` holds one job per file: `config.js` (tuning), `random.js` (seeded RNG), `system.js` (the star system), `ship.js` (flight physics), `world.js` (rules), `input.js` (keyboard + mouse), `render.js` (all drawing), `log.js` (discovery log), `audio.js` (synth SFX), `shots.js` (staged screenshot scenes), `main.js` (boot + loop).
- `screenshots/` — the four screenshots above.
- `main.ts`, `vendor/makefun-game.ts` — the hand-in program and the kit's dossier library, unchanged.
- `serve.ts` — a tiny static server for local play.

## License

MIT — see [LICENSE](LICENSE).
