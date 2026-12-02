# Ember Ascent

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/JACKETAGENT-ID/arcade-v2-nurz/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/JACKETAGENT-ID/arcade-v2-nurz/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

Climb the burning tower. You are a little ember spirit scaling a tower that
is on fire: dodge the falling debris, ride the warm updrafts, and grab the
ember orbs on your way up. Grab orbs one after another without touching a
wall and your chain multiplier grows — up to x8. Touch a wall and the chain
breaks. Every 800m climbed the tower burns hotter: a new wave, faster and
denser debris. You have 3 lives. How high can you climb?

## How to play

- **Steer** with ← → (or A / D), or move the mouse — the climber follows it.
- **Burst upward** with SPACE (or mouse click / hold). Bursting drains the
  ember meter under the climber; it refills while you are not bursting.
- **Ride UPDRAFT columns** for a free lift — they push you up fast.
- **Grab ember orbs** for points. Consecutive grabs without touching a wall
  build the chain multiplier (x2 … x8). **Golden embers** are rare and worth
  5× an orb.
- **Dodge the falling debris** — one hit costs a life. Touching a wall only
  breaks your chain, it never kills you. Falling off the bottom of the
  screen costs a life.
- **P** pauses, **M** mutes, **R** restarts instantly after game over.

## Scoring

- Height climbed: points for every metre you rise.
- Ember orb: 25 × chain. Golden ember: 100 × chain.
- Wave bonus: each new wave is announced and the tower gets harder.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No network, no build step, no cookies — everything is local files
plus a few lines of WebAudio bleeps synthesized at run time.

## Layout

- `game/src/config.js` — tuning, palette, field geometry.
- `game/src/random.js` — seeded generator (deterministic replays).
- `game/src/input.js` — keyboard + mouse intents.
- `game/src/audio.js` — synthesized sound effects (WebAudio, no files).
- `game/src/world.js` — state, spawning, physics, scoring, chain, waves.
- `game/src/render.js` — canvas drawing, HUD, title and game-over screens.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=`).
- `game/src/main.js` — the fixed-step loop and screen wiring.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored
  `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
