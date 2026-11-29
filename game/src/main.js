// main.js: boot and the one loop. Input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The session moves through
// four screens: title, play, breath and rest — never a score, a timer or a
// fail state.
//
// ?seed=N fixes the night's shuffle. ?shot=start|mid|dim|breath (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { MAX_FRAME, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BREATH_DONE, EVENT_SETTLED, createWorld, lastSessionLine,
  newSession, recordLastSession, stepWorld,
} from './world.js';
import { ACTION_AGAIN, ACTION_BEGIN, ACTION_MUTE, ACTION_NEXT_RING, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './audio.js';
import { stageShot } from './shots.js';
import { LAST_SESSION_KEY } from './config.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readLastSession() {
  try {
    return window.localStorage.getItem(LAST_SESSION_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveLastSession(line) {
  try {
    window.localStorage.setItem(LAST_SESSION_KEY, line);
  } catch {
    // Storage can be off: the line then lasts this visit only.
  }
}

// The quiet line the rest screen keeps: the date the last session ended.
function lastSessionText() {
  const stored = world.lastSession ?? readLastSession();
  return stored ? `Last session · ${stored}` : '';
}

function runShot(name) {
  stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, { muted: false, lastSession: lastSessionText() });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function beginSession() {
    newSession(world, createRandom(Math.floor(Math.random() * 4294967296)));
    sound.start();
    announce('The night begins. Turn each ring’s bright piece up to the golden notch, slowly.');
  }

  // A click anywhere begins the session, or begins a new one after rest.
  canvas.addEventListener('pointerdown', () => {
    if (world.phase === 'title' || world.phase === 'rest') beginSession();
    sound.start();
  });

  function handleActions() {
    const actions = input.takeActions();
    const selected = input.takeSelected();
    if (selected === -2) {
      world.selected = (world.selected + 1) % world.rings.length;
    } else if (selected >= 0) {
      world.selected = selected;
    }
    if (actions & ACTION_MUTE) {
      muted = !muted;
      sound.setMuted(muted);
      announce(muted ? 'Sound off.' : 'Sound on, soft as before.');
    }
    if (actions & ACTION_BEGIN && (world.phase === 'title' || world.phase === 'rest')) {
      beginSession();
    } else if (actions & ACTION_AGAIN && world.phase === 'rest') {
      beginSession();
    }
  }

  function step() {
    const drag = input.takeDrag();
    const events = stepWorld(world, STEP, {
      turn: input.turnDirection(),
      turnRing: world.selected,
      dragRing: drag.ring,
      dragDelta: drag.delta,
    });
    if (events & EVENT_SETTLED) {
      const ring = world.rings[world.settledCount - 1];
      sound.chime();
      const left = world.rings.length - world.settledCount;
      announce(left === 0
        ? `${ring.name} rests. All five layers are home — breathe with the circle.`
        : `${ring.name} rests. The night dims a little. ${left} layer${left === 1 ? '' : 's'} to go.`);
    }
    if (events & EVENT_BREATH_DONE) {
      const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
      const line = `${today}, all five layers rested`;
      recordLastSession(world, line);
      saveLastSession(line);
      announce('Goodnight. The night is yours.');
    }
    sound.setQuiet(world.quiet);
    sound.step(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    renderer.draw(world, { muted, lastSession: lastSessionText() });
  }

  announce('Lullock. A bedtime puzzle that dims you to sleep. Press Enter to begin.');
  // A small handle for local checks: the live world, nothing more.
  window.__lullock = { world, sound };
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
