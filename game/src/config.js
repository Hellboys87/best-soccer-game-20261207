// Harbor League tuning: pitch size, match length, team colours, physics constants.
// One file holds every number a designer would tweak, so the rest of the game reads
// behaviour, not magic numbers.

export const PITCH_W = 1120;
export const PITCH_H = 640;
export const GOAL_HALF = 78;          // half-width of the goal mouth
export const GOAL_DEPTH = 26;
export const MATCH_SECONDS = 180;      // 3-minute match, first to 3 also ends it early
export const WIN_GOALS = 3;
export const STEP = 1 / 60;

export const TEAM_HOME = {
  name: 'Ember Rovers',
  short: 'EMB',
  shirt: '#e8491d',
  trim: '#ffd23f',
  shorts: '#7a1f0a',
  attacksRight: true,
};
export const TEAM_AWAY = {
  name: 'Azure Tide',
  short: 'AZU',
  shirt: '#1d7fe8',
  trim: '#bfe8ff',
  shorts: '#0a2f5e',
  attacksRight: false,
};

// Formation spots, in pitch fractions from a team's own goal (x) and width (y).
// [goalkeeper, left back, right back, midfielder, striker]
export const FORMATION = [
  { x: 0.06, y: 0.50, role: 'GK' },
  { x: 0.26, y: 0.22, role: 'DF' },
  { x: 0.26, y: 0.78, role: 'DF' },
  { x: 0.48, y: 0.50, role: 'MF' },
  { x: 0.66, y: 0.50, role: 'FW' },
];

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;
export const WALK_SPEED = 235;
export const SPRINT_SPEED = 330;
export const SPRINT_DRAIN = 34;       // stamina per second while sprinting
export const STAMINA_REGEN = 16;      // stamina per second otherwise
export const STAMINA_MIN_SPRINT = 12; // need this much to start a sprint
export const BALL_FRICTION = 0.985;   // per step, on the ground
export const BALL_AIR_DRAG = 0.995;
export const GRAVITY = 1500;          // px/s^2 pulling the ball back down
export const PASS_SPEED = 520;
export const SHOT_SPEED = 780;
export const SHOT_RISE = 420;         // upward velocity that makes a shot climb
export const SHOT_MIN_SPEED = 460;     // a tapped shot: soft, easy for the keeper
export const SHOT_MAX_SPEED = 1020;    // a fully charged shot: fast, rising, hard to stop
export const CHARGE_SECONDS = 0.9;     // hold-to-charge time from min to max power
export const KICKOFF_SPOT = { x: PITCH_W / 2, y: PITCH_H / 2 };
export const BEST_KEY = 'harbor-league-best';
