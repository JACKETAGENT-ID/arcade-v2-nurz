// Ember Ascent — the game world: state, spawning, physics, scoring.
// One job: advance the climb one fixed step at a time and report what
// happened (collected, hit, wave up, game over) as event flags. It knows
// nothing about the canvas; render.js draws whatever it holds.
import { FIELD, PLAYER, STEP, WORLD } from './config.js';
import { makeRandom, randomRange } from './random.js';

export const EVENT_COLLECT = 1;
export const EVENT_GOLDEN = 2;
export const EVENT_HIT = 4;
export const EVENT_WALL = 8;
export const EVENT_WAVE = 16;
export const EVENT_OVER = 32;
export const EVENT_UPDRAFT = 64;

export const KIND_DEBRIS = 'debris';
export const KIND_ORB = 'orb';
export const KIND_GOLDEN = 'golden';
export const KIND_UPDRAFT = 'updraft';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Fresh world for a new run. `seed` fixes every spawn, for screenshots. */
export function createWorld(seed, width, height) {
  const random = makeRandom(seed);
  const shaft = shaftGeometry(width);
  const state = {
    screen: SCREEN_TITLE,
    width,
    height,
    shaft,
    random,
    time: 0,
    player: {
      x: width / 2,
      y: height * 0.72,
      vy: 0,
      burstMeter: 1, // 1 = full; burst drains it, it refills while not bursting
      invulnerableUntil: 0,
      touchingWall: false,
    },
    cameraY: 0, // world y of the screen's TOP edge; climbing lowers it
    climbed: 0,
    score: 0,
    best: 0,
    lives: WORLD.lives,
    wave: 1,
    chain: 0,
    chainTimer: 0,
    orbsGrabbed: 0,
    goldenGrabbed: 0,
    deaths: 0,
    debrisSpawned: 0,
    spawnAccumulator: 0,
    items: [], // debris, orbs, golden orbs, updrafts; y is world height (up = smaller)
    floaters: [], // transient score popups {x, y, text, life, kind}
    embers: [], // ambient sparks drifting up the screen
    message: '',
    messageUntil: 0,
  };
  seedEmbers(state);
  return state;
}

export function shaftGeometry(width) {
  const wall = width * FIELD.wall;
  return { left: wall, right: width - wall, width: width - wall * 2 };
}

export function resizeWorld(state, width, height) {
  const scaleX = width / state.width;
  state.width = width;
  state.height = height;
  state.shaft = shaftGeometry(width);
  state.player.x *= scaleX;
  state.player.x = clampToShaft(state, state.player.x);
  for (const item of state.items) item.x *= scaleX;
}

/** The wave the climb has reached from height alone. */
export function waveForHeight(climbed) {
  return 1 + Math.floor(climbed / WORLD.waveHeight);
}

function clampToShaft(state, x) {
  const half = PLAYER.width / 2;
  return Math.min(state.shaft.right - half, Math.max(state.shaft.left + half, x));
}

function seedEmbers(state) {
  for (let i = 0; i < 46; i += 1) {
    state.embers.push({
      x: randomRange(state.random, 0, state.width),
      y: randomRange(state.random, 0, state.height),
      size: randomRange(state.random, 1, 3.4),
      speed: randomRange(state.random, 12, 46),
      sway: randomRange(state.random, 0, Math.PI * 2),
    });
  }
}

/** World y of the screen's top edge (cameraY IS the top edge). */
function topY(state) {
  return state.cameraY;
}

/** Spawn one row of hazards / pickups just above the visible top. */
function spawnRow(state) {
  const y = topY(state) - 40;
  const wave = state.wave;
  const r = state.random;
  // Debris: 1-2 rocks per row, a few more as waves rise.
  const rocks = 1 + Math.floor(r() * (1 + Math.min(1, wave / 4)));
  for (let i = 0; i < rocks; i += 1) {
    const size = randomRange(r, 16, 30 + Math.min(14, wave * 2));
    state.items.push({
      kind: KIND_DEBRIS,
      x: randomRange(r, state.shaft.left + size, state.shaft.right - size),
      y,
      size,
      speed: WORLD.debrisSpeedBase + wave * WORLD.debrisSpeedPerWave + randomRange(r, -30, 60),
      spin: randomRange(r, -1.4, 1.4),
      angle: randomRange(r, 0, Math.PI * 2),
      active: true,
    });
    state.debrisSpawned += 1;
  }
  // Ember orb: the chain fuel, placed where the player can reach it.
  if (r() < 0.85) {
    state.items.push({
      kind: KIND_ORB,
      x: randomRange(r, state.shaft.left + 26, state.shaft.right - 26),
      y: y - randomRange(r, 0, 90),
      size: 13,
      speed: 0,
      active: true,
      bobPhase: randomRange(r, 0, Math.PI * 2),
    });
  }
  // Golden ember: rare, worth five orbs, always on a riskier line.
  if (r() < 0.08 + wave * 0.004) {
    state.items.push({
      kind: KIND_GOLDEN,
      x: randomRange(r, state.shaft.left + 30, state.shaft.right - 30),
      y: y - 60,
      size: 16,
      speed: 0,
      active: true,
      bobPhase: randomRange(r, 0, Math.PI * 2),
    });
  }
  // Updraft: a warm column that lifts the climber fast.
  if (r() < 0.3) {
    state.items.push({
      kind: KIND_UPDRAFT,
      x: randomRange(r, state.shaft.left + WORLD.updraftWidth / 2, state.shaft.right - WORLD.updraftWidth / 2),
      y: y - 160,
      size: WORLD.updraftWidth,
      height: 320,
      speed: 0,
      active: true,
    });
  }
}

