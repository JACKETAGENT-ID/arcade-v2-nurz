// Ember Ascent — the game loop and screen wiring.
// One job: own the canvas, the fixed-step loop and the transitions between
// title, play, pause and game over. The rules live in world.js, the pixels
// in render.js; this file only connects them to the browser.
import { STEP } from './config.js';
import { createInput } from './input.js';
import { createSoundBank } from './audio.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_COLLECT,
  EVENT_GOLDEN,
  EVENT_HIT,
  EVENT_OVER,
  EVENT_WALL,
  EVENT_WAVE,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createWorld,
  resizeWorld,
  startRun,
  stepWorld,
} from './world.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const context = canvas.getContext('2d');
const input = createInput(canvas);
const sounds = createSoundBank();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const bestKey = 'ember-ascent-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(bestKey)) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(bestKey, String(Math.floor(value)));
  } catch {
    // Private mode or no storage: the best score just does not persist.
  }
}

function fitCanvas() {
  const ratio = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { width, height };
}

let size = fitCanvas();
let world = createWorld(Date.now() % 2147483647, size.width, size.height);
world.best = loadBest();
let paused = false;
let lastFrame = performance.now();
let accumulator = 0;

function announce(text) {
  statusLine.textContent = text;
}

function handleEvents(events) {
  if (events & EVENT_COLLECT) sounds.collect(world.chain);
  if (events & EVENT_GOLDEN) sounds.golden();
  if (events & EVENT_HIT) sounds.hit();
  if (events & EVENT_WALL) sounds.wallScrape();
  if (events & EVENT_WAVE) sounds.waveUp();
  if (events & EVENT_OVER) {
    sounds.gameOver();
    saveBest(world.best);
    announce(`Game over. Final score ${Math.floor(world.score)}, wave ${world.wave}. Press R to climb again.`);
  }
}

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const intent = input.readIntent();
  if (intent.mute) {
    const muted = sounds.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (intent.pause && world.screen === SCREEN_PLAY) {
    paused = !paused;
    announce(paused ? 'Paused. Press P to resume.' : 'Resumed.');
  }
  if (world.screen === SCREEN_TITLE && intent.start) {
    sounds.unlock();
    world = startRun(world, Date.now() % 2147483647);
    announce('Climbing! Grab embers, dodge debris, never touch the walls.');
  } else if (world.screen === SCREEN_OVER && intent.restart) {
    sounds.unlock();
    world = startRun(world, Date.now() % 2147483647);
    announce('Climbing again!');
  }
  if (!paused && world.screen === SCREEN_PLAY) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = stepWorld(world, intent);
      handleEvents(events);
      if (world.screen !== SCREEN_PLAY) break;
    }
  }
  render(context, world, world.screen);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  size = fitCanvas();
  resizeWorld(world, size.width, size.height);
});

// Screenshot mode: stage one fixed scene and draw it once. The page still
// runs the same code path as live play; it just starts from a staged world.
if (shotName !== null) {
  const staged = stageShot(shotName, world);
  world = staged.state;
  world.best = Math.max(loadBest(), world.best);
  render(context, world, staged.screen);
  announce(`Ember Ascent screenshot scene: ${shotName}.`);
} else {
  requestAnimationFrame(frame);
}
