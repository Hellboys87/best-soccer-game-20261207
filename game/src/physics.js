// Ball physics and the rules that touch it: rolling, bouncing, rising shots,
// goal-line crossings, kick-offs, and who owns the ball. Players move in ai.js
// and main.js; this file only moves the ball and decides what it did.

import {
  BALL_AIR_DRAG, BALL_FRICTION, BALL_RADIUS, GOAL_DEPTH, GOAL_HALF,
  GRAVITY, KICKOFF_SPOT, PASS_SPEED, PITCH_H, PITCH_W, SHOT_MAX_SPEED, SHOT_MIN_SPEED,
  SHOT_RISE, SHOT_SPEED,
} from './config.js';

export const EVENT_GOAL = 'goal';
export const EVENT_KICK = 'kick';
export const EVENT_BOUNCE = 'bounce';

export function createBall() {
  return {
    x: KICKOFF_SPOT.x, y: KICKOFF_SPOT.y,
    vx: 0, vy: 0,
    z: 0, vz: 0,           // height above the pitch and its vertical speed
    owner: null,           // the player dribbling it, or null while it travels
    lastTouch: null,       // team that last touched it (for the crowd)
  };
}

/** Advance the ball one fixed step. Returns an event name, or null. */
export function stepBall(ball, step) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner, on the ground.
    const o = ball.owner;
    ball.x = o.x + o.faceX * 20;
    ball.y = o.y + o.faceY * 20;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    return null;
  }
  ball.x += ball.vx * step;
  ball.y += ball.vy * step;
  ball.z += ball.vz * step;
  ball.vz -= GRAVITY * step;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -180) {
      ball.vz = -ball.vz * 0.45;   // a lively bounce off the turf
      return EVENT_BOUNCE;
    }
    ball.vz = 0;
  }
  const drag = ball.z > 0 ? BALL_AIR_DRAG : BALL_FRICTION;
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 8) { ball.vx = 0; ball.vy = 0; }

  // Goal mouths: the ball crosses the line inside the posts and it is a goal.
  // Anywhere else it rebounds off the boards, keeping play flowing.
  if (ball.x < BALL_RADIUS) {
    if (Math.abs(ball.y - PITCH_H / 2) < GOAL_HALF && ball.z < 90) return EVENT_GOAL;
    ball.x = BALL_RADIUS; ball.vx = Math.abs(ball.vx) * 0.8;
  } else if (ball.x > PITCH_W - BALL_RADIUS) {
    if (Math.abs(ball.y - PITCH_H / 2) < GOAL_HALF && ball.z < 90) return EVENT_GOAL;
    ball.x = PITCH_W - BALL_RADIUS; ball.vx = -Math.abs(ball.vx) * 0.8;
  }
  if (ball.y < BALL_RADIUS) { ball.y = BALL_RADIUS; ball.vy = Math.abs(ball.vy) * 0.8; }
  if (ball.y > PITCH_H - BALL_RADIUS) { ball.y = PITCH_H - BALL_RADIUS; ball.vy = -Math.abs(ball.vy) * 0.8; }
  return null;
}

/** Which side a goal belongs to: the ball crossing the left line went into the
 *  home goal, so the away team scores, and vice versa. */
export function goalSide(ball) {
  return ball.x < PITCH_W / 2 ? 'away' : 'home';
}

/** Put the ball back on the centre spot for a kick-off after a goal. */
export function resetForKickoff(ball, concedingTeam) {
  ball.x = KICKOFF_SPOT.x; ball.y = KICKOFF_SPOT.y;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = concedingTeam;
}

/** A player strikes the ball toward (tx, ty). `rise` lifts it off the turf. */
export function strikeBall(ball, from, tx, ty, speed, rise) {
  const dx = tx - from.x, dy = ty - from.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = rise;
  ball.lastTouch = from.team;
  return EVENT_KICK;
}

/** Pass toward a point: firm, flat, and meant to arrive at a teammate. */
export function passBall(ball, from, tx, ty) {
  return strikeBall(ball, from, tx, ty, PASS_SPEED, 0);
}

/** Shoot at the opponent's goal: hard, and rising over the keeper. */
export function shootBall(ball, from, goalX, goalY) {
  return strikeBall(ball, from, goalX, goalY, SHOT_SPEED, SHOT_RISE);
}

/** A charged shot: `power` 0..1 scales the strike from a soft tap to a rocket.
 *  Full power is faster, climbs higher, and flies truer toward the goal. */
export function shootBallCharged(ball, from, goalX, goalY, power) {
  const p = Math.max(0, Math.min(1, power));
  const speed = SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * p;
  const rise = SHOT_RISE * (0.4 + 0.8 * p);
  return strikeBall(ball, from, goalX, goalY, speed, rise);
}

/** True when a loose ball is close enough and low enough for a player to take it. */
export function canTrap(ball, player) {
  if (ball.owner) return false;
  if (ball.z > 60) return false;
  return Math.hypot(ball.x - player.x, ball.y - player.y) < 26;
}

/** True when the ball is inside a goal's net, for the celebration camera. */
export function ballInNet(ball) {
  const inMouth = Math.abs(ball.y - PITCH_H / 2) < GOAL_HALF;
  return inMouth && (ball.x < -GOAL_DEPTH / 2 || ball.x > PITCH_W + GOAL_DEPTH / 2);
}
