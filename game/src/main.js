// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The match moves between
// four screens — title, play, paused, full time — with a goal celebration in
// between. ?scene=kickoff|play|goal|fulltime stages that scene for a screenshot
// and sets window.__shotReady once painted.

import {
  CHARGE_SECONDS, MATCH_SECONDS, PITCH_H, PITCH_W, SPRINT_DRAIN, SPRINT_SPEED, STAMINA_MIN_SPRINT,
  STAMINA_REGEN, STEP, TEAM_AWAY, TEAM_HOME, WALK_SPEED, WIN_GOALS,
} from './config.js';
import { createBall, EVENT_BOUNCE, EVENT_GOAL, EVENT_KICK, goalSide, passBall, resetForKickoff, shootBallCharged, stepBall } from './physics.js';
import { createTeam, separatePlayers, stepAI, tryTrap } from './ai.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_FULLTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageScene } from './shots.js';

const MAX_FRAME = 0.25;
const CELEBRATE_SECONDS = 2.6;

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);

const state = {
  home: createTeam('home', false),
  away: createTeam('away', true),
  ball: createBall(),
  score: { home: 0, away: 0 },
  timeLeft: MATCH_SECONDS,
  screen: SCREEN_TITLE,
  phase: 'play',            // 'play' | 'celebrate' | 'over'
  celebrateLeft: 0,
  bannerTeam: null,
  controlled: null,         // the home player the human drives
  charge: 0,                // 0..1 shot power while the shoot key is held
  mouse: { x: 0, y: 0 },
  statusText: '',
};

state.home[4].isHuman = true;   // the human starts as the Ember Rovers striker

function announce(text) {
  state.statusText = text;
  status.textContent = text;
}

/** Line both teams up for a kick-off; `kickingOff` takes the centre spot. */
function resetPositions(kickingOff) {
  const freshHome = createTeam('home', false);
  const freshAway = createTeam('away', true);
  for (let i = 0; i < 5; i++) {
    Object.assign(state.home[i], freshHome[i], { stamina: 100 });
    Object.assign(state.away[i], freshAway[i], { stamina: 100 });
  }
  state.home[4].isHuman = true;
  const kicker = kickingOff === 'home' ? state.home[3] : state.away[3];
  state.ball.x = PITCH_W / 2; state.ball.y = PITCH_H / 2;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.ball.owner = kicker;
  state.ball.lastTouch = kickingOff;
  state.controlled = state.home[4];
  state.charge = 0;
}

function startMatch() {
  state.score = { home: 0, away: 0 };
  state.timeLeft = MATCH_SECONDS;
  state.phase = 'play';
  state.bannerTeam = null;
  resetPositions('home');
  state.screen = SCREEN_PLAY;
  audio.whistle(false);
  announce('Kick off! Ember Rovers versus Azure Tide.');
}

function endMatch() {
  state.phase = 'over';
  state.screen = SCREEN_FULLTIME;
  audio.whistle(true);
  const winner = state.score.home > state.score.away ? TEAM_HOME.name
    : state.score.away > state.score.home ? TEAM_AWAY.name : 'Nobody — a draw';
  announce(`Full time. ${TEAM_HOME.name} ${state.score.home}, ${TEAM_AWAY.name} ${state.score.away}. ${winner} wins.`);
}

function onGoal(side) {
  state.score[side] += 1;
  state.phase = 'celebrate';
  state.celebrateLeft = CELEBRATE_SECONDS;
  state.bannerTeam = side;
  audio.goalCheer();
  audio.whistle(false);
  announce(`Goal! ${side === 'home' ? TEAM_HOME.name : TEAM_AWAY.name} score. ${state.score.home} - ${state.score.away}.`);
}

/** The human always drives the home outfielder nearest the ball. */
function pickControlled() {
  if (state.ball.owner && state.ball.owner.team === 'home') {
    state.controlled = state.ball.owner;
    return;
  }
  let best = state.home[1], bestD = Infinity;
  for (const p of state.home) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  state.controlled = best;
}

