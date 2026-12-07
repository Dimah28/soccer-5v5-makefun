// main.js — boot, game loop, state machine and player actions.
// Title -> kickoff -> play -> goal -> play ... -> full time.
// Owns the clock, passing, shooting and the restart.

import { VIEW_W, VIEW_H, PITCH, pitchCenterY } from './pitch.js';
import { makeTeams, resetPositions, updateAI, carryBall, playerSpeed, autoSwitch, trySteal, shootBall, drainStamina } from './players.js';
import { makeBall, updateBall, trapBall } from './ball.js';
import { createInput } from './input.js';
import { draw, makeCrowd } from './render.js';
import { applyShot } from './shots.js';
import { createAudio } from './audio.js';

const MATCH_SECONDS = 180;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  ctx,
  canvas,
  phase: 'title', // title | play | goal | fulltime
  paused: false,
  clock: MATCH_SECONDS,
  score: { harimau: 0, elang: 0 },
  teams: makeTeams(),
  ball: makeBall(),
  controlled: null,
  crowd: makeCrowd(),
  crowdExcite: 0,
  confetti: [],
  bannerText: null,
  goalTimer: 0,
  scorer: null,
  lastTouch: null,
  charging: false,
  charge: 0,
  chargeTime: 0,
  time: 0,
  switchTimer: 0,
  audio: null,
};

resetPositions(state, 'harimau');
state.phase = 'title';

const input = createInput(canvas);
state.audio = createAudio();
input.onAnyKey = () => state.audio.unlock();

// --- Player actions -------------------------------------------------------

function doPass(targetPoint) {
  if (state.phase !== 'play' || state.paused) return;
  const carrier = state.ball.owner;
  if (!carrier || carrier.team.key !== 'harimau') return;
  const mates = state.teams.harimau.filter((p) => p !== carrier && p.role !== 'GK');
  if (!mates.length) return;
  let receiver;
  if (targetPoint) {
    // Click pass: nearest teammate to the click.
    receiver = mates.slice().sort((a, b) => Math.hypot(a.x - targetPoint.x, a.y - targetPoint.y) - Math.hypot(b.x - targetPoint.x, b.y - targetPoint.y))[0];
  } else {
    // Space pass: best teammate in the move/aim direction, else most open.
    const dx = input.moveX;
    const dy = input.moveY;
    const scored = mates.map((m) => {
      const vx = m.x - carrier.x;
      const vy = m.y - carrier.y;
      const d = Math.hypot(vx, vy) || 1;
      const align = dx || dy ? (vx * dx + vy * dy) / d : 0;
      const forward = (m.x - carrier.x) / 120; // prefer up the pitch
      return { m, s: align * 2 + forward + (d > 90 ? 0.4 : 0) };
    });
    scored.sort((a, b) => b.s - a.s);
    receiver = scored[0].m;
  }
  const ball = state.ball;
  carrier.hasBall = false;
  ball.owner = null;
  ball.receiver = receiver;
  const dx = receiver.x - ball.x;
  const dy = receiver.y - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 560;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = 40;
  state.lastTouch = carrier;
  state.audio.kick();
}

function startCharge() {
  if (state.phase === 'title') {
    startMatch();
    return;
  }
  if (state.phase !== 'play' || state.paused) return;
  const carrier = state.ball.owner;
  if (!carrier || carrier.team.key !== 'harimau') return;
  state.charging = true;
  state.charge = 0;
  state.chargeTime = 0;
}

function releaseShot() {
  if (!state.charging) return;
  state.charging = false;
  if (state.phase !== 'play' || state.paused) return;
  const carrier = state.ball.owner;
  if (!carrier || carrier.team.key !== 'harimau') return;
  const power = Math.max(0.12, state.charge);
  const goalX = PITCH.x + PITCH.w;
  const cy = pitchCenterY();
  // Aim slightly up or down the goal mouth with the move direction.
  const aimY = cy + (input.moveY || 0) * 52 + (carrier.y > cy ? -8 : 8);
  shootBall(state, carrier, goalX, aimY, power);
  state.audio.kick();
}

