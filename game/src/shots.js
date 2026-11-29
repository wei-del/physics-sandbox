// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, so the frame
// is what a short game really looks like and the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { EVENT_STAR } from './physics.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Step the world for `seconds`, running each scheduled event at its time. */
function runFor(world, seconds, schedule) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const t = (i * STEP);
    for (const event of schedule) {
      if (!event.done && t >= event.at) {
        event.done = true;
        event.fn();
      }
    }
    world.step(STEP, null);
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    world.reset('tower');
    runFor(world, 0.8, []);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // Smash the pyramid, not the stars: at 3 s the balls have just landed
    // on it, the bomb has just gone off, crates are mid-tumble and the
    // stars are still there to collect.
    world.reset('tower');
    runFor(world, 3, [
      { at: 1.2, fn: () => world.spawnBall(620, 60, 30, true) },
      { at: 1.8, fn: () => world.spawnBall(700, 40, 30, true) },
      { at: 2.5, fn: () => world.explode(640, 480) },
    ]);
    return { screen: SCREEN_PLAY };
  }
  // end: drop a heavy ball straight onto each star, then let the pyramid
  // come down, so the frame shows the result: stars collected, score up.
  world.reset('tower');
  runFor(world, 14, [
    { at: 0.2, fn: () => world.spawnBall(300, 100, 30, true) },
    { at: 0.8, fn: () => world.spawnBall(980, 80, 30, true) },
    { at: 1.4, fn: () => world.spawnBall(640, 40, 30, true) },
    { at: 2.0, fn: () => world.explode(640, 480) },
    { at: 3.0, fn: () => world.spawnBall(500, 60, 24) },
  ]);
  return { screen: world.state.starsHit >= 3 ? SCREEN_END : SCREEN_PLAY };
}