function stepHuman(input, step) {
  const p = state.controlled;
  if (!p) return;
  const move = input.moveVector();
  const wantsSprint = input.sprinting() && (move.x !== 0 || move.y !== 0);
  const canSprint = p.stamina > STAMINA_MIN_SPRINT || p.sprinting;
  p.sprinting = wantsSprint && canSprint;
  // Charging a shot plants the player's feet: they move at half speed.
  const charging = state.ball.owner === p && input.shootHeld();
  const speed = (p.sprinting ? SPRINT_SPEED : WALK_SPEED) * (charging ? 0.5 : 1);
  p.vx = move.x * speed;
  p.vy = move.y * speed;
  if (move.x !== 0 || move.y !== 0) { p.faceX = move.x; p.faceY = move.y; }
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * step);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * step);

  if (state.ball.owner !== p) { state.charge = 0; return; }
  if (charging) {
    // Hold Space / J / right-click to charge the shot; the meter fills up.
    state.charge = Math.min(1, state.charge + step / CHARGE_SECONDS);
    return;
  }
  if (input.shootReleased()) {
    // Release to fire: a quick tap is a soft shot, a full charge is a rocket
    // that flies truer toward the corner.
    const power = Math.max(state.charge, 0.12);
    const goalX = PITCH_W;
    const spread = 140 - 100 * power;
    const goalY = PITCH_H / 2 + (Math.random() - 0.5) * spread;
    shootBallCharged(state.ball, p, goalX, goalY, power);
    state.charge = 0;
    audio.kick();
  } else if (input.passPressed()) {
    state.charge = 0;
    const m = input.mousePosition();
    // Clicking passes toward the cursor; K passes to the best open teammate.
    if (m.x > 0 && m.y > 0) {
      const tx = (m.x - (1280 - PITCH_W) / 2);
      const ty = (m.y - ((720 - PITCH_H) / 2 + 8));
      passBall(state.ball, p, tx, ty);
    } else {
      let bestMate = null, bestScore = -Infinity;
      for (const mate of state.home) {
        if (mate === p || mate.role === 'GK') continue;
        const upfield = mate.x - p.x;
        const nearestOpp = Math.min(...state.away.map((o) => Math.hypot(o.x - mate.x, o.y - mate.y)));
        const score = upfield * 0.6 + nearestOpp;
        if (score > bestScore) { bestScore = score; bestMate = mate; }
      }
      if (bestMate) passBall(state.ball, p, bestMate.x, bestMate.y);
    }
    audio.pass();
  }
}

function stepWorld(input, step) {
  if (state.phase === 'celebrate') {
    state.celebrateLeft -= step;
    stepBall(state.ball, step);
    if (state.celebrateLeft <= 0) {
      if (state.score.home >= WIN_GOALS || state.score.away >= WIN_GOALS) { endMatch(); return; }
      state.phase = 'play';
      resetForKickoff(state.ball, state.bannerTeam === 'home' ? 'away' : 'home');
      resetPositions(state.bannerTeam === 'home' ? 'away' : 'home');
    }
    return;
  }
  if (state.phase !== 'play') return;

  state.timeLeft -= step;
  if (state.timeLeft <= 0) { state.timeLeft = 0; endMatch(); return; }

  pickControlled();
  stepHuman(input, step);
  const all = [...state.home, ...state.away];
  for (const p of all) {
    if (p === state.controlled) continue;
    const action = stepAI(p, { ball: state.ball, home: state.home, away: state.away, timeLeft: state.timeLeft }, step);
    if (action === 'kick' || action === 'pass') audio.pass();
    else if (action === 'shoot') audio.kick();
    if (p.role !== 'GK' && p !== state.controlled) {
      p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * step);
    }
  }
  separatePlayers(all, step);
  const ev = stepBall(state.ball, step);
  if (ev === EVENT_GOAL) {
    onGoal(goalSide(state.ball));
    return;
  }
  if (ev === EVENT_BOUNCE) audio.bounce();
  else if (ev === EVENT_KICK) audio.kick();
  if (!state.ball.owner) {
    const trapper = tryTrap(state.ball, all);
    if (trapper) audio.pass();
  }
}

function frame(input, now) {
  state.mouse = input.mousePosition();
  if (input.consume(ACTION_PAUSE) && state.screen === SCREEN_PLAY) {
    state.screen = SCREEN_PAUSED;
    announce('Paused.');
  } else if (input.consume(ACTION_PAUSE) && state.screen === SCREEN_PAUSED) {
    state.screen = SCREEN_PLAY;
  }
  if (state.screen === SCREEN_TITLE && input.consume(ACTION_CONFIRM)) {
    audio.unlock(); audio.click(); startMatch();
  } else if (state.screen === SCREEN_FULLTIME && input.consume(ACTION_CONFIRM)) {
    audio.unlock(); audio.click(); startMatch();
  } else if (state.screen === SCREEN_PLAY) {
    audio.unlock();
  }
  input.endFrame();
  return now;
}

// ---- boot ----
const game = { state, resetPositions };
resetPositions('home');

if (scene) {
  const staged = stageScene(scene, game);
  if (staged) {
    let painted = 0;
    const t0 = performance.now();
    (function paint() {
      renderer.draw(state, staged.screen, (performance.now() - t0) / 1000);
      painted += 1;
      if (painted < 3) requestAnimationFrame(paint);
      else window.__shotReady = true;
    })();
  }
} else {
  const input = createInput(canvas);
  let last = performance.now();
  let accumulator = 0;
  let t = 0;
  function loop(now) {
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (state.screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        stepWorld(input, STEP);
        accumulator -= STEP;
        t += STEP;
      }
    }
    frame(input, now);
    renderer.draw(state, state.screen, t);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
