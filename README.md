# LUMEN DRIFT

[![Best Arcade Game](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/cocik17/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/cocik17/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

Referral: [ydyxtegc](https://make.fun/r/ydyxtegc)

A neon arena shooter for the [best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty on make.fun. Pilot a salvage ship through escalating waves of drones, grab the cores they drop, and chain them into a score multiplier — one hit resets the chain.

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

| Control | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Aim |
| Click / hold, or Space | Fire |
| P | Pause |
| R | Instant restart |
| M | Mute |

## The rule, learned in ten seconds

Shoot the drones, grab the cores. Cores collected quickly in succession
chain a multiplier from x1 up to x8; getting hit resets it. Passing close
to a bullet or an enemy without being hit pays a graze bonus (+25).

## Enemies

- **Drone** (magenta) — drifts and bounces around the arena.
- **Chaser** (orange) — homes in on the ship.
- **Splitter** (yellow) — breaks into two small ones when destroyed.
- **Shooter** (purple) — keeps its distance and fires slow orbs.
- **Kamikaze** (red) — flashes white, then charges straight at the ship.

Waves escalate in composition, speed and density. Three lives; every death
names its cause, with a red flash, hitstop, screen shake and particles.

## Sound

All sound is synthesised live with WebAudio — laser, explosion, pickup
blip, wave horn, game-over sting and a bass loop. No audio files.

## Structure

- `game/index.html` — the page and canvas
- `game/src/config.js` — tuning constants and the seeded RNG
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — procedural WebAudio sound
- `game/src/entities.js` — enemy, bullet, core and particle behaviour
- `game/src/world.js` — waves, collisions, scoring, lives
- `game/src/render.js` — canvas drawing and the HUD
- `game/src/shots.js` — deterministic screenshot scenes and the autopilot
- `game/src/main.js` — boot and the game loop
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`
- `serve.ts` — a small static server for local play
- `shots.json` — the four screenshot scenes

## License

MIT — see [LICENSE](LICENSE).