function addFloater(state, x, y, text, kind) {
  state.floaters.push({ x, y, text, life: 1, kind });
}

function showMessage(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function breakChain(state, reason) {
  if (state.chain < 2) {
    state.chain = 0;
    state.chainTimer = 0;
    return;
  }
  addFloater(state, state.player.x, state.player.y - 34, `CHAIN x${state.chain} LOST — ${reason}`, 'bad');
  state.chain = 0;
  state.chainTimer = 0;
}

function loseLife(state) {
  state.lives -= 1;
  state.deaths += 1;
  state.player.invulnerableUntil = state.time + PLAYER.invulnerableSeconds;
  breakChain(state, 'HIT');
  if (state.lives <= 0) {
    state.screen = SCREEN_OVER;
    state.best = Math.max(state.best, state.score);
    return EVENT_OVER;
  }
  return 0;
}

/**
 * Advance the world one fixed step. `intent` comes from input.js.
 * Returns a bitmask of EVENT_* flags. When `autopilot` is true the world
 * steers itself (used by the screenshot scenes, never by live play).
 */
export function stepWorld(state, intent, autopilot = false) {
  let events = 0;
  state.time += STEP;
  const player = state.player;

  // Ambient embers always drift, even on the title screen.
  for (const ember of state.embers) {
    ember.y -= ember.speed * STEP;
    ember.sway += STEP * 2;
    if (ember.y < -6) {
      ember.y = state.height + 6;
      ember.x = randomRange(state.random, 0, state.width);
    }
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const floater = state.floaters[i];
    floater.life -= STEP * 0.9;
    floater.y -= 34 * STEP;
    if (floater.life <= 0) state.floaters.splice(i, 1);
  }

  if (state.screen !== SCREEN_PLAY) return events;

  // --- steering: keys, or the mouse pointer's x when it moved ---
  let steer = intent.steer;
  if (autopilot) steer = autopilotSteer(state);
  if (steer === 0 && intent.mouseX !== null && intent.mouseX !== undefined) {
    const target = clampToShaft(state, intent.mouseX);
    const diff = target - player.x;
    if (Math.abs(diff) > 6) steer = diff > 0 ? 1 : -1;
  }
  player.x += steer * PLAYER.steerSpeed * STEP;
  const half = PLAYER.width / 2;
  if (player.x - half <= state.shaft.left || player.x + half >= state.shaft.right) {
    if (!player.touchingWall) {
      player.touchingWall = true;
      events |= EVENT_WALL;
      breakChain(state, 'WALL');
      showMessage(state, 'WALL! CHAIN BROKEN', 1.1);
    }
  } else {
    player.touchingWall = false;
  }
  player.x = clampToShaft(state, player.x);

  // --- vertical motion: the climb never stops, burst is the gas pedal ---
  const inUpdraft = state.items.some(
    (item) => item.active && item.kind === KIND_UPDRAFT
      && Math.abs(player.x - item.x) < item.size / 2
      && player.y > item.y && player.y < item.y + item.height,
  );
  let rise = PLAYER.riseSpeed + (inUpdraft ? WORLD.updraftLift : 0);
  if (intent.burst && player.burstMeter > 0) {
    rise += PLAYER.burstSpeed;
    player.burstMeter = Math.max(0, player.burstMeter - STEP / PLAYER.burstDrain);
  } else {
    player.burstMeter = Math.min(1, player.burstMeter + STEP * 0.35);
  }
  if (inUpdraft) events |= EVENT_UPDRAFT;
  player.vy = rise;
  player.y -= rise * STEP;
  player.y += PLAYER.gravity * 0.12 * STEP; // the tower always pulls a little

  // --- camera follows the climb; falling off the bottom costs a life ---
  const anchorY = state.height * 0.62;
  if (player.y - anchorY < state.cameraY) state.cameraY = player.y - anchorY;
  const climbedNow = Math.max(0, -player.y + state.height * 0.72);
  state.climbed = Math.max(state.climbed, climbedNow);
  const newWave = waveForHeight(state.climbed);
  if (newWave > state.wave) {
    state.wave = newWave;
    events |= EVENT_WAVE;
    showMessage(state, `WAVE ${newWave} — THE TOWER BURNS HOTTER`, 1.6);
    addFloater(state, player.x, player.y - 52, `WAVE ${newWave}`, 'good');
  }
  // Height itself scores, slowly: standing still is never the best play.
  state.score += rise * WORLD.heightScorePerPx * STEP;
  if (player.y > state.cameraY + state.height + 30) {
    events |= loseLife(state);
    if (state.screen === SCREEN_OVER) return events | EVENT_HIT;
    // Respawning climber: back in the middle of the screen, briefly safe.
    player.y = state.cameraY + state.height * 0.55;
    player.x = state.width / 2;
    showMessage(state, 'YOU FELL! ONE LIFE LOST', 1.4);
  }

  // --- chain decay: grab orbs to keep the multiplier alive ---
  if (state.chain > 0) {
    state.chainTimer -= STEP;
    if (state.chainTimer <= 0) breakChain(state, 'CHAIN FADED');
  }

  // --- spawning: a new row whenever the top of the screen is empty ---
  state.spawnAccumulator += (WORLD.debrisBasePerSecond + state.wave * WORLD.debrisPerWave) * STEP;
  if (state.spawnAccumulator >= 1) {
    state.spawnAccumulator -= 1;
    spawnRow(state);
  }

  // --- items: fall, bob, collide, clean up ---
  const invulnerable = state.time < player.invulnerableUntil;
  for (let i = state.items.length - 1; i >= 0; i -= 1) {
    const item = state.items[i];
    if (!item.active) continue;
    if (item.kind === KIND_DEBRIS) {
      item.y += item.speed * STEP;
      item.angle += item.spin * STEP;
      if (item.y - item.size > state.cameraY + state.height + 60) {
        state.items.splice(i, 1);
        continue;
      }
      if (!invulnerable) {
        const dx = Math.abs(item.x - player.x);
        const dy = Math.abs(item.y - player.y);
        if (dx < item.size * 0.7 + PLAYER.width / 2 - 6 && dy < item.size * 0.7 + PLAYER.height / 2 - 6) {
          item.active = false;
          state.items.splice(i, 1);
          events |= EVENT_HIT | loseLife(state);
          addFloater(state, player.x, player.y - 30, 'HIT!', 'bad');
          if (state.screen === SCREEN_OVER) return events;
          continue;
        }
      }
    } else if (item.kind === KIND_ORB || item.kind === KIND_GOLDEN) {
      const bob = Math.sin(state.time * 2.4 + item.bobPhase) * 5;
      const dx = item.x - player.x;
      const dy = item.y + bob - player.y;
      const grab = item.size + PLAYER.radius + 8; // a little magnetism: near misses still count
      if (dx * dx + dy * dy < grab * grab) {
        const golden = item.kind === KIND_GOLDEN;
        state.chain = Math.min(WORLD.chainMax, state.chain + 1);
        state.chainTimer = WORLD.chainWindowSeconds;
        const points = (golden ? WORLD.goldenOrbScore : WORLD.orbScore) * state.chain;
        state.score += points;
        state.orbsGrabbed += 1;
        if (golden) state.goldenGrabbed += 1;
        addFloater(state, item.x, item.y - 18, `+${points}${state.chain > 1 ? `  x${state.chain}` : ''}`, golden ? 'gold' : 'good');
        events |= golden ? EVENT_GOLDEN : EVENT_COLLECT;
        state.items.splice(i, 1);
        continue;
      }
      if (item.y > state.cameraY + state.height + 80 || item.y < state.cameraY - 600) state.items.splice(i, 1);
    } else if (item.kind === KIND_UPDRAFT) {
      if (item.y > state.cameraY + state.height + 80) state.items.splice(i, 1);
    }
  }

  return events;
}

/** Simple autopilot for screenshot scenes: dodge rocks in the climber's own
 *  lane, otherwise chase the nearest ember orb above. */
function autopilotSteer(state) {
  const player = state.player;
  let threat = null;
  for (const item of state.items) {
    if (!item.active || item.kind !== KIND_DEBRIS) continue;
    // Only a rock on a collision course with the climber's lane is a real
    // threat; one off to the side is scenery the pilot ignores while it
    // chases orbs. The lane is the collision box plus a small margin.
    if (item.y < player.y && item.y > player.y - 360 && Math.abs(item.x - player.x) < item.size * 0.7 + 30
      && (threat === null || item.y > threat.y)) threat = item;
  }
  if (threat !== null) {
    const away = player.x < threat.x ? -1 : 1;
    const edge = away < 0 ? state.shaft.left + PLAYER.width + 12 : state.shaft.right - PLAYER.width - 12;
    if (Math.abs(player.x - edge) > 26) return away;
    return 0;
  }
  let orb = null;
  for (const item of state.items) {
    if (!item.active || (item.kind !== KIND_ORB && item.kind !== KIND_GOLDEN)) continue;
    if (item.y < player.y && item.y > player.y - 520 && (orb === null || item.y > orb.y)) orb = item;
  }
  if (orb === null) return 0;
  if (orb.x > player.x + 10) return 1;
  if (orb.x < player.x - 10) return -1;
  return 0;
}

/** Start a fresh run from the title or game-over screen. */
export function startRun(state, seed) {
  const fresh = createWorld(seed, state.width, state.height);
  fresh.best = state.best;
  fresh.screen = SCREEN_PLAY;
  return fresh;
}
