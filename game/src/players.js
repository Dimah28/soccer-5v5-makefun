// players.js — teams, formations, AI (pressing, support runs, shooting)
// and stamina. One job: how the ten players move and tire.

import { PITCH, clampToPitch, pitchCenterY, GOAL_HALF, goalMouth } from './pitch.js';

export const TEAM = {
  HARIMAU: {
    key: 'harimau',
    name: 'HARIMAU',
    short: 'HAR',
    shirt: '#ff7a1a',
    shorts: '#1c1c22',
    socks: '#ff7a1a',
    attackX: PITCH.x + PITCH.w, // attacks the right goal
  },
  ELANG: {
    key: 'elang',
    name: 'ELANG',
    short: 'ELA',
    shirt: '#1e6fd9',
    shorts: '#ffffff',
    socks: '#1e6fd9',
    attackX: PITCH.x, // attacks the left goal
  },
};

// Formation spots, in fractions of the pitch (0..1 across, 0..1 down),
// from the team's own half looking toward the goal it attacks.
// Roles: GK, DF, DF, MF, FW.
const SPOTS = [
  { role: 'GK', fx: 0.04, fy: 0.5 },
  { role: 'DF', fx: 0.28, fy: 0.26 },
  { role: 'DF', fx: 0.28, fy: 0.74 },
  { role: 'MF', fx: 0.56, fy: 0.5 },
  { role: 'FW', fx: 0.72, fy: 0.5 },
];

export function makePlayer(team, index, num) {
  const spot = SPOTS[index];
  return {
    team,
    num,
    role: spot.role,
    fx: spot.fx,
    fy: spot.fy,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    stamina: 100,
    sprinting: false,
    hasBall: false,
    stealTimer: 0,
    shootTimer: 0,
    celebrate: 0, // >0 while doing a goal celebration
    homeX: 0,
    homeY: 0,
  };
}

export function makeTeams() {
  const harimau = [1, 2, 3, 4, 5].map((n, i) => makePlayer(TEAM.HARIMAU, i, n));
  const elang = [1, 2, 3, 4, 5].map((n, i) => makePlayer(TEAM.ELANG, i, n));
  return { harimau, elang };
}

export function allPlayers(state) {
  return [...state.teams.harimau, ...state.teams.elang];
}

// Place both teams in kickoff formation. `possession` is the team key
// that starts with the ball; its FW stands over the ball at centre.
export function resetPositions(state, possession) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = pitchCenterY();
  for (const p of state.teams.harimau) placeAtSpot(p, false, cx, cy);
  for (const p of state.teams.elang) placeAtSpot(p, true, cx, cy);
  // Kickoff taker stands on the ball.
  const taker = possession === 'harimau' ? state.teams.harimau[4] : state.teams.elang[4];
  taker.x = cx - (possession === 'harimau' ? 26 : -26);
  taker.y = cy;
  taker.hasBall = true;
  state.ball.owner = taker;
  state.ball.x = taker.x;
  state.ball.y = taker.y;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.trail.length = 0;
  state.controlled = possession === 'harimau' ? taker : state.teams.harimau[3];
}

function placeAtSpot(p, flip, cx, cy) {
  const fx = flip ? 1 - p.fx : p.fx;
  p.homeX = PITCH.x + PITCH.w * fx;
  p.homeY = PITCH.y + PITCH.h * p.fy;
  p.x = p.homeX;
  p.y = p.homeY;
  p.vx = 0;
  p.vy = 0;
  p.hasBall = false;
  p.stamina = 100;
  p.celebrate = 0;
  void cx;
  void cy;
}

// Speed in px/s. Sprinting is faster but drains stamina; tired legs are slow.
export function playerSpeed(p) {
  const tired = p.stamina < 30 ? 0.72 : p.stamina < 55 ? 0.86 : 1;
  const base = p.role === 'FW' ? 235 : p.role === 'MF' ? 225 : 210;
  if (p.sprinting && p.stamina > 0) return base * 1.45 * tired;
  return base * tired;
}

function moveToward(p, tx, ty, dt, speedScale = 1) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const sp = playerSpeed(p) * speedScale;
  p.vx = (dx / d) * sp;
  p.vy = (dy / d) * sp;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const c = clampToPitch(p.x, p.y, 12);
  p.x = c.x;
  p.y = c.y;
}

