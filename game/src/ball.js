// ball.js — ball physics: friction, fake height (z), goal detection.
// One job: where the ball goes once nobody owns it.

import { PITCH, GOAL_HALF, CROSSBAR_Z, pitchCenterY } from './pitch.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: pitchCenterY(),
    z: 0, // fake height above the grass, in px
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null,
    trail: [], // recent {x, y} points, for the motion trail
    receiver: null, // teammate the pass is aimed at, if any
  };
}

const GRAVITY = 620; // px/s^2 pulling the fake height back down
const FRICTION = 0.55; // per-second velocity retention on the ground

export function updateBall(state, dt) {
  const b = state.ball;
  if (b.owner) return; // glued to the carrier's feet (see carryBall)

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z > 0 || b.vz > 0) b.vz -= GRAVITY * dt;
  if (b.z <= 0) {
    b.z = 0;
    if (b.vz < -140) b.vz = -b.vz * 0.35; // small bounce
    else b.vz = 0;
  }
  // Rolling friction on the ground; less while airborne.
  const retain = Math.pow(b.z > 2 ? 0.92 : FRICTION, dt * 2.2);
  b.vx *= retain;
  b.vy *= retain;
  if (Math.hypot(b.vx, b.vy) < 6) {
    b.vx = 0;
    b.vy = 0;
  }

  // Trail for the motion blur (newest last, capped).
  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > 14) b.trail.shift();

  const speed = Math.hypot(b.vx, b.vy);
  // A slow rolling ball near a player gets trapped.
  if (speed < 420) {
    for (const p of [...state.teams.harimau, ...state.teams.elang]) {
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < 24 && b.z < 40) {
        trapBall(state, p);
        return;
      }
    }
  }
  // A pass finds its receiver even at pace.
  if (b.receiver) {
    const r = b.receiver;
    if (Math.hypot(r.x - b.x, r.y - b.y) < 26 && b.z < 60) {
      trapBall(state, r);
      return;
    }
  }

  checkGoalOrBounce(state);
}

export function trapBall(state, p) {
  const b = state.ball;
  p.hasBall = true;
  b.owner = p;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  b.z = 0;
  b.receiver = null;
  b.trail.length = 0;
  state.lastTouch = p;
  if (p.team.key === 'harimau') state.controlled = p;
}

// Goal or bounce off the lines. Returns 'harimau' | 'elang' when a goal
// is scored, otherwise null.
function checkGoalOrBounce(state) {
  const b = state.ball;
  const cy = pitchCenterY();
  const inMouth = b.y > cy - GOAL_HALF && b.y < cy + GOAL_HALF;

  if (b.x < PITCH.x) {
    if (inMouth && b.z < CROSSBAR_Z) {
      const gk = state.teams.harimau[0];
      if (Math.abs(gk.y - b.y) < 48 && b.z < 85) return keeperSave(state, gk, 1);
      return goalScored(state, 'elang');
    }
    b.x = PITCH.x;
    b.vx = Math.abs(b.vx) * 0.5;
  } else if (b.x > PITCH.x + PITCH.w) {
    if (inMouth && b.z < CROSSBAR_Z) {
      const gk = state.teams.elang[0];
      if (Math.abs(gk.y - b.y) < 48 && b.z < 85) return keeperSave(state, gk, -1);
      return goalScored(state, 'harimau');
    }
    b.x = PITCH.x + PITCH.w;
    b.vx = -Math.abs(b.vx) * 0.5;
  }
  if (b.y < PITCH.y) {
    b.y = PITCH.y;
    b.vy = Math.abs(b.vy) * 0.5;
  } else if (b.y > PITCH.y + PITCH.h) {
    b.y = PITCH.y + PITCH.h;
    b.vy = -Math.abs(b.vy) * 0.5;
  }
  return null;
}

// The keeper gets a hand to it: parry the ball back into play.
function keeperSave(state, gk, dirOut) {
  const b = state.ball;
  b.x = dirOut > 0 ? PITCH.x + 8 : PITCH.x + PITCH.w - 8;
  b.vx = dirOut * (Math.abs(b.vx) * 0.5 + 140);
  b.vy = (Math.random() - 0.5) * 260;
  b.vz = 70;
  b.receiver = null;
  if (state.audio) state.audio.kick();
  return null;
}

function goalScored(state, scorerKey) {
  // Guard: the ball sits past the line with zero velocity after a goal,
  // so without this the same goal would re-trigger every tick.
  if (state.phase === 'goal') return scorerKey;
  const b = state.ball;
  state.score[scorerKey] += 1;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  b.trail.length = 0;
  state.phase = 'goal';
  state.goalTimer = 2.6;
  state.crowdExcite = 1;
  state.banner = scorerKey === 'harimau' ? 'GOAL!' : 'ELANG SCORES!';
  state.scorer = state.lastTouch;
  if (state.scorer) state.scorer.celebrate = 2.6;
  // Confetti burst from the crowd behind the goal that was scored in.
  state.confetti.length = 0;
  const gx = scorerKey === 'harimau' ? PITCH.x + PITCH.w : PITCH.x;
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: gx + (Math.random() - 0.5) * 260,
      y: pitchCenterY() + (Math.random() - 0.5) * 220,
      vx: (Math.random() - 0.5) * 160,
      vy: -40 - Math.random() * 160,
      c: ['#ff7a1a', '#ffffff', '#ffd23f', '#1e6fd9', '#ff5d8f'][i % 5],
      s: 4 + Math.random() * 5,
    });
  }
  if (state.audio) state.audio.cheer();
  return scorerKey;
}
