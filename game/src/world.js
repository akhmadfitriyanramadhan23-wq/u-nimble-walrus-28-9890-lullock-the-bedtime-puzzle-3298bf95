// world.js: the puzzle itself, and nothing else. Pure state — no DOM, no audio,
// no network — so it can be driven by the game loop, by the staged screenshots,
// or by a plain Node self-test, and it behaves the same in all three.
//
// One session is one slow rotating puzzle: five concentric rings, one named
// night layer each. A ring settles when its bright key segment is turned up
// to the golden notch. Each settled ring dims the scene one step and quiets
// the sound one step. When the fifth ring rests, the session closes on a
// short breathing cue. There is no score, no timer and no fail state.

import {
  BREATHS_TOTAL, BREATH_IN_S, BREATH_OUT_S, DIAL_CX, DIAL_CY,
  DIM_FLOOR, DIM_PER_RING, DRAG_MAX_SPEED, QUIET_FLOOR, QUIET_PER_RING,
  RINGS, SEGMENT_ANGLE, SNAP_TIME, SNAP_WINDOW, TURN_SPEED,
} from './config.js';
import { randomInt, shuffled } from './random.js';

export const EVENT_SETTLED = 1;
export const EVENT_BREATH_DONE = 2;

// The shortest signed distance between two angles, in (-PI, PI].
export function angleDifference(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

// Which ring, if any, a radius from the dial's centre falls inside.
export function ringAtRadius(radius) {
  for (let i = 0; i < RINGS.length; i += 1) {
    if (radius <= RINGS[i].rOuter && radius >= RINGS[i].rInner) return i;
  }
  return -1;
}

function buildStars(random) {
  const stars = [];
  for (let i = 0; i < 120; i += 1) {
    stars.push({
      x: random() * 1280,
      y: random() * 560,
      r: 0.6 + random() * 1.5,
      // Each star breathes on its own slow clock, so the sky never flickers.
      twinkle: random() * Math.PI * 2,
      speed: 0.25 + random() * 0.5,
    });
  }
  return stars;
}

function buildHills(random) {
  // Two soft ridges along the bottom, drawn dark against the sky.
  const ridges = [];
  for (let layer = 0; layer < 2; layer += 1) {
    const points = [];
    const base = 700 - layer * 26;
    for (let x = -20; x <= 1300; x += 90) {
      points.push({ x, y: base - random() * (26 + layer * 18) });
    }
    ridges.push({ points, base: 720 });
  }
  return ridges;
}

function buildRings(random) {
  // Every ring starts turned away from home by one to seven whole steps, so
  // the key segment never starts under the notch, and no two rings share
  // the same starting turn.
  const turns = shuffled(random, [1, 2, 3, 4, 5, 6, 7]).slice(0, RINGS.length);
  return RINGS.map((ring, i) => ({
    ...ring,
    index: i,
    angle: turns[i] * SEGMENT_ANGLE,
    settled: false,
    snapping: false,
    snapFrom: 0,
    snapTo: 0,
    snapT: 0,
    // A settled ring keeps a soft glow that fades in over a few seconds.
    glow: 0,
  }));
}

export function createWorld(random) {
  const world = {
    phase: 'title', // title | play | breath | rest
    rings: buildRings(random),
    stars: buildStars(random),
    hills: buildHills(random),
    selected: 0, // the ring the keyboard turns, and the HUD highlights
    settledCount: 0,
    // dim and quiet ease toward their targets; nothing ever jumps.
    dim: 1,
    quiet: 1,
    time: 0,
    breathIndex: 0,
    breathPhase: 'in', // in | out
    breathT: 0,
    // The last session that ended softly, for the quiet line on the rest screen.
    lastSession: null,
  };
  return world;
}

// Shuffle the rings for a fresh session; the sky stays the same night.
export function newSession(world, random) {
  world.rings = buildRings(random);
  world.phase = 'play';
  world.selected = 0;
  world.settledCount = 0;
  world.dim = 1;
  world.quiet = 1;
  world.breathIndex = 0;
  world.breathPhase = 'in';
  world.breathT = 0;
}

// Brightness right now, 1.0 at the start down to DIM_FLOOR at the end.
export function dimTarget(world) {
  return Math.max(DIM_FLOOR, 1 - DIM_PER_RING * world.settledCount);
}

// The sound's gain right now, 1.0 at the start down to QUIET_FLOOR.
export function quietTarget(world) {
  return Math.max(QUIET_FLOOR, 1 - QUIET_PER_RING * world.settledCount);
}

// The moon in the middle of the dial waxes as the rings settle:
// new, crescent, half, gibbous, full — the session's progress, not a timer.
export function moonPhase(world) {
  return world.settledCount / RINGS.length;
}

// The breathing circle's size, 0 (smallest) to 1 (fullest), eased slow.
export function breathProgress(world) {
  const span = world.breathPhase === 'in' ? BREATH_IN_S : BREATH_OUT_S;
  const t = Math.min(1, Math.max(0, world.breathT / span));
  const eased = t * t * (3 - 2 * t); // smoothstep: no sudden moves, ever
  return world.breathPhase === 'in' ? eased : 1 - eased;
}

export function breathLabel(world) {
  if (world.phase !== 'breath') return '';
  return world.breathPhase === 'in' ? 'Breathe in…' : 'Breathe out…';
}

// Near home, the ring eases itself the last way in — a soft snap, never a jump.
// Home is the ring's absolute rest: angle 0, the key segment at the top.
// (A multiple of one segment is not home — any segment can sit at the top;
// only the key segment, segment 0, settles the ring.)
function maybeSnap(world, ring) {
  if (ring.settled || ring.snapping) return;
  const home = Math.round(ring.angle / (Math.PI * 2)) * Math.PI * 2;
  const diff = angleDifference(ring.angle, home);
  if (Math.abs(diff) < SNAP_WINDOW) {
    ring.snapping = true;
    ring.snapFrom = ring.angle;
    ring.snapTo = home;
    ring.snapT = 0;
  }
}

// Turn one ring by `delta` radians this step, capped at a gentle pace.
function turnRing(world, ring, delta) {
  if (ring.settled || ring.snapping) return false;
  const capped = Math.max(-DRAG_MAX_SPEED, Math.min(DRAG_MAX_SPEED, delta));
  ring.angle = (ring.angle + capped) % (Math.PI * 2);
  if (ring.angle < 0) ring.angle += Math.PI * 2;
  maybeSnap(world, ring);
  return false;
}

function settleRing(world, ring) {
  ring.angle = ((ring.snapTo % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  ring.settled = true;
  ring.snapping = false;
  ring.glow = 0.01;
  world.settledCount += 1;
  return true;
}

// Advance the world one fixed step. `controls` carries what the player did:
// { turn: -1 | 0 | 1, turnRing: index, dragRing: index | -1, dragDelta: radians }.
// Returns a bitmask of EVENT_*.
export function stepWorld(world, dt, controls) {
  world.time += dt;
  let events = 0;

  if (world.phase === 'play') {
    // The keyboard turns the selected ring, slowly.
    if (controls.turn !== 0) {
      const ring = world.rings[controls.turnRing];
      if (ring) turnRing(world, ring, controls.turn * TURN_SPEED * dt);
    }
    // A drag turns the ring under the pointer, also capped gentle.
    if (controls.dragRing >= 0 && controls.dragDelta !== 0) {
      const ring = world.rings[controls.dragRing];
      if (ring) turnRing(world, ring, controls.dragDelta);
    }
    // Rings mid-snap ease home on their own clock; a ring left standing
    // near home settles on its own too, with no input needed.
    for (const ring of world.rings) {
      maybeSnap(world, ring);
      if (ring.snapping) {
        ring.snapT += dt / SNAP_TIME;
        const t = Math.min(1, ring.snapT);
        const eased = t * t * (3 - 2 * t);
        ring.angle = ring.snapFrom + angleDifference(ring.snapFrom, ring.snapTo) * eased;
        if (t >= 1 && settleRing(world, ring)) events |= EVENT_SETTLED;
      }
      if (ring.settled && ring.glow < 1) ring.glow = Math.min(1, ring.glow + dt / 3);
    }
    // The light and the sound ease toward where the settled rings put them.
    const dimSpeed = 0.25; // about four seconds a step: slow, never sudden
    world.dim += (dimTarget(world) - world.dim) * Math.min(1, dt / dimSpeed);
    world.quiet += (quietTarget(world) - world.quiet) * Math.min(1, dt / dimSpeed);
    if (world.settledCount === RINGS.length) {
      world.phase = 'breath';
      world.breathIndex = 0;
      world.breathPhase = 'in';
      world.breathT = 0;
    }
  } else if (world.phase === 'breath') {
    world.breathT += dt;
    const span = world.breathPhase === 'in' ? BREATH_IN_S : BREATH_OUT_S;
    if (world.breathT >= span) {
      world.breathT = 0;
      if (world.breathPhase === 'in') {
        world.breathPhase = 'out';
      } else {
        world.breathPhase = 'in';
        world.breathIndex += 1;
        if (world.breathIndex >= BREATHS_TOTAL) {
          world.phase = 'rest';
          events |= EVENT_BREATH_DONE;
        }
      }
    }
    // The last light fades out with the last breaths.
    world.dim += (DIM_FLOOR - world.dim) * Math.min(1, dt / 4);
    world.quiet += (QUIET_FLOOR - world.quiet) * Math.min(1, dt / 4);
  } else if (world.phase === 'rest') {
    world.dim += (DIM_FLOOR - world.dim) * Math.min(1, dt / 4);
  }
  return events;
}

// The dial's centre, shared by input and render.
export function dialCentre() {
  return { x: DIAL_CX, y: DIAL_CY };
}

// A short, human line about the session that just ended, kept for next time.
export function lastSessionLine(world) {
  if (!world.lastSession) return '';
  return `Last session · ${world.lastSession}`;
}

export function recordLastSession(world, when) {
  world.lastSession = when;
}

// A fresh shuffle's starting turns, for the self-test: no ring starts home.
export function startingTurns(random) {
  const turns = shuffled(random, [1, 2, 3, 4, 5, 6, 7]).slice(0, RINGS.length);
  return turns;
}

export { randomInt };
