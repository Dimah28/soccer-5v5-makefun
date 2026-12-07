// shots.js — deterministic screenshot states for the dossier images.
// ?shot=start|play|goal|end&seed=1 renders one frozen moment with fixed
// positions. No randomness here: the same URL always paints the same frame.

import { PITCH, pitchCenterY } from './pitch.js';
import { resetPositions } from './players.js';

export function applyShot(state, shot) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = pitchCenterY();

  if (shot === 'start') {
    resetPositions(state, 'harimau');
    state.phase = 'title';
    state.clock = 180;
    state.score = { harimau: 0, elang: 0 };
    state.bannerText = null;
    state.crowdExcite = 0;
    state.time = 0.5; // title blink on
    return;
  }

  if (shot === 'play') {
    resetPositions(state, 'harimau');
    state.phase = 'play';
    state.clock = 107; // 1:47 left
    state.score = { harimau: 0, elang: 0 };
    state.bannerText = null;
    state.crowdExcite = 0;
    state.time = 1.2;
    // Mid-play: Harimau MF has the ball on the right wing, Elang pressing,
    // ball in flight with a trail after a pass up the line.
    const mf = state.teams.harimau[3];
    const fw = state.teams.harimau[4];
    const df = state.teams.elang[1];
    mf.x = cx - 60;
    mf.y = cy - 130;
    fw.x = cx + 260;
    fw.y = cy - 90;
    df.x = cx - 20;
    df.y = cy - 110;
    state.teams.elang[3].x = cx + 120;
    state.teams.elang[3].y = cy + 40;
    state.teams.harimau[1].x = cx - 420;
    state.teams.harimau[1].y = cy + 150;
    mf.hasBall = false;
    state.ball.owner = null;
    state.ball.receiver = fw;
    state.ball.x = cx + 120;
    state.ball.y = cy - 118;
    state.ball.z = 6;
    state.ball.vx = 420;
    state.ball.vy = 30;
    state.ball.vz = 0;
    state.ball.trail = [
      { x: cx - 60, y: cy - 130 },
      { x: cx - 10, y: cy - 127 },
      { x: cx + 40, y: cy - 123 },
      { x: cx + 80, y: cy - 120 },
    ];
    state.controlled = fw;
    return;
  }

  if (shot === 'goal') {
    resetPositions(state, 'harimau');
    state.phase = 'goal';
    state.clock = 64; // 1:04 left
    state.score = { harimau: 1, elang: 0 };
    state.bannerText = 'GOAL!';
    state.goalTimer = 2.0;
    state.crowdExcite = 1;
    state.time = 0.6; // crowd mid-jump
    // Scorer celebrates in front of the Elang goal; ball is in the net.
    const fw = state.teams.harimau[4];
    fw.x = PITCH.x + PITCH.w - 190;
    fw.y = cy - 40;
    fw.celebrate = 2.0;
    state.scorer = fw;
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.w - 12;
    state.ball.y = cy + 10;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trail.length = 0;
    state.confetti = [];
    for (let i = 0; i < 60; i++) {
      state.confetti.push({
        x: PITCH.x + PITCH.w - 160 + ((i * 37) % 320) - 160,
        y: cy - 140 + ((i * 53) % 240) - 40,
        vx: 0,
        vy: 0,
        c: ['#ff7a1a', '#ffffff', '#ffd23f', '#ff5d8f'][i % 4],
        s: 5,
      });
    }
    state.controlled = fw;
    return;
  }

  if (shot === 'end') {
    resetPositions(state, 'harimau');
    state.phase = 'fulltime';
    state.clock = 0;
    state.score = { harimau: 2, elang: 1 };
    state.bannerText = null;
    state.crowdExcite = 0;
    state.time = 0.5;
    return;
  }
}
