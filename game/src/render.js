// Everything the eye sees: the pitch, the stands and crowd, the players, the ball,
// the scoreboard, and the title / pause / goal / full-time screens. Pure drawing:
// it never changes the game state, it only paints what main.js hands it.

import { GOAL_DEPTH, GOAL_HALF, PITCH_H, PITCH_W, PLAYER_RADIUS, TEAM_AWAY, TEAM_HOME } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';

const VIEW_W = 1280;
const VIEW_H = 720;
const OX = (VIEW_W - PITCH_W) / 2;   // pitch offset on the canvas
const OY = (VIEW_H - PITCH_H) / 2 + 8;

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');

  // The crowd is a fixed set of dots in the stands; excitement makes them jump.
  const crowd = [];
  for (let i = 0; i < 420; i++) {
    const top = Math.random() < 0.5;
    crowd.push({
      x: 40 + Math.random() * (VIEW_W - 80),
      y: top ? 8 + Math.random() * 22 : VIEW_H - 30 + Math.random() * 22,
      c: ['#ffd23f', '#ff6b6b', '#ffffff', '#7fd4ff', '#ff9f43'][Math.floor(Math.random() * 5)],
      ph: Math.random() * Math.PI * 2,
    });
  }

  function drawCrowd(excite, t) {
    for (const d of crowd) {
      const jump = excite ? Math.abs(Math.sin(t * 9 + d.ph)) * 7 : Math.abs(Math.sin(t * 1.2 + d.ph)) * 1.2;
      ctx.fillStyle = d.c;
      ctx.fillRect(d.x, d.y - jump, 3, 3);
    }
  }

  function drawPitch() {
    // Mown stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? '#2f9e44' : '#2b8a3e';
      ctx.fillRect(OX + (i * PITCH_W) / 10, OY, PITCH_W / 10, PITCH_H);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(OX, OY, PITCH_W, PITCH_H);
    // Halfway line and centre circle.
    ctx.beginPath(); ctx.moveTo(OX + PITCH_W / 2, OY); ctx.lineTo(OX + PITCH_W / 2, OY + PITCH_H); ctx.stroke();
    ctx.beginPath(); ctx.arc(OX + PITCH_W / 2, OY + PITCH_H / 2, 80, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(OX + PITCH_W / 2, OY + PITCH_H / 2, 5, 0, Math.PI * 2); ctx.fill();
    // Penalty boxes, six-yard boxes and penalty spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? OX : OX + PITCH_W;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(x0, OY + PITCH_H / 2 - 130, dir * 150, 260);
      ctx.strokeRect(x0, OY + PITCH_H / 2 - 78, dir * 60, 156);
      ctx.beginPath(); ctx.arc(x0 + dir * 105, OY + PITCH_H / 2, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x0 + dir * 150, OY + PITCH_H / 2, 55, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3); ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [OX, OY, 0, Math.PI / 2], [OX + PITCH_W, OY, Math.PI / 2, Math.PI],
      [OX, OY + PITCH_H, -Math.PI / 2, 0], [OX + PITCH_W, OY + PITCH_H, Math.PI, Math.PI * 1.5],
    ]) {
      ctx.beginPath(); ctx.arc(cx, cy, 18, a0, a1); ctx.stroke();
    }
  }

  function drawGoal(x, isLeft) {
    const gy = OY + PITCH_H / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    const gx = isLeft ? x - GOAL_DEPTH : x;
    ctx.fillRect(gx, gy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.strokeRect(gx, gy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(gx, gy - GOAL_HALF + (i * GOAL_HALF * 2) / 4); ctx.lineTo(gx + GOAL_DEPTH, gy - GOAL_HALF + (i * GOAL_HALF * 2) / 4); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x, gy - GOAL_HALF); ctx.lineTo(x, gy + GOAL_HALF); ctx.stroke();
  }

  function drawPlayer(p, controlled, t) {
    const x = OX + p.x, y = OY + p.y;
    const team = p.team === 'home' ? TEAM_HOME : TEAM_AWAY;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 5, PLAYER_RADIUS, PLAYER_RADIUS * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    if (controlled) {
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, PLAYER_RADIUS + 7, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = team.shirt;
    ctx.beginPath(); ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = team.trim; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, PLAYER_RADIUS - 1.5, 0, Math.PI * 2); ctx.stroke();
    // Facing tick and shirt number.
    ctx.strokeStyle = team.trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + p.faceX * (PLAYER_RADIUS + 4), y + p.faceY * (PLAYER_RADIUS + 4)); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.index + 1), x, y + 0.5);
    if (controlled) {
      // Stamina bar under the controlled player.
      const w = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - w / 2, y + PLAYER_RADIUS + 8, w, 6);
      ctx.fillStyle = p.stamina > 30 ? '#7CFC00' : '#ff5a3c';
      ctx.fillRect(x - w / 2, y + PLAYER_RADIUS + 8, w * Math.max(0, p.stamina) / 100, 6);
      ctx.fillStyle = '#fff';
      ctx.font = '9px sans-serif';
      ctx.fillText('STAMINA', x, y + PLAYER_RADIUS + 22);
    }
  }

  function drawBall(ball, t) {
    const x = OX + ball.x, y = OY + ball.y - ball.z * 0.55;
    const r = 8 + ball.z * 0.02;
    // Shadow stays on the turf and shrinks as the ball climbs.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(OX + ball.x + 2, OY + ball.y + 4, Math.max(3, 8 - ball.z * 0.03), Math.max(2, 4 - ball.z * 0.015), 0, 0, Math.PI * 2); ctx.fill();
    // Motion streak when it flies.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 260) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - (ball.vx / speed) * 26, y - (ball.vy / speed) * 26); ctx.lineTo(x, y); ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(x - 2, y - 2, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 3.5, y + 2.5, 1.8, 0, Math.PI * 2); ctx.fill();
  }

  function drawScoreboard(state) {
    const bw = 420, bh = 46, bx = (VIEW_W - bw) / 2, by = 6;
    ctx.fillStyle = 'rgba(8,20,12,0.92)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = TEAM_HOME.shirt;
    ctx.fillText(TEAM_HOME.short, bx + 52, by + bh / 2);
    ctx.fillStyle = '#fff';
    ctx.fillText(`${state.score.home}  -  ${state.score.away}`, bx + bw / 2, by + bh / 2);
    ctx.fillStyle = TEAM_AWAY.shirt;
    ctx.fillText(TEAM_AWAY.short, bx + bw - 52, by + bh / 2);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(fmtClock(state.timeLeft), bx + bw / 2, by + bh + 16);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px sans-serif';
    ctx.fillText('HARBOR LEAGUE  ·  FIRST TO 3 OR 3:00  ·  P PAUSE', bx + bw / 2, by + bh + 32);
  }

  function drawPowerMeter(state) {
    if (!state.controlled || state.screen !== SCREEN_PLAY) return;
    if (state.ball.owner !== state.controlled || state.charge <= 0) return;
    const p = state.controlled;
    const x = OX + p.x, y = OY + p.y;
    const w = 56, h = 8, bx = x - w / 2, by = y + PLAYER_RADIUS + 30;
    const power = state.charge;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx - 2, by - 2, w + 4, h + 4);
    ctx.fillStyle = power < 0.5 ? '#7CFC00' : power < 0.85 ? '#ffd23f' : '#ff5a3c';
    ctx.fillRect(bx, by, w * power, h);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, w, h);
    // A full charge flashes so the player knows to let go.
    if (power >= 1 && Math.floor(performance.now() / 150) % 2 === 0) {
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2;
      ctx.strokeRect(bx - 2, by - 2, w + 4, h + 4);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SHOT POWER', x, by + h + 8);
  }

  function drawAimLine(state) {
    if (!state.controlled || state.screen !== SCREEN_PLAY) return;
    const ball = state.ball;
    if (ball.owner !== state.controlled) return;
    const m = state.mouse;
    if (!m) return;
    ctx.strokeStyle = 'rgba(255,210,63,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(OX + ball.x, OY + ball.y);
    ctx.lineTo(m.x, m.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(5,15,9,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const pw = 640, ph = 150 + lines.length * 34;
    const px = (VIEW_W - pw) / 2, py = (VIEW_H - ph) / 2;
    ctx.fillStyle = 'rgba(10,30,18,0.95)';
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(title, VIEW_W / 2, py + 52);
    ctx.fillStyle = '#fff';
    ctx.font = '19px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, py + 108 + i * 34));
  }

  function drawGoalBanner(state) {
    const team = state.bannerTeam === 'home' ? TEAM_HOME : TEAM_AWAY;
    ctx.fillStyle = 'rgba(5,15,9,0.45)';
    ctx.fillRect(0, VIEW_H / 2 - 90, VIEW_W, 180);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('GOAL!', VIEW_W / 2, VIEW_H / 2 - 18);
    ctx.fillStyle = team.shirt;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`${team.name}  ${state.score.home} - ${state.score.away}`, VIEW_W / 2, VIEW_H / 2 + 52);
  }

  return {
    draw(state, screen, t) {
      ctx.fillStyle = '#0b1f14';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      const excite = state.phase === 'celebrate' || screen === SCREEN_FULLTIME;
      drawCrowd(excite, t);
      drawPitch();
      drawGoal(OX, true);
      drawGoal(OX + PITCH_W, false);
      const all = [...state.home, ...state.away];
      for (const p of all) drawPlayer(p, p === state.controlled, t);
      drawBall(state.ball, t);
      drawAimLine(state);
      drawPowerMeter(state);
      drawScoreboard(state);

      if (state.phase === 'celebrate') drawGoalBanner(state);
      if (screen === SCREEN_TITLE) {
        overlayPanel('HARBOR LEAGUE', [
          `${TEAM_HOME.name}  vs  ${TEAM_AWAY.name}  —  5-a-side, 3 minutes, first to 3`,
          'You play the Ember Rovers striker (#5). Chase the ball, it switches to you.',
          'Move: WASD / arrows   ·   Sprint: Shift   ·   Pass: K',
          'Shoot: hold Space or J to charge a shot, release to fire',
          'Mouse: click to pass toward the cursor, hold right-click to charge a shot.',
          'Press ENTER or click to kick off',
        ], '#ffd23f');
      } else if (screen === SCREEN_PAUSED) {
        overlayPanel('PAUSED', [
          `${TEAM_HOME.short} ${state.score.home} - ${state.score.away} ${TEAM_AWAY.short}   ·   ${fmtClock(state.timeLeft)} left`,
          'Press P or Esc to resume',
        ], '#7fd4ff');
      } else if (screen === SCREEN_FULLTIME) {
        const winner = state.score.home > state.score.away ? TEAM_HOME.name
          : state.score.away > state.score.home ? TEAM_AWAY.name : null;
        overlayPanel('FULL TIME', [
          `${TEAM_HOME.name} ${state.score.home} - ${state.score.away} ${TEAM_AWAY.name}`,
          winner ? `${winner} win the Harbor League derby!` : 'A hard-fought draw at the harbor.',
          'Press ENTER to play again',
        ], '#ffd23f');
      }
    },
  };
}
