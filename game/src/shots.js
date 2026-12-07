// Screenshot staging: puts the game into a fixed, readable scene for a photo.
// The scenes are real states of the same game (kickoff, open play, a goal, full
// time) with a fixed seed, so a screenshot is a render of the game's own code.

import { GOAL_HALF, PITCH_H, PITCH_W } from './config.js';

export function stageScene(name, game) {
  const { state, resetPositions } = game;
  if (name === 'kickoff') {
    resetPositions('home');
    state.screen = 'title';
    state.phase = 'play';
    state.score = { home: 0, away: 0 };
    state.timeLeft = 180;
    state.bannerTeam = null;
    return { screen: 'title' };
  }
  if (name === 'play') {
    resetPositions('home');
    state.screen = 'play';
    state.phase = 'play';
    state.score = { home: 1, away: 1 };
    state.timeLeft = 112;
    state.bannerTeam = null;
    // The striker has the ball and is mid-charge on a shot — the power meter
    // above him shows the new hold-to-charge shooting.
    state.ball.x = PITCH_W * 0.58; state.ball.y = PITCH_H * 0.44;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.owner = state.home[4];
    state.charge = 0.65;
    state.home[4].x = PITCH_W * 0.52; state.home[4].y = PITCH_H * 0.4;
    state.away[3].x = PITCH_W * 0.63; state.away[3].y = PITCH_H * 0.5;
    return { screen: 'play' };
  }
  if (name === 'goal') {
    resetPositions('home');
    state.screen = 'play';
    state.phase = 'celebrate';
    state.score = { home: 2, away: 1 };
    state.timeLeft = 74;
    state.bannerTeam = 'home';
    state.ball.x = PITCH_W + 12; state.ball.y = PITCH_H / 2 + 10;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.owner = null;
    state.home[4].x = PITCH_W * 0.82; state.home[4].y = PITCH_H * 0.3;
    state.away[0].x = PITCH_W - 40; state.away[0].y = PITCH_H / 2;
    return { screen: 'play' };
  }
  if (name === 'fulltime') {
    resetPositions('home');
    state.screen = 'fulltime';
    state.phase = 'over';
    state.score = { home: 3, away: 2 };
    state.timeLeft = 0;
    state.bannerTeam = null;
    state.ball.x = PITCH_W / 2; state.ball.y = PITCH_H / 2;
    state.ball.owner = null;
    return { screen: 'fulltime' };
  }
  return null;
}
