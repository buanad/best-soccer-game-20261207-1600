// Every tuning number, colour and layout constant for Riverside Kickoff in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes of playing time; the clock only runs while the ball is live. */
export const MATCH_SECONDS = 120;

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 64, y: 76, width: 1152, height: 608 };
export const GOAL = { mouth: 160, depth: 26 };

export const PLAYER = {
  radius: 13,
  speed: 245,
  sprintMultiplier: 1.38,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 20,
  controlRadius: 26,
  dribbleGap: 17,
};

export const BALL = {
  radius: 8,
  friction: 1.55,
  wallBounce: 0.62,
  shotSpeed: 740,
  passSpeed: 540,
  dribbleMaxSpeed: 340,
  tackleSpeed: 380,
};

export const AI = {
  pressRadius: 420,
  shootRange: 260,
  shootChancePerSecond: 0.6,
  passChancePerSecond: 0.9,
  tackleCooldown: 1.0,
  keeperLine: 26,
};

export const TEAMS = {
  home: { name: 'Riverside Rovers', short: 'RIV', colour: '#2f6df6', trim: '#bcd4ff', keeper: '#f2c94c' },
  away: { name: 'Harbour Hornets', short: 'HAR', colour: '#f5a623', trim: '#3a2b00', keeper: '#37c978' },
};

export const PALETTE = {
  backdrop: '#0c2416',
  stand: '#12351f',
  standSeat: '#1d4a2c',
  pitchA: '#2fae5f',
  pitchB: '#2a9e55',
  line: '#f4f8f4',
  goalNet: '#dfe8df',
  ball: '#f8f8f2',
  panel: '#101c26',
  text: '#eef1f5',
  muted: '#9fb0a8',
  gold: '#f2c94c',
  banner: '#ffdf3d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