input.onPass = () => doPass(null);
input.onShootStart = () => startCharge();
input.onShootRelease = () => releaseShot();
input.onRestart = () => {
  if (state.phase === 'fulltime') restartMatch();
};
input.onPause = () => {
  if (state.phase === 'play') state.paused = !state.paused;
};
// Click on the title screen starts the match; the handler returns true
// when it consumed the click as a start.
input.onStart = () => {
  if (state.phase === 'title') {
    startMatch();
    return true;
  }
  return false;
};

// --- Flow -----------------------------------------------------------------

function startMatch() {
  resetPositions(state, 'harimau');
  state.clock = MATCH_SECONDS;
  state.score = { harimau: 0, elang: 0 };
  state.phase = 'play';
  state.bannerText = null;
  state.crowdExcite = 0;
  state.audio.whistle();
}

function restartMatch() {
  startMatch();
}

function endMatch() {
  state.phase = 'fulltime';
  state.bannerText = null;
  state.audio.whistle();
  state.audio.whistle();
}

function afterGoal() {
  // Kick off again: the team that conceded restarts with the ball.
  const conceding = state.scorer && state.scorer.team.key === 'harimau' ? 'elang' : 'harimau';
  resetPositions(state, conceding);
  state.bannerText = null;
  state.phase = 'play';
}

// --- Per-tick update -------------------------------------------------------

function updateControlled(dt) {
  const c = state.controlled;
  if (!c || state.phase !== 'play') return;
  c.sprinting = input.sprint && c.stamina > 0;
  const mx = input.moveX;
  const my = input.moveY;
  if (mx || my) {
    const sp = playerSpeed(c);
    c.vx = mx * sp;
    c.vy = my * sp;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    const cl = { x: Math.max(PITCH.x + 12, Math.min(PITCH.x + PITCH.w - 12, c.x)), y: Math.max(PITCH.y + 12, Math.min(PITCH.y + PITCH.h - 12, c.y)) };
    c.x = cl.x;
    c.y = cl.y;
  } else {
    c.vx *= 0.8;
    c.vy *= 0.8;
  }
  drainStamina(c, dt);
  // Steal when the controlled player runs into the Elang carrier.
  if (state.ball.owner && state.ball.owner.team.key === 'elang') {
    trySteal(state, c, state.ball);
  }
  if (c.hasBall) carryBall(state, dt);
}

function update(dt) {
  state.time += dt;
  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    state.crowdExcite = Math.max(0, state.goalTimer / 2.6);
    for (const cf of state.confetti) {
      cf.x += cf.vx * dt;
      cf.y += cf.vy * dt;
      cf.vy += 260 * dt;
    }
    if (state.goalTimer <= 0) afterGoal();
    return;
  }
  if (state.phase !== 'play' || state.paused) return;

  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endMatch();
    return;
  }

  if (state.charging) {
    state.chargeTime += dt;
    state.charge = Math.min(1, state.chargeTime / 0.9);
    // Charging roots the shooter in place.
    const carrier = state.ball.owner;
    if (carrier) {
      carrier.vx = 0;
      carrier.vy = 0;
    }
  }

  // Click-to-pass, consumed once.
  if (input.clickPass) {
    const pt = input.clickPass;
    input.clickPass = null;
    doPass(pt);
  }

  updateControlled(dt);
  updateAI(state, dt);
  if (state.ball.owner) carryBall(state, dt);
  updateBall(state, dt);

  // Auto-switch control to the Harimau nearest the ball, twice a second.
  state.switchTimer -= dt;
  if (state.switchTimer <= 0) {
    state.switchTimer = 0.5;
    autoSwitch(state);
  }

  // Crowd excitement decays; confetti settles.
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.4);
  for (const cf of state.confetti) {
    cf.x += cf.vx * dt;
    cf.y += cf.vy * dt;
    cf.vy += 260 * dt;
  }
  if (state.confetti.length && state.phase === 'play' && state.crowdExcite === 0) {
    state.confetti.length = 0;
  }
}

// --- Boot -----------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(state);
  requestAnimationFrame(frame);
}

if (shot) {
  // Deterministic screenshot mode: freeze the exact moment, draw once.
  applyShot(state, shot);
  draw(state);
} else {
  requestAnimationFrame(frame);
}
