// input.js: mouse and keyboard, kept gentle on purpose.
// Dragging a ring turns it by the pointer's angle around the dial, capped at
// a slow pace by the world; the arrow keys turn the selected ring slowly.
// 1–5 choose a ring, Tab moves to the next, M mutes, Enter begins, R begins again.

import { DIAL_CX, DIAL_CY } from './config.js';
import { ringAtRadius } from './world.js';

export const ACTION_BEGIN = 1;
export const ACTION_AGAIN = 2;
export const ACTION_MUTE = 4;
export const ACTION_NEXT_RING = 8;

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    dragRing: -1,
    dragDelta: 0,
    lastPointerAngle: 0,
    actions: 0,
    selectedDelta: 0, // +1 / -1 from the 1–5 keys and Tab, consumed by main
    pointerDown: false,
  };

  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width - DIAL_CX;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height - DIAL_CY;
    return Math.atan2(y, x);
  }

  function pointerRadius(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width - DIAL_CX;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height - DIAL_CY;
    return Math.hypot(x, y);
  }

  canvas.addEventListener('pointerdown', (event) => {
    input.pointerDown = true;
    canvas.setPointerCapture(event.pointerId);
    input.lastPointerAngle = pointerAngle(event);
    input.dragRing = ringAtRadius(pointerRadius(event));
    input.dragDelta = 0;
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!input.pointerDown || input.dragRing < 0) return;
    const angle = pointerAngle(event);
    let delta = angle - input.lastPointerAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    input.lastPointerAngle = angle;
    input.dragDelta += delta;
  });

  function endPointer() {
    input.pointerDown = false;
    input.dragRing = -1;
    input.dragDelta = 0;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') event.preventDefault();
      return;
    }
    const key = event.key;
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault();
      input.keys.add(key);
    } else if (key >= '1' && key <= '5') {
      input.selectedDelta = Number(key) - 1; // absolute: ring 1 is index 0
      input.actions |= ACTION_NEXT_RING;
    } else if (key === 'Tab') {
      event.preventDefault();
      input.selectedDelta = -2; // -2 means "next ring"
      input.actions |= ACTION_NEXT_RING;
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      input.actions |= ACTION_BEGIN;
    } else if (key === 'r' || key === 'R') {
      input.actions |= ACTION_AGAIN;
    } else if (key === 'm' || key === 'M') {
      input.actions |= ACTION_MUTE;
    }
  });

  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.dragRing = -1;
    input.dragDelta = 0;
    input.pointerDown = false;
  });

  // -1 (left), +1 (right), or 0: the slow turn the world applies this step.
  input.turnDirection = function turnDirection() {
    if (input.keys.has('ArrowLeft') || input.keys.has('ArrowUp')) return -1;
    if (input.keys.has('ArrowRight') || input.keys.has('ArrowDown')) return 1;
    return 0;
  };

  // The drag since the last take, then cleared.
  input.takeDrag = function takeDrag() {
    const out = { ring: input.dragRing, delta: input.dragDelta };
    input.dragDelta = 0;
    return out;
  };

  input.takeActions = function takeActions() {
    const out = input.actions;
    input.actions = 0;
    return out;
  };

  input.takeSelected = function takeSelected() {
    const out = input.selectedDelta;
    input.selectedDelta = 0;
    return out;
  };

  return input;
}
