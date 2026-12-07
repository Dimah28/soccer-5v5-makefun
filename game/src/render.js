// render.js — everything the eye sees. One job: draw the state.
// Pitch, crowd, players (kits + numbers), ball with shadow + trail,
// scoreboard, banners, HUD footer and the title / full-time overlays.

import { PITCH, VIEW_W, VIEW_H, drawPitch, goalMouth, pitchCenterY } from './pitch.js';

const CROWD_COLORS = ['#ffd23f', '#ff5d8f', '#ffffff', '#7ee0a3', '#ff9f43', '#c084fc'];

// Pre-built crowd: fixed seats with a colour each; excitement makes them jump.
export function makeCrowd() {
  const dots = [];
  for (let x = 16; x < VIEW_W - 8; x += 18) {
    dots.push({ x, y: 34 + (x % 36 === 0 ? 22 : 0), c: CROWD_COLORS[(x / 18) % CROWD_COLORS.length | 0], ph: (x * 0.37) % (Math.PI * 2) });
  }
  for (let x = 16; x < VIEW_W - 8; x += 18) {
    dots.push({ x, y: 648 + (x % 36 === 0 ? 20 : 0), c: CROWD_COLORS[((x / 18) + 2) % CROWD_COLORS.length | 0], ph: (x * 0.53) % (Math.PI * 2) });
  }
  return dots;
}

export function draw(state) {
  const ctx = state.ctx;
  // Outside the pitch: dark stands.
  ctx.fillStyle = '#14261a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawCrowd(state);
  drawPitch(ctx);
  drawPlayers(state);
  drawBall(state);
  drawConfetti(state);
  drawScoreboard(state);
  drawBanner(state);
  drawFooter(state);
  if (state.phase === 'title') drawTitle(state);
  if (state.phase === 'fulltime') drawFullTime(state);
  if (state.paused) drawPaused(state);
}

