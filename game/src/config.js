// Lullock — one slow rotating puzzle that dims you to sleep.
// config.js: every number and name the rest of the game shares, in one place.
// The puzzle is five concentric rings, one night layer each. Turning a ring
// until its bright key segment meets the golden notch at the top settles it;
// each settled ring dims the scene one step and quiets the sound one step.
// There is no score, no timer, no fail state and no fast action on purpose.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The dial lives on the left; the right quarter is the quiet HUD panel.
export const DIAL_CX = 470;
export const DIAL_CY = 360;
export const PANEL_X = 928;
export const PANEL_W = 352;

// A ring is one named night layer. rOuter/rInner are its band on the dial,
// motif is the glyph its eight segments carry, keyMotif marks the one bright
// segment that must be turned up to the notch to settle the ring.
export const RINGS = [
  { name: 'Moonrise',  color: '#e8d9a0', glow: '#f4e7bd', rOuter: 302, rInner: 260, motif: 'crescent' },
  { name: 'Starfield', color: '#b9a7e6', glow: '#d3c6f2', rOuter: 256, rInner: 214, motif: 'star' },
  { name: 'Tide',      color: '#8fc3d9', glow: '#b3d9e8', rOuter: 210, rInner: 168, motif: 'wave' },
  { name: 'Lantern',   color: '#e8b07a', glow: '#f4c99b', rOuter: 164, rInner: 122, motif: 'lantern' },
  { name: 'Snowfall',  color: '#cfe3f2', glow: '#e4f0fa', rOuter: 118, rInner: 76,  motif: 'flake' },
];
export const SEGMENTS = 8; // eight segments a ring, so one step is 45 degrees.
export const SEGMENT_ANGLE = (Math.PI * 2) / SEGMENTS;

// How fast anything is allowed to turn: a gentle pace, never a spin.
// Keyboard turns at TURN_SPEED; a drag is capped at DRAG_MAX_SPEED.
export const TURN_SPEED = 0.55; // radians per second, held key
export const DRAG_MAX_SPEED = 0.9; // radians per second, dragged
// A ring within SNAP_WINDOW of home eases itself the last way in.
export const SNAP_WINDOW = 0.06; // radians, about 3.4 degrees
export const SNAP_TIME = 0.9; // seconds the gentle snap takes
// The dimming curve: brightness 1.0 at the start, 0.35 when all five rest.
export const DIM_PER_RING = 0.13;
export const DIM_FLOOR = 0.35;
// The quieting curve: the sound's gain 1.0 at the start, 0.4 at the end.
export const QUIET_PER_RING = 0.12;
export const QUIET_FLOOR = 0.4;

// The closing breathing cue: four slow breaths, five seconds in, five out.
export const BREATHS_TOTAL = 4;
export const BREATH_IN_S = 5;
export const BREATH_OUT_S = 5;

// The fixed-step loop; a longer stall is dropped, never replayed.
export const STEP = 1 / 60;
export const MAX_FRAME = 0.25;

// localStorage keeps one quiet line: the last session that ended softly.
export const LAST_SESSION_KEY = 'lullock:last-session';

export const SCREENS = {
  TITLE: 'title',
  PLAY: 'play',
  BREATH: 'breath',
  REST: 'rest',
};
