// The screenshot scenes behind ?shot=start|play|flight|end. Each one plays the real
// rules forward from the default scene for a fixed number of steps, steered by a
// scripted demolition, so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';

/** Run the world forward `seconds` in play mode, calling `script` each step. */
function runFor(world, seconds, script) {
  world.state.mode = 'play';
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (script) script(world, i * STEP);
    world.step(STEP);
  }
}

/**
 * Set `world` to the named scene and return what to draw over it:
 * - start: the build-mode yard, banner up, nothing broken yet.
 * - play: the bridge is bombed at 0.8 s, the tower comes down by 3.5 s.
 * - flight: the catapult fires at 0.5 s and the car rolls off its ramp mid-air.
 * - end: after 8 s of chaos, the result panel is up.
 */
export function stageShot(name, world) {
  world.reset();
  world.buildDefaultScene();
  if (name === 'start') {
    world.state.mode = 'build';
    return { banner: true, result: false };
  }
  if (name === 'play') {
    // Bomb at 1.4 s, frame at 2.2 s: the tower is mid-blast, the bridge is
    // still coming down, debris is in the air — not yet flat rubble. The fuse
    // is lit, not detonated outright: the world's step is what scores a blast.
    runFor(world, 2.2, (w, t) => {
      if (t >= 1.4 && !w._shotBombed) {
        w._shotBombed = true;
        const bomb = w.bodies.find((b) => b.kind === 'bomb');
        if (bomb) bomb.fuse = 0.001;
      }
    });
    return { banner: false, result: false };
  }
  if (name === 'flight') {
    // Launch at 0.3 s, frame at 0.7 s: the catapult ball is near its apex and a
    // cannon ball is crossing the sky; the rest of the yard is still standing.
    runFor(world, 0.7, (w, t) => {
      if (t >= 0.3 && !w._shotFired) {
        w._shotFired = true;
        const arm = w.bodies.find((b) => b.catapult);
        if (arm) w.launchCatapult(arm);
        const shot = w.addBall(60, 200, 18, { color: '#ffd23f' });
        const p = shot.particles[0];
        p.px -= 3.5;
        p.py += 1.5;
      }
    });
    return { banner: false, result: false };
  }
  // end
  runFor(world, 8, (w, t) => {
    if (t >= 0.8 && !w._shotBombed) {
      w._shotBombed = true;
      const bomb = w.bodies.find((b) => b.kind === 'bomb');
      if (bomb) bomb.fuse = 0.001;
    }
    if (t >= 2.2 && !w._shotFired) {
      w._shotFired = true;
      const arm = w.bodies.find((b) => b.catapult);
      if (arm) w.launchCatapult(arm);
    }
    if (t >= 3.5 && !w._shotQuake) {
      w._shotQuake = true;
      w.physics.quake(12);
    }
  });
  world.finishRun();
  return { banner: false, result: true };
}
