// The ball: a free physics body with friction, wall bounces and goal detection. It knows
// nothing about players; world.js decides when a player traps it or kicks it.
import { BALL, GOAL, PITCH } from './config.js';

export const GOAL_NONE = 0;
export const GOAL_HOME = 1;
export const GOAL_AWAY = 2;

/** Where the ball sits at kickoff: the centre spot, still. */
export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    spin: 0,
    trail: [],
  };
}

function goalMouthTop() {
  return PITCH.y + (PITCH.height - GOAL.mouth) / 2;
}

function goalMouthBottom() {
  return goalMouthTop() + GOAL.mouth;
}

/** True when the ball is inside a goal mouth's vertical span. */
export function inMouth(y) {
  return y >= goalMouthTop() && y <= goalMouthBottom();
}

/** Give the ball a kick in direction (dx, dy) at `speed`; the trail restarts so it reads. */
export function kick(ball, dx, dy, speed) {
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.trail.length = 0;
}

/**
 * One fixed step of ball physics. Returns GOAL_HOME when the ball crosses the away goal line
 * (home scores, attacking right) and GOAL_AWAY for the home goal line; otherwise GOAL_NONE.
 * The top and bottom touchlines bounce; the goal lines bounce outside the mouths.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();

  const r = BALL.radius;
  const top = PITCH.y + r;
  const bottom = PITCH.y + PITCH.height - r;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
  }

  const left = PITCH.x + r;
  const right = PITCH.x + PITCH.width - r;
  if (ball.x < left) {
    if (inMouth(ball.y)) return GOAL_AWAY;
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  } else if (ball.x > right) {
    if (inMouth(ball.y)) return GOAL_HOME;
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }
  return GOAL_NONE;
}

/** Speed in pixels per second, for the renderer (trail, squash) and the AI (shot choices). */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
