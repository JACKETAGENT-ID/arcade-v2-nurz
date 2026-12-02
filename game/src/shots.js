// Ember Ascent — the screenshot scenes behind ?shot=cover|action|gameover.
// One job: play the real rules forward from a fresh world for a fixed
// number of steps, steered by the world's own autopilot, so each frame is
// what a short real game looks like — and the same seed always gives the
// same frame. Nothing here fakes a score or a screen: the cover shows a
// live climb, the action scene a hotter wave, the game-over scene a run
// that really ended with no lives left.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createWorld, startRun, stepWorld } from './world.js';

const COVER_SECONDS = 10;
const ACTION_SECONDS = 26;
const END_LIMIT_SECONDS = 240;
const SAMPLE = STEP;

/** A neutral intent: the autopilot steers, the burst key stays off. */
function neutralIntent() {
  return { steer: 0, burst: false, mouseX: null, restart: false, start: false, mute: false, pause: false };
}

/**
 * Stage `world` into the named scene and return the screen to draw over it.
 * Any unknown name stages the title scene.
 */
export function stageShot(name, world) {
  const fresh = startRun(world, name === 'action' ? 999 : name === 'gameover' ? 2026 : 31337);
  if (name === 'cover') {
    for (let i = 0; i < COVER_SECONDS / SAMPLE; i += 1) {
      stepWorld(fresh, neutralIntent(), true);
      if (fresh.screen === SCREEN_OVER) break;
    }
    return { state: fresh, screen: fresh.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'action') {
    // A longer climb into the hotter waves, steered by the autopilot alone:
    // no burst, so it survives to show escalation, updrafts and a chain.
    for (let i = 0; i < ACTION_SECONDS / SAMPLE; i += 1) {
      stepWorld(fresh, neutralIntent(), true);
      if (fresh.screen === SCREEN_OVER) break;
    }
    return { state: fresh, screen: fresh.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'gameover') {
    // A careless pilot: no steering at all, so the tower catches it.
    const idle = { steer: 0, burst: false, mouseX: null, restart: false, start: false, mute: false, pause: false };
    for (let i = 0; i < END_LIMIT_SECONDS / SAMPLE; i += 1) {
      stepWorld(fresh, idle, false);
      if (fresh.screen === SCREEN_OVER) break;
    }
    return { state: fresh, screen: SCREEN_OVER };
  }
  const title = createWorld(424242, world.width, world.height);
  title.screen = SCREEN_TITLE;
  return { state: title, screen: SCREEN_TITLE };
}
