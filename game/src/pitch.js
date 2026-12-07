// pitch.js — pitch dimensions, markings and goal geometry.
// One job: everything about the field itself. Canvas is 1280x720.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The playable rectangle. Crowd sits above it, controls footer below it.
export const PITCH = { x: 70, y: 96, w: 1140, h: 520 };
export const GOAL_HALF = 78; // half-width of the goal mouth, in px
export const GOAL_DEPTH = 26; // how far the goal box sticks out past the line
export const CROSSBAR_Z = 96; // ball z-height above this sails over the bar

export function pitchCenterY() {
  return PITCH.y + PITCH.h / 2;
}

export function goalMouth() {
  const cy = pitchCenterY();
  return { top: cy - GOAL_HALF, bottom: cy + GOAL_HALF, cy };
}

export function clampToPitch(x, y, margin = 14) {
  return {
    x: Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, x)),
    y: Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, y)),
  };
}

export function insidePitch(x, y) {
  return (
    x >= PITCH.x && x <= PITCH.x + PITCH.w && y >= PITCH.y && y <= PITCH.y + PITCH.h
  );
}

// Draw the striped grass, lines, boxes, spots and arcs. Pure canvas, no assets.
export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = pitchCenterY();

  // Grass: alternating mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9e4d' : '#358f45';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }

  // Outer touchlines.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);

  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes (both ends) + six-yard boxes + penalty spots + arcs.
  const boxW = 150;
  const boxH = 300;
  const sixW = 64;
  const sixH = 170;
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - boxW;
    ctx.strokeRect(bx, cy - boxH / 2, boxW, boxH);
    const sx = side === 0 ? x : x + w - sixW;
    ctx.strokeRect(sx, cy - sixH / 2, sixW, sixH);
    const px = side === 0 ? x + 104 : x + w - 104;
    ctx.beginPath();
    ctx.arc(px, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc outside the box.
    ctx.beginPath();
    ctx.arc(px, cy, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Corner arcs (quarter-circles hugging each corner).
    for (const [ccx, ccy, a0] of [
      [x, y, 0],
      [x + w, y, Math.PI / 2],
      [x + w, y + h, Math.PI],
      [x, y + h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(ccx, ccy, 16, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  drawGoals(ctx);
}

// Goals drawn as white frames sticking out past each end line.
export function drawGoals(ctx) {
  const { x, y, w } = PITCH;
  const m = goalMouth();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  // Left goal (Harimau defends this end).
  ctx.fillRect(x - GOAL_DEPTH, m.top, GOAL_DEPTH, m.bottom - m.top);
  ctx.strokeRect(x - GOAL_DEPTH, m.top, GOAL_DEPTH, m.bottom - m.top);
  // Right goal (Elang defends this end).
  ctx.fillRect(x + w, m.top, GOAL_DEPTH, m.bottom - m.top);
  ctx.strokeRect(x + w, m.top, GOAL_DEPTH, m.bottom - m.top);
  // Net hint: a few vertical threads.
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  for (let gy = m.top + 18; gy < m.bottom; gy += 18) {
    ctx.beginPath();
    ctx.moveTo(x - GOAL_DEPTH, gy);
    ctx.lineTo(x, gy);
    ctx.moveTo(x + w, gy);
    ctx.lineTo(x + w + GOAL_DEPTH, gy);
    ctx.stroke();
  }
  void y;
}
