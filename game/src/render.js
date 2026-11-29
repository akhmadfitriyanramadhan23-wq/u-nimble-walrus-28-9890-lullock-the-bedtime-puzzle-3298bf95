// render.js: everything the eye sees, drawn in code — no images, no fonts
// from the network, only the canvas and the system fonts. The palette is one
// calm indigo night; the dial on the left holds the puzzle, the panel on the
// right holds the night's progress. As the rings settle, a veil deepens over
// the scene and the stars come out, while the panel stays readable.

import {
  DIAL_CX, DIAL_CY, PANEL_W, PANEL_X, RINGS, SEGMENT_ANGLE, SEGMENTS, VIEW_H, VIEW_W,
} from './config.js';
import { breathLabel, breathProgress, moonPhase } from './world.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function hexToRgba(hex, alpha) {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawStar(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawMotif(ctx, motif, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (motif === 'crescent') {
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.5, 0, Math.PI * 2);
    ctx.arc(size * 0.22, -size * 0.08, size * 0.42, 0, Math.PI * 2);
    ctx.fill('evenodd');
  } else if (motif === 'star') {
    drawStar(ctx, 0, 0, size * 0.55, color);
    drawStar(ctx, size * 0.28, size * 0.28, size * 0.22, color);
  } else if (motif === 'wave') {
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, -size * 0.12);
    ctx.quadraticCurveTo(-size * 0.25, -size * 0.42, 0, -size * 0.12);
    ctx.quadraticCurveTo(size * 0.25, size * 0.18, size * 0.5, -size * 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, size * 0.28);
    ctx.quadraticCurveTo(-size * 0.25, -size * 0.02, 0, size * 0.28);
    ctx.quadraticCurveTo(size * 0.25, size * 0.58, size * 0.5, size * 0.28);
    ctx.stroke();
  } else if (motif === 'lantern') {
    const w = size * 0.44;
    const h = size * 0.62;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, size * 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, -h / 2);
    ctx.lineTo(w * 0.32, -h / 2);
    ctx.moveTo(0, -h / 2 - size * 0.16);
    ctx.lineTo(0, -h / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, size * 0.05, size * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === 'flake') {
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * size * 0.5, -Math.sin(a) * size * 0.5);
      ctx.lineTo(Math.cos(a) * size * 0.5, Math.sin(a) * size * 0.5);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The moon at the dial's centre waxes as the rings rest: new, crescent,
