// Team AI: where every player who is not the human runs, and what they do with
// the ball. Teammates hold a formation that slides toward the ball; opponents
// press the carrier, mark the nearest threat, and shoot when the goal is open.
// The goalkeeper guards his line and rushes a ball that gets too close.

import { FORMATION, GOAL_HALF, PITCH_H, PITCH_W, PLAYER_RADIUS, TEAM_AWAY, TEAM_HOME, WALK_SPEED } from './config.js';
import { canTrap, passBall, shootBall } from './physics.js';

/** The team config (colours, direction) for a team id, 'home' or 'away'. */
function teamConfig(teamId) {
  return teamId === 'home' ? TEAM_HOME : TEAM_AWAY;
}

export function createPlayer(teamId, index, x, y) {
  const spot = FORMATION[index];
  return {
    team: teamId, index, role: spot.role,
    homeX: x, homeY: y,
    x, y, vx: 0, vy: 0,
    faceX: teamConfig(teamId).attacksRight ? 1 : -1, faceY: 0,
    stamina: 100,
    sprinting: false,
    isHuman: false,
  };
}

/** Build a 5-player team on its own half, facing the way it attacks. */
export function createTeam(teamId, mirror) {
  return FORMATION.map((spot, i) => {
    const fx = mirror ? 1 - spot.x : spot.x;
    return createPlayer(teamId, i, fx * PITCH_W, spot.y * PITCH_H);
  });
}

function moveToward(player, tx, ty, speed, step) {
  const dx = tx - player.x, dy = ty - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) { player.vx = 0; player.vy = 0; return; }
  const s = Math.min(speed, len / step);
  player.vx = (dx / len) * s;
  player.vy = (dy / len) * s;
  player.faceX = dx / len;
  player.faceY = dy / len;
}

function opponentGoalX(player) {
  return teamConfig(player.team).attacksRight ? PITCH_W : 0;
}

function opponentGoalY() { return PITCH_H / 2; }

/** One AI step for a single player. `ctx` carries the ball, both teams and time. */
export function stepAI(player, ctx, step) {
  const { ball, home, away, timeLeft } = ctx;
  const myTeam = player.team === 'home' ? home : away;
  const otherTeam = player.team === 'home' ? away : home;
  const hasBall = ball.owner === player;
  const myBall = ball.owner && ball.owner.team === player.team;

  // Goalkeeper: hold the line, shuffle with the ball, rush a close ball.
  if (player.role === 'GK') {
    const lineX = teamConfig(player.team).attacksRight ? 34 : PITCH_W - 34;
    const guardY = PITCH_H / 2 + (ball.y - PITCH_H / 2) * 0.28;
    const ballNear = Math.hypot(ball.x - lineX, ball.y - guardY) < 170;
    if (ball.owner && ball.owner.team !== player.team && ballNear && ball.z < 60) {
      moveToward(player, ball.x, ball.y, WALK_SPEED * 1.25, step);
    } else {
      moveToward(player, lineX, guardY, WALK_SPEED * 0.8, step);
    }
    if (hasBall) {
      // Keeper clears upfield to the midfielder.
      const mate = myTeam[3];
      passBall(ball, player, mate.x, mate.y);
      return 'kick';
    }
    return null;
  }

  if (hasBall) {
    // With the ball: dribble toward goal, pass when pressed, shoot when close.
    const gx = opponentGoalX(player);
    const distGoal = Math.hypot(gx - player.x, opponentGoalY() - player.y);
    const presser = otherTeam.reduce((near, opp) => {
      const d = Math.hypot(opp.x - player.x, opp.y - player.y);
      return d < near.d ? { opp, d } : near;
    }, { opp: null, d: Infinity });
    if (distGoal < 300 && Math.abs(player.y - PITCH_H / 2) < GOAL_HALF + 90) {
      shootBall(ball, player, gx, PITCH_H / 2 + (Math.random() - 0.5) * 90);
      return 'shoot';
    }
    if (presser.d < 55) {
      // Pass to the most open teammate upfield.
      let bestMate = null, bestScore = -Infinity;
      for (const mate of myTeam) {
        if (mate === player || mate.role === 'GK') continue;
        const upfield = teamConfig(player.team).attacksRight ? mate.x - player.x : player.x - mate.x;
        const nearestOpp = Math.min(...otherTeam.map((o) => Math.hypot(o.x - mate.x, o.y - mate.y)));
        const score = upfield * 0.6 + nearestOpp;
        if (score > bestScore) { bestScore = score; best = mate; }
      }
      if (bestMate) {
        passBall(ball, player, bestMate.x, bestMate.y);
        return 'pass';
      }
    }
    const dirX = teamConfig(player.team).attacksRight ? 1 : -1;
    const steerY = player.y < PITCH_H / 2 ? 0.35 : -0.35;
    moveToward(player, player.x + dirX * 60, player.y + steerY * 60, WALK_SPEED * 0.95, step);
    return null;
  }

  if (myBall) {
    // Teammate has it: spread out to a supporting spot upfield.
    const spot = FORMATION[player.index];
    const baseX = (teamConfig(player.team).attacksRight ? spot.x : 1 - spot.x) * PITCH_W;
    const shift = teamConfig(player.team).attacksRight ? ball.x * 0.22 : -(PITCH_W - ball.x) * 0.22;
    const tx = Math.max(60, Math.min(PITCH_W - 60, baseX + shift + (teamConfig(player.team).attacksRight ? 70 : -70)));
    const ty = spot.y * PITCH_H + (ball.y - PITCH_H / 2) * 0.15;
    moveToward(player, tx, ty, WALK_SPEED * 0.85, step);
    return null;
  }

  // Defending: the nearest outfield player presses the carrier, the rest mark.
  const carrier = ball.owner;
  const isClosest = otherTeam.every((mate) => {
    if (mate.role === 'GK') return true;
    const myD = carrier ? Math.hypot(carrier.x - player.x, carrier.y - player.y)
      : Math.hypot(ball.x - player.x, ball.y - player.y);
    const mateD = carrier ? Math.hypot(carrier.x - mate.x, carrier.y - mate.y)
      : Math.hypot(ball.x - mate.x, ball.y - mate.y);
    return myD <= mateD + 1;
  });
  if (isClosest && carrier) {
    moveToward(player, carrier.x, carrier.y, WALK_SPEED * 1.15, step);
  } else if (isClosest) {
    moveToward(player, ball.x, ball.y, WALK_SPEED * 1.1, step);
  } else {
    // Mark: sit between the ball and our goal, goal-side of the nearest threat.
    const spot = FORMATION[player.index];
    const baseX = (teamConfig(player.team).attacksRight ? spot.x : 1 - spot.x) * PITCH_W;
    const tx = baseX * 0.55 + ball.x * 0.45;
    const ty = spot.y * PITCH_H * 0.6 + ball.y * 0.4;
    moveToward(player, tx, ty, WALK_SPEED * 0.8, step);
  }
  return null;
}

/** Let a loose ball be trapped by the first player close enough to it. */
export function tryTrap(ball, players) {
  for (const p of players) {
    if (canTrap(ball, p)) {
      ball.owner = p;
      ball.lastTouch = p.team;
      return p;
    }
  }
  return null;
}

/** Keep players inside the pitch and apart from each other. */
export function separatePlayers(players, step) {
  for (const p of players) {
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.x = Math.max(PLAYER_RADIUS, Math.min(PITCH_W - PLAYER_RADIUS, p.x));
    p.y = Math.max(PLAYER_RADIUS, Math.min(PITCH_H - PLAYER_RADIUS, p.y));
  }
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}