// The ball carrier dribbles: ball glued slightly ahead of the run direction.
export function carryBall(state, dt) {
  const c = state.ball.owner;
  if (!c) return;
  const dirx = Math.hypot(c.vx, c.vy) > 20 ? c.vx / Math.hypot(c.vx, c.vy) : c.team.attackX > c.x ? 1 : -1;
  const diry = Math.hypot(c.vx, c.vy) > 20 ? c.vy / Math.hypot(c.vx, c.vy) : 0;
  state.ball.x = c.x + dirx * 20;
  state.ball.y = c.y + diry * 20;
  state.ball.z = 0;
  void dt;
}

// Team shape shifts toward the ball: the whole team leans up the pitch
// when attacking and drops when defending. Returns the anchor point for a
// player whose home spot is (fx, fy).
export function shiftedHome(p, ballX, attacking) {
  const lean = attacking ? 0.1 : -0.06;
  const fx = Math.max(0.03, Math.min(0.97, p.fx + lean + (ballX - (PITCH.x + PITCH.w / 2)) / PITCH.w * 0.12));
  const fy = p.fy + (state_ballY(p) - 0.5) * 0.04;
  return { x: PITCH.x + PITCH.w * fx, y: PITCH.y + PITCH.h * Math.max(0.06, Math.min(0.94, fy)) };
}

function state_ballY(p) {
  return p.fy;
}

// --- AI update, called once per tick for every non-controlled player. ---
export function updateAI(state, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  const harimauHasIt = carrier && carrier.team.key === 'harimau';
  const elangHasIt = carrier && carrier.team.key === 'elang';

  for (const p of allPlayers(state)) {
    if (p === state.controlled) continue;
    if (p.celebrate > 0) {
      p.celebrate -= dt;
      continue; // scorer celebrates in place
    }
    // Goalkeeper: shuffles along the goal line tracking the ball's height
    // on the pitch, so shots have a keeper to beat.
    if (p.role === 'GK') {
      const goalX = p.team.key === 'harimau' ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
      const m = goalMouth();
      const ty = Math.max(
        m.top - 6,
        Math.min(m.bottom + 6, pitchCenterY() + (ball.y - pitchCenterY()) * 0.8),
      );
      moveToward(p, goalX, ty, dt, 1);
      drainStamina(p, dt);
      continue;
    }
    p.stealTimer = Math.max(0, p.stealTimer - dt);
    p.shootTimer = Math.max(0, p.shootTimer - dt);

    if (p.team.key === 'harimau') {
      if (harimauHasIt) {
        // Support runs: teammates push into space ahead of the ball.
        if (p !== carrier) supportRun(state, p, dt, ball);
      } else if (ball.owner) {
        // Pressing: nearest Harimau closes down the Elang carrier.
        pressOrHold(state, p, dt, ball, true);
      } else {
        chaseLooseBall(state, p, dt, ball);
      }
    } else {
      if (elangHasIt) {
        if (p !== carrier) supportRun(state, p, dt, ball);
        else elangCarrierBrain(state, p, dt, ball);
      } else if (ball.owner) {
        pressOrHold(state, p, dt, ball, false);
      } else {
        chaseLooseBall(state, p, dt, ball);
      }
    }
    drainStamina(p, dt);
  }
}

// Teammates without the ball make support runs into space ahead of play.
function supportRun(state, p, dt, ball) {
  const attacking = p.team.attackX > PITCH.x + PITCH.w / 2;
  const ahead = attacking ? 1 : -1;
  const home = shiftedHome(p, ball.x, true);
  // The two nearest outfielders push higher; the rest hold the shape.
  const mates = allPlayers(state).filter((q) => q.team === p.team && q !== ball.owner && q.role !== 'GK');
  mates.sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  const rank = mates.indexOf(p);
  const tx = home.x + (rank < 2 ? ahead * 90 : 0);
  const ty = home.y + (ball.y - pitchCenterY()) * 0.18;
  moveToward(p, tx, ty, dt, rank < 2 ? 1.05 : 0.9);
}

