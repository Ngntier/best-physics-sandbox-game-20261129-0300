# TUMBLEWORKS — a physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Ngntier/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Ngntier/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Build it. Break it. TUMBLEWORKS is an original 2D physics sandbox: place beams,
crates, wheels, ropes, springs, bombs and fans in the yard, spawn towers, bridges,
cars, catapults, domino runs and cranes, then press PLAY and watch your machine
tumble, snap and collapse under its own weight. A chaos meter and score reward
destruction; a crate stack on the right pays bonus points when it topples.

## How to run

```sh
node serve.ts
```

Then open http://localhost:8080 — or open `game/index.html` directly from any
static server. The game runs offline in a desktop browser; it makes no network
requests and loads no third-party code. All sounds are synthesized with WebAudio.

## Controls

- **Mouse:** click a tool in the bottom toolbar, then click or drag in the yard.
  Drag to draw beams, ropes, springs and planks; click to place crates, balls,
  wheels, bombs, fans and anchors. Eraser removes a part.
- **Keys 1–0, E:** pick a tool. **Space:** play / pause. **S:** slow motion.
  **Q:** earthquake. **C:** fire the cannon. **L:** launch the catapult.
  **R:** rebuild the yard. **Delete:** clear everything. **M:** mute.

## Under the hood

A hand-written verlet engine (`game/src/physics.js`): particles and distance
constraints, breakable joints, ground and wall collisions, motorised wheels,
explosions and wind. `game/src/world.js` owns the parts, presets and scoring;
`game/src/render.js` paints the dusk yard, the HUD and the toolbar;
`game/src/shots.js` stages the four deterministic screenshot scenes
(`?shot=start|play|flight|end`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=nelit-ganti&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