function drawCrowd(state) {
  const ctx = state.ctx;
  const t = state.time;
  for (const d of state.crowd) {
    const jump = state.crowdExcite > 0 ? Math.abs(Math.sin(t * 9 + d.ph)) * 12 * state.crowdExcite : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(state) {
  const ctx = state.ctx;
  const all = [...state.teams.harimau, ...state.teams.elang];
  // Controlled player gets a ring so the eye finds them instantly.
  const ctrl = state.controlled;
  for (const p of all) {
    const celebrating = p.celebrate > 0;
    const bob = celebrating ? Math.abs(Math.sin(state.time * 10)) * 10 : 0;
    const y = p.y - bob;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ring for the controlled player.
    if (p === ctrl && state.phase === 'play') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, y, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body: shirt circle + shorts block.
    ctx.fillStyle = p.team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.team.shorts;
    ctx.fillRect(p.x - 8, y + 8, 16, 9);
    // Shirt number, white, centred.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, y - 1);
    // Stamina bar above the controlled player only.
    if (p === ctrl && state.phase === 'play') {
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - w / 2, y - 30, w, 5);
      ctx.fillStyle = p.stamina < 30 ? '#ff5252' : p.stamina < 55 ? '#ffd23f' : '#7ee0a3';
      ctx.fillRect(p.x - w / 2, y - 30, (w * p.stamina) / 100, 5);
    }
    // Ball carrier gets a tiny ball marker under the feet (ball is drawn
    // separately, this is just a ground dot when the ball is glued).
    void celebrating;
  }
}

function drawBall(state) {
  const ctx = state.ctx;
  const b = state.ball;
  const cy = pitchCenterY();
  void cy;
  // Motion trail: fading white dots behind the ball.
  for (let i = 0; i < b.trail.length; i++) {
    const pt = b.trail[i];
    const a = (i / b.trail.length) * 0.35;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3 + (i / b.trail.length) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow shrinks and fades as the ball rises — that is what sells height.
  const hFrac = Math.min(1, b.z / 220);
  ctx.fillStyle = `rgba(0,0,0,${(0.35 * (1 - hFrac * 0.7)).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 7, 9 - hFrac * 4, 4 - hFrac * 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball: white, grows slightly with height, black pentagon dot.
  const r = 8 + hFrac * 3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y - b.z, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - b.z - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Charge meter above the carrier while a shot is being charged.
  if (state.charging && b.owner && b.owner.team.key === 'harimau') {
    const w = 46;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(b.x - w / 2, b.y - 44, w, 7);
    ctx.fillStyle = state.charge > 0.66 ? '#ff5252' : '#ffd23f';
    ctx.fillRect(b.x - w / 2, b.y - 44, w * state.charge, 7);
  }
}

function drawConfetti(state) {
  const ctx = state.ctx;
  for (const c of state.confetti) {
    ctx.fillStyle = c.c;
    ctx.fillRect(c.x, c.y, c.s, c.s * 0.6);
  }
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(state) {
  const ctx = state.ctx;
  const flashing = state.phase === 'goal' && Math.floor(state.time * 6) % 2 === 0;
  const w = 340;
  const h = 46;
  const x = VIEW_W / 2 - w / 2;
  const y = 12;
  ctx.fillStyle = flashing ? '#ffd23f' : 'rgba(10,14,20,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = flashing ? '#111111' : '#ffffff';
  ctx.fillText(
    `HARIMAU  ${state.score.harimau}  —  ${state.score.elang}  ELANG`,
    VIEW_W / 2,
    y + 15,
  );
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = flashing ? '#111111' : '#ffd23f';
  ctx.fillText(fmtClock(state.clock), VIEW_W / 2, y + 35);
}

function drawBanner(state) {
  if (!state.bannerText) return;
  const ctx = state.ctx;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.rotate(-0.03);
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(state.bannerText, 0, 0);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(state.bannerText, 0, 0);
  ctx.restore();
}

function drawFooter(state) {
  const ctx = state.ctx;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
  ctx.fillStyle = '#dfe8df';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / arrows move   •   Space pass   •   Click pass toward click   •   Hold S / Enter to charge a shot   •   Shift sprint   •   P pause   •   R restart',
    VIEW_W / 2,
    VIEW_H - 13,
  );
  void state;
}

function drawTitle(state) {
  const ctx = state.ctx;
  ctx.fillStyle = 'rgba(6,12,8,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('HARIMAU vs ELANG', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('5-a-side arcade soccer  •  3-minute match', VIEW_W / 2, 244);
  ctx.fillStyle = '#dfe8df';
  ctx.font = '19px system-ui, sans-serif';
  const lines = [
    'Move: WASD or arrow keys      Sprint: Shift (drains stamina)',
    'Pass: Space — or click the pitch to pass toward the click',
    'Shoot: hold S or Enter to charge, release to shoot at the Elang goal',
    'First to outscore in 3 minutes wins. P pauses, R restarts after full time.',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, VIEW_W / 2, 310 + i * 32));
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) ctx.fillText('Press Enter or click to kick off', VIEW_W / 2, 480);
}

function drawFullTime(state) {
  const ctx = state.ctx;
  ctx.fillStyle = 'rgba(6,12,8,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(
    `HARIMAU ${state.score.harimau} — ${state.score.elang} ELANG`,
    VIEW_W / 2,
    330,
  );
  const winner =
    state.score.harimau > state.score.elang
      ? 'HARIMAU WIN!'
      : state.score.elang > state.score.harimau
        ? 'ELANG WIN!'
        : 'DRAW!';
  ctx.fillStyle = '#7ee0a3';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(winner, VIEW_W / 2, 392);
  ctx.fillStyle = '#dfe8df';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 450);
}

function drawPaused(state) {
  const ctx = state.ctx;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED — press P to resume', VIEW_W / 2, VIEW_H / 2);
}

export { goalMouth };
