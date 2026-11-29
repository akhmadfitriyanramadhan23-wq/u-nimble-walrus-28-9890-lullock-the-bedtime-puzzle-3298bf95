// shots.js: staged screenshots. ?shot=<name>&seed=<n> puts the game into a
// fixed, fully-played-looking state, so the four screenshots are deterministic
// renders of the real game — the bright opening, a mid-session cover with
// three rings resting and one mid-turn, the deep-dimmed late session, and the
// closing breathing cue. Same seed + same shot = same pixels.
//
// The cover (1-mid) is the product: mid-session, never a title screen.

import { BREATH_IN_S, DIM_FLOOR, RINGS } from './config.js';
import { dimTarget, quietTarget } from './world.js';

function restRing(world, i) {
  const ring = world.rings[i];
  ring.angle = 0; // home: the key segment at the top, exactly
  ring.settled = true;
  ring.snapping = false;
  ring.glow = 1;
}

function settle(world, count) {
  world.settledCount = 0;
  for (let i = 0; i < count; i += 1) {
    restRing(world, i);
    world.settledCount += 1;
  }
  world.dim = dimTarget(world);
  world.quiet = quietTarget(world);
}

function stageStart(world) {
  world.phase = 'play';
  world.selected = 0;
  // The first ring is already turning: a quarter-step past its start turn.
  world.rings[0].angle += 0.35;
  world.dim = 1;
  world.quiet = 1;
}

function stageMid(world) {
  // The cover: three layers resting, the fourth mid-turn toward the notch,
  // the fifth still waiting; the night half-dimmed, the stars coming out.
  world.phase = 'play';
  settle(world, 3);
  world.selected = 3;
  world.rings[3].angle = 0.55; // mid-turn, still turning toward the notch
  world.time = 42;
}

function stageDim(world) {
  // Late in the session: four layers resting, the last one a breath from
  // home, the scene deep and dim, the stars bright overhead.
  world.phase = 'play';
  settle(world, 4);
  world.selected = 4;
  world.rings[4].angle = 0.12; // a breath from home, about to settle
  world.time = 96;
}

function stageBreath(world) {
  // The close: all five layers resting, the second breath swelling in,
  // the room at its dimmest, the moon full.
  settle(world, RINGS.length);
  world.phase = 'breath';
  world.breathIndex = 1;
  world.breathPhase = 'in';
  world.breathT = BREATH_IN_S * 0.55;
  world.dim = DIM_FLOOR;
  world.quiet = quietTarget(world);
  world.time = 150;
}

export function stageShot(name, world) {
  // A fresh shuffle first, so every shot starts from the same seeded night.
  world.rings.forEach((ring) => {
    ring.settled = false;
    ring.snapping = false;
    ring.glow = 0;
  });
  world.settledCount = 0;
  world.dim = 1;
  world.quiet = 1;
  world.breathIndex = 0;
  world.breathPhase = 'in';
  world.breathT = 0;
  switch (name) {
    case 'start': stageStart(world); break;
    case 'mid': stageMid(world); break;
    case 'dim': stageDim(world); break;
    case 'breath': stageBreath(world); break;
    case 'title':
    default:
      world.phase = 'title';
      break;
  }
  return world;
}

export function shotNames() {
  return ['start', 'mid', 'dim', 'breath'];
}
