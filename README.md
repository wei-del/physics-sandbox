# Tumbleworks — a physics sandbox

[![make.fun competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/wei-del/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/wei-del/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Build it. Break it. Collect all three stars.

Tumbleworks is a two-dimensional physics sandbox that runs entirely offline
in a desktop browser, from static files. A verlet physics engine (particles
joined by distance constraints) drives balls, crates, beams, ropes and wheels
that stack, swing, roll and tumble. The player builds with a toolbar — grab,
ball, crate, beam, rope, wheel, bomb, eraser — flips gravity, turns on the
wind, and tries to knock the three golden stars down. Four scenes ship with
the game: a pyramid of crates, a rope bridge, a domino run, and a catapult.

## How to play

- **Tools (keys 1–8):** Grab, Ball, Box, Beam, Rope, Wheel, Bomb, Erase.
  Drag with Beam or Rope to draw one between two points; click with the
  others to place or blast.
- **Scenes:** Pyramid, Bridge, Dominoes, Catapult — each resets the world
  with something to knock over.
- **World:** Gravity cycles Earth → Moon → Off → Up (G), Wind cycles Calm →
  Left → Right (W), Space pauses, C clears, M mutes.
- **Goal:** collect all three golden stars. A star pops when something hits
  it hard. The best score is kept in the browser.

## How it works

- `game/index.html` + `game/style.css` — the page, the toolbar, the HUD.
- `game/src/config.js` — every tuning number and colour.
- `game/src/random.js` — a seeded generator, so staged scenes are exact.
- `game/src/physics.js` — the verlet world: particles, constraints,
  collisions, presets, stars, bombs.
- `game/src/render.js` — the canvas painter.
- `game/src/input.js` — mouse and keyboard, in field coordinates.
- `game/src/sound.js` — synthesised WebAudio thuds, pops and booms.
- `game/src/shots.js` — the deterministic scenes behind `?shot=`.
- `game/src/main.js` — boot, the fixed-step loop, the toolbar wiring.

Screenshots are real renders of the game's own code, staged with
`?shot=start|play|end&seed=1` (see `shots.json`).

## Run it

Serve `game/` with any static server — for example `node serve.ts` — and
open http://localhost:8080. No build step, no network request.

## License

MIT. See `LICENSE`.