// half, gibbous, full. It is the session's progress — never a timer.
function drawMoon(ctx, cx, cy, r, phase, dim) {
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.4);
  glow.addColorStop(0, `rgba(232, 217, 160, ${0.22 * dim + 0.08})`);
  glow.addColorStop(1, 'rgba(232, 217, 160, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  // The dark face first, then the lit part, carved by a sliding shadow.
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#1b2340';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const lit = 0.12 + 0.88 * phase;
  ctx.fillStyle = hexToRgba('#f4e7bd', lit);
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // The shadow slides off to the right as the moon waxes: centred on the
  // disc at new moon, clear of it at full moon.
  ctx.fillStyle = '#1b2340';
  const shadowX = cx + r * phase * 2.1;
  ctx.beginPath();
  ctx.arc(shadowX, cy, r * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(244, 231, 189, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawDial(ctx, world) {
  const { rings, selected } = world;
  // Moonlight behind the dial, fading as the night deepens.
  const halo = ctx.createRadialGradient(DIAL_CX, DIAL_CY, 60, DIAL_CX, DIAL_CY, 360);
  halo.addColorStop(0, `rgba(170, 185, 240, ${0.10 * world.dim})`);
  halo.addColorStop(1, 'rgba(170, 185, 240, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(DIAL_CX - 380, DIAL_CY - 380, 760, 760);

  for (let ri = 0; ri < rings.length; ri += 1) {
    const ring = rings[ri];
    const rMid = (ring.rOuter + ring.rInner) / 2;
    const band = ring.rOuter - ring.rInner;
    if (ring.settled && ring.glow > 0.02) {
      ctx.save();
      ctx.shadowColor = ring.color;
      ctx.shadowBlur = 22 * ring.glow;
      ctx.beginPath();
      ctx.arc(DIAL_CX, DIAL_CY, rMid, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(ring.color, 0.45 * ring.glow);
      ctx.lineWidth = band * 0.7;
      ctx.stroke();
      ctx.restore();
    }
    for (let s = 0; s < SEGMENTS; s += 1) {
      const a0 = ring.angle - Math.PI / 2 - SEGMENT_ANGLE / 2 + s * SEGMENT_ANGLE;
      const a1 = a0 + SEGMENT_ANGLE;
      const isKey = s === 0;
      const base = ring.settled ? 0.82 : ri === selected ? 0.5 : 0.38;
      const alpha = isKey ? Math.min(1, base + 0.3) : base;
      ctx.beginPath();
      ctx.arc(DIAL_CX, DIAL_CY, ring.rOuter, a0, a1);
      ctx.arc(DIAL_CX, DIAL_CY, ring.rInner, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(ring.color, alpha);
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 14, 32, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // The motif at the segment's heart.
      const mid = (a0 + a1) / 2;
      const mx = DIAL_CX + Math.cos(mid) * rMid;
      const my = DIAL_CY + Math.sin(mid) * rMid;
      const size = band * 0.52 * (isKey ? 1.25 : 1);
      drawMotif(ctx, ring.motif, mx, my, size, hexToRgba(ring.color, Math.min(1, alpha + 0.25)));
      if (isKey) {
        // The bright key piece: a gold bead on the band's outer edge.
        const bx = DIAL_CX + Math.cos(mid) * (ring.rOuter - 7);
        const by = DIAL_CY + Math.sin(mid) * (ring.rOuter - 7);
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#f4e7bd';
        ctx.fill();
      }
    }
    if (ri === selected && !ring.settled) {
      ctx.beginPath();
      ctx.arc(DIAL_CX, DIAL_CY, ring.rOuter + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(244, 231, 189, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(DIAL_CX, DIAL_CY, ring.rInner - 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // The golden notch at the top: where every bright piece must come to rest.
  ctx.save();
  ctx.translate(DIAL_CX, DIAL_CY - RINGS[0].rOuter - 12);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(-11, -8);
  ctx.lineTo(11, -8);
  ctx.closePath();
  ctx.fillStyle = '#f4e7bd';
  ctx.fill();
  ctx.restore();

  drawMoon(ctx, DIAL_CX, DIAL_CY, 56, moonPhase(world), world.dim);
}

function drawSky(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#232c4e');
  sky.addColorStop(0.55, '#161d3a');
  sky.addColorStop(1, '#0c1024');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // The stars come out as the scene dims — never the other way round.
  const starBoost = 0.35 + (1 - world.dim) * 0.65;
  for (const star of world.stars) {
    const twinkle = 0.65 + 0.35 * Math.sin(world.time * star.speed + star.twinkle);
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220, 228, 255, ${0.75 * starBoost * twinkle})`;
    ctx.fill();
  }
  // Two soft ridges along the bottom, for depth.
  const ridgeColors = ['#0d1128', '#0a0e20'];
  world.hills.forEach((ridge, layer) => {
    ctx.beginPath();
    ctx.moveTo(-20, VIEW_H);
    ridge.points.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(1300, VIEW_H);
    ctx.closePath();
    ctx.fillStyle = ridgeColors[layer];
    ctx.fill();
  });
}

function panelBox(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = 'rgba(10, 14, 32, 0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 210, 240, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawPanel(ctx, world, opts) {
  const x = PANEL_X;
  const w = PANEL_W;
  panelBox(ctx, x, 24, w, 672);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Title.
  ctx.fillStyle = '#f4e7bd';
  ctx.font = `600 30px ${SERIF}`;
  ctx.fillText('Lullock', x + 24, 68);
  ctx.fillStyle = 'rgba(200, 210, 240, 0.75)';
  ctx.font = `15px ${SANS}`;
  ctx.fillText('a bedtime puzzle', x + 24, 92);
  ctx.strokeStyle = 'rgba(200, 210, 240, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x + 24, 108);
  ctx.lineTo(x + w - 24, 108);
  ctx.stroke();

  if (world.phase === 'title') {
    ctx.fillStyle = '#dfe6ff';
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText('How a session goes', x + 24, 146);
    const steps = [
      ['1', 'Turn each ring’s bright piece', 'up to the golden notch.'],
      ['2', 'The night dims and quiets', 'as the rings come to rest.'],
      ['3', 'Four slow breaths,', 'then sleep. That is all.'],
    ];
    let y = 182;
    for (const [num, a, b] of steps) {
      ctx.fillStyle = '#f4e7bd';
      ctx.font = `600 20px ${SERIF}`;
      ctx.fillText(num, x + 24, y);
      ctx.fillStyle = 'rgba(223, 230, 255, 0.92)';
      ctx.font = `16px ${SANS}`;
      ctx.fillText(a, x + 52, y - 4);
      ctx.fillStyle = 'rgba(200, 210, 240, 0.7)';
      ctx.fillText(b, x + 52, y + 18);
      y += 62;
    }
    ctx.fillStyle = 'rgba(200, 210, 240, 0.6)';
    ctx.font = `14px ${SANS}`;
    ctx.fillText('No score. No timer. Nothing to lose.', x + 24, y + 30);
    ctx.fillText('Just the night, turning slowly.', x + 24, y + 52);
    return;
  }

  // The night so far: five small moons that fill as the rings rest.
  ctx.fillStyle = '#dfe6ff';
  ctx.font = `600 16px ${SANS}`;
  ctx.fillText('The night so far', x + 24, 146);
  for (let i = 0; i < RINGS.length; i += 1) {
    const mx = x + 40 + i * 34;
    const my = 176;
    const filled = i < world.settledCount;
    ctx.beginPath();
    ctx.arc(mx, my, 11, 0, Math.PI * 2);
    ctx.fillStyle = filled ? '#f4e7bd' : 'rgba(200, 210, 240, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 231, 189, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(200, 210, 240, 0.7)';
  ctx.font = `14px ${SANS}`;
  const moonWords = ['new moon', 'a thin crescent', 'half moon', 'gibbous moon', 'nearly full', 'full moon'];
  ctx.fillText(`${world.settledCount} of 5 rings resting · ${moonWords[world.settledCount]}`, x + 24, 206);

  // The ring roster: every layer named, with its state in plain words.
  let y = 244;
  ctx.fillStyle = '#dfe6ff';
  ctx.font = `600 16px ${SANS}`;
  ctx.fillText('The five layers', x + 24, y);
  y += 30;
  world.rings.forEach((ring, i) => {
    const rowH = 44;
    if (i === world.selected && world.phase === 'play') {
      ctx.beginPath();
      ctx.roundRect(x + 12, y - 24, w - 24, rowH, 8);
      ctx.fillStyle = 'rgba(244, 231, 189, 0.08)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x + 34, y - 8, 7, 0, Math.PI * 2);
    ctx.fillStyle = ring.color;
    ctx.fill();
    ctx.fillStyle = ring.settled ? '#f4e7bd' : '#dfe6ff';
    ctx.font = `${i === world.selected && world.phase === 'play' ? '600 ' : ''}17px ${SANS}`;
    ctx.fillText(ring.name, x + 52, y - 2);
    ctx.fillStyle = ring.settled ? 'rgba(244, 231, 189, 0.9)' : 'rgba(200, 210, 240, 0.6)';
    ctx.font = `14px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(ring.settled ? 'resting ✓' : i === world.selected && world.phase === 'play' ? 'turning…' : 'waiting', x + w - 24, y - 2);
    ctx.textAlign = 'left';
    y += rowH;
  });

  // The sound, quieting: three bars that sink as the session deepens.
  y += 6;
  ctx.strokeStyle = 'rgba(200, 210, 240, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x + 24, y);
  ctx.lineTo(x + w - 24, y);
  ctx.stroke();
  y += 32;
  ctx.fillStyle = '#dfe6ff';
  ctx.font = `600 16px ${SANS}`;
  ctx.fillText('Sound', x + 24, y);
  const barH = [22, 16, 10].map((h) => h * (0.35 + 0.65 * world.quiet));
  barH.forEach((h, i) => {
    ctx.fillStyle = opts.muted ? 'rgba(200, 210, 240, 0.2)' : 'rgba(143, 195, 217, 0.85)';
    ctx.fillRect(x + 110 + i * 16, y - h, 9, h);
  });
  ctx.fillStyle = 'rgba(200, 210, 240, 0.7)';
  ctx.font = `14px ${SANS}`;
  ctx.fillText(opts.muted ? 'muted (M)' : world.quiet > 0.8 ? 'soft pad · night air' : world.quiet > 0.6 ? 'quieter now' : 'barely a whisper', x + 170, y - 2);

  // The gentle instruction, always the same two lines.
  y += 44;
  ctx.fillStyle = 'rgba(223, 230, 255, 0.85)';
  ctx.font = `15px ${SANS}`;
  ctx.fillText('Turn each ring’s bright piece up', x + 24, y);
  ctx.fillText('to the golden notch. Slowly.', x + 24, y + 22);
  if (world.phase === 'breath') {
    y += 52;
    ctx.fillStyle = '#f4e7bd';
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText('Breathe with the circle.', x + 24, y);
    ctx.fillStyle = 'rgba(200, 210, 240, 0.75)';
    ctx.font = `15px ${SANS}`;
    ctx.fillText(`Breath ${Math.min(world.breathIndex + 1, 4)} of 4 — in… out…`, x + 24, y + 24);
  }
  if (world.phase === 'rest') {
    y += 52;
    ctx.fillStyle = '#f4e7bd';
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText('Goodnight.', x + 24, y);
    ctx.fillStyle = 'rgba(200, 210, 240, 0.75)';
    ctx.font = `15px ${SANS}`;
    ctx.fillText('The night is yours now.', x + 24, y + 24);
    if (opts.lastSession) {
      ctx.fillText(opts.lastSession, x + 24, y + 52);
    }
  }
}

function drawBreath(ctx, world) {
  const p = breathProgress(world);
  const r = 62 + p * 108;
  const cx = DIAL_CX;
  const cy = DIAL_CY;
  const glow = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.6);
  glow.addColorStop(0, 'rgba(185, 167, 230, 0.20)');
  glow.addColorStop(1, 'rgba(185, 167, 230, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(232, 217, 160, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(185, 167, 230, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // A calm dark field behind the words, so the cue reads at a glance.
  ctx.beginPath();
  ctx.roundRect(cx - 165, cy - 70, 330, 112, 18);
  ctx.fillStyle = 'rgba(10, 14, 32, 0.6)';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4e7bd';
  ctx.font = `52px ${SERIF}`;
  ctx.fillText(breathLabel(world), cx, cy - 8);
  ctx.fillStyle = 'rgba(223, 230, 255, 0.85)';
  ctx.font = `19px ${SANS}`;
  ctx.fillText(`Breath ${world.breathIndex + 1} of 4`, cx, cy + 34);
  ctx.textAlign = 'left';
}

function drawTitle(ctx) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4e7bd';
  ctx.font = `64px ${SERIF}`;
  ctx.fillText('Lullock', DIAL_CX, 150);
  ctx.fillStyle = 'rgba(223, 230, 255, 0.9)';
  ctx.font = `21px ${SANS}`;
  ctx.fillText('the bedtime puzzle that dims you to sleep', DIAL_CX, 186);
  ctx.fillStyle = 'rgba(200, 210, 240, 0.75)';
  ctx.font = `17px ${SANS}`;
  ctx.fillText('Press Enter — or click — to begin', DIAL_CX, 668);
  ctx.textAlign = 'left';
}

function drawRest(ctx, world, opts) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4e7bd';
  ctx.font = `58px ${SERIF}`;
  ctx.fillText('Goodnight.', DIAL_CX, 168);
  ctx.fillStyle = 'rgba(223, 230, 255, 0.9)';
  ctx.font = `21px ${SANS}`;
  ctx.fillText('The night is yours. Sleep well.', DIAL_CX, 206);
  ctx.fillStyle = 'rgba(200, 210, 240, 0.7)';
  ctx.font = `16px ${SANS}`;
  ctx.fillText('Press R — or click — to begin again', DIAL_CX, 668);
  if (opts.lastSession) {
    ctx.fillText(opts.lastSession, DIAL_CX, 640);
  }
  ctx.textAlign = 'left';
}

function drawHint(ctx, world) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200, 210, 240, 0.62)';
  ctx.font = `15px ${SANS}`;
  ctx.fillText('Drag a ring to turn it  ·  ← → turn the chosen ring  ·  1–5 choose a ring  ·  M sound', DIAL_CX, 700);
  ctx.textAlign = 'left';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  function draw(world, opts) {
    drawSky(ctx, world);
    // The dial, dimmed on the title screen so the words can lead.
    ctx.save();
    if (world.phase === 'title') ctx.globalAlpha = 0.45;
    drawDial(ctx, world);
    ctx.restore();
    if (world.phase === 'title') drawTitle(ctx);
    if (world.phase === 'breath') drawBreath(ctx, world);
    if (world.phase === 'rest') drawRest(ctx, world, opts);
    // The veil: the scene deepens as the rings rest; the panel stays clear.
    const veil = (1 - world.dim) * 0.62;
    if (veil > 0.005) {
      ctx.fillStyle = `rgba(5, 7, 18, ${veil})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    drawPanel(ctx, world, opts);
    if (world.phase === 'play') drawHint(ctx, world);
  }

  return { draw };
}