// Nearest defender presses the carrier; the rest hold a compact shape.
function pressOrHold(state, p, dt, ball, isHarimau) {
  const mates = allPlayers(state).filter((q) => q.team === p.team && q.role !== 'GK');
  mates.sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  const nearest = mates[0];
  if (p === nearest) {
    p.sprinting = p.stamina > 25;
    moveToward(p, ball.x, ball.y, dt, 1.08);
    trySteal(state, p, ball);
  } else {
    p.sprinting = false;
    const home = shiftedHome(p, ball.x, false);
    const goalX = p.team.key === 'harimau' ? PITCH.x : PITCH.x + PITCH.w;
    // Drop goal-side of the ball, between ball and own goal.
    const tx = home.x * 0.6 + (ball.x * 0.25 + goalX * 0.15);
    const ty = home.y * 0.7 + ball.y * 0.3;
    moveToward(p, tx, ty, dt, 0.9);
  }
  void isHarimau;
}

// Loose ball: nearest two from each team chase it.
function chaseLooseBall(state, p, dt, ball) {
  const mates = allPlayers(state).filter((q) => q.team === p.team);
  mates.sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  const rank = mates.indexOf(p);
  if (rank < 2 && p.role !== 'GK') {
    p.sprinting = p.stamina > 20;
    moveToward(p, ball.x, ball.y, dt, 1.05);
  } else {
    p.sprinting = false;
    const home = shiftedHome(p, ball.x, false);
    moveToward(p, home.x, home.y, dt, 0.85);
  }
}

// Elang carrier brain: dribble at the Harimau goal, shoot when in range.
function elangCarrierBrain(state, p, dt, ball) {
  const goalX = PITCH.x;
  const cy = pitchCenterY();
  const distGoal = Math.hypot(p.x - goalX, p.y - cy);
  p.sprinting = distGoal > 260 && p.stamina > 20;
  if (distGoal < 230 && p.shootTimer <= 0) {
    // Shoot: aim at the far corner of the Harimau goal.
    const aimY = cy + (p.y > cy ? -GOAL_HALF * 0.6 : GOAL_HALF * 0.6);
    shootBall(state, p, goalX, aimY, 0.55 + Math.random() * 0.4);
    p.shootTimer = 4;
    return;
  }
  // Dribble toward goal, veering away from the nearest Harimau defender.
  const har = state.teams.harimau.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  let ty = cy + (p.y - cy) * 0.35;
  if (har && Math.hypot(har.x - p.x, har.y - p.y) < 90) {
    ty = p.y + (har.y > p.y ? -70 : 70);
  }
  moveToward(p, goalX + 40, ty, dt, 1);
  carryBall(state, dt);
  void ball;
}

// A defender touching the carrier can win the ball (with a cooldown so
// possession does not flicker every frame).
export function trySteal(state, defender, ball) {
  const carrier = ball.owner;
  if (!carrier || carrier.team === defender.team) return;
  if (defender.stealTimer > 0) return;
  const d = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
  if (d < 24) {
    defender.stealTimer = 1.1;
    if (Math.random() < 0.7) {
      carrier.hasBall = false;
      defender.hasBall = true;
      ball.owner = defender;
      ball.vx = (Math.random() - 0.5) * 60;
      ball.vy = (Math.random() - 0.5) * 60;
      state.lastTouch = defender;
      if (defender.team.key === 'harimau') state.controlled = defender;
    }
  }
}

// Shared shot: used by the Elang AI and by the player's charged shot.
export function shootBall(state, shooter, targetX, targetY, power) {
  const ball = state.ball;
  shooter.hasBall = false;
  ball.owner = null;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 620 + 520 * power;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = 170 + 300 * power; // rising shot: fake height
  state.lastTouch = shooter;
}

// Sprint drains stamina, walking recovers it.
export function drainStamina(p, dt) {
  if (p.sprinting && Math.hypot(p.vx, p.vy) > 40) {
    p.stamina = Math.max(0, p.stamina - 26 * dt);
  } else {
    p.stamina = Math.min(100, p.stamina + 13 * dt);
  }
}

// When Harimau loses the ball, control switches to the Harimau player
// nearest the ball. Called on possession changes and every half second.
export function autoSwitch(state) {
  if (state.ball.owner && state.ball.owner.team.key === 'harimau') {
    state.controlled = state.ball.owner;
    return;
  }
  if (state.ball.owner && state.ball.owner.team.key === 'elang') {
    let best = null;
    let bd = Infinity;
    for (const p of state.teams.harimau) {
      if (p.role === 'GK') continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) state.controlled = best;
  }
}
