// The brains for every player the human is not steering: pressing, marking, runs, keeper
// positioning, and the carrier's choice between dribbling, passing and shooting. The human's
// controlled player uses the same function in demo mode and in the screenshot scenes, so the
// staged frames are real play, not posed.
// A decision is a direction to run in, whether to sprint, and at most one one-shot intent.
import { AI, BALL, PITCH, PLAYER } from './config.js';
import { attackGoal, defendGoal, nearestTo, TEAM_AWAY, TEAM_HOME } from './players.js';

/** The goal mouth's far corner from the ball: shooters aim away from the keeper's side. */
export function shootTarget(ball, team, random) {
  const goal = attackGoal(team);
  const corner = ball.y < PITCH.y + PITCH.height / 2 ? goal.y + 52 : goal.y - 52;
  // Even a good striker misses sometimes: the corner is a band, not a point.
  const error = random ? (random() - 0.5) * 120 : 0;
  return { x: goal.x, y: corner + error };
}

/** The best team-mate to pass to: furthest upfield with the most space around them. */
export function passTarget(carrier, teammates, opponents) {
  const forward = carrier.team === TEAM_HOME ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier) continue;
    const progress = (mate.x - carrier.x) * forward;
    if (progress < -60) continue;
    const { dist } = nearestTo(opponents, mate.x, mate.y);
    const score = progress * 0.6 + Math.min(dist, 320);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function toward(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len };
}

function idle() {
  return { mx: 0, my: 0, sprint: false, shoot: false, pass: false };
}

/**
 * Decide one step for `player`. `ctx` carries the ball, both teams, who owns the ball, the
 * human's controlled player (never steered here) and the seeded random. `dt` is the step.
 */
export function decide(player, ctx) {
  const { ball, ballOwner, random, dt } = ctx;
  const mine = player.team === TEAM_HOME ? ctx.home : ctx.away;
  const theirs = player.team === TEAM_HOME ? ctx.away : ctx.home;
  const goal = attackGoal(player.team);
  const ownGoal = defendGoal(player.team);
  const distBall = Math.hypot(player.x - ball.x, player.y - ball.y);

  // The goalkeeper holds the line, tracks the ball's height, and rushes a loose ball that
  // drops close; a keeper who wins it clears it upfield to a team-mate.
  if (player.role === 'GK') {
    // A keeper who traps the ball clears it upfield to a team-mate at once.
    if (ballOwner === player) return { mx: 0, my: 0, sprint: false, shoot: false, pass: true };
    const lineX = ownGoal.x + (player.team === TEAM_HOME ? AI.keeperLine : -AI.keeperLine);
    // Rush a loose ball that is flying at the goal: the keeper sprints to cut it off.
    const headingAtGoal =
      ballOwner === null &&
      (player.team === TEAM_HOME ? ball.vx < -100 : ball.vx > 100) &&
      Math.abs(ball.x - ownGoal.x) < 300;
    // Challenge a carrier who dribbles into the box: come off the line and close them down.
    const carrierInBox =
      ballOwner !== null && ballOwner.team !== player.team && distBall < 170;
    if (headingAtGoal || carrierInBox || (ballOwner === null && distBall < 130 && Math.abs(ball.x - ownGoal.x) < 260)) {
      const move = toward(player.x, player.y, ball.x, ball.y);
      return { ...move, sprint: headingAtGoal || carrierInBox, shoot: false, pass: false };
    }
    const holdY = Math.max(ownGoal.y - 78, Math.min(ownGoal.y + 78, ball.y));
    const dx = lineX - player.x;
    const dy = holdY - player.y;
    if (Math.hypot(dx, dy) < 6) return idle();
    const len = Math.hypot(dx, dy);
    return { mx: dx / len, my: dy / len, sprint: false, shoot: false, pass: false };
  }

  // The carrier shapes the move: dribble at the goal, shoot in range, pass when pressed.
  if (ballOwner === player) {
    const goalDist = Math.hypot(goal.x - ball.x, goal.y - ball.y);
    const { dist: nearestFoe } = nearestTo(theirs, ball.x, ball.y);
    player.shootCooldown = Math.max(0, player.shootCooldown - dt);
    if (goalDist < AI.shootRange && player.shootCooldown <= 0 && random() < AI.shootChancePerSecond * dt) {
      player.shootCooldown = 1.1;
      return { mx: 0, my: 0, sprint: false, shoot: true, pass: false };
    }
    if (nearestFoe < 46 && random() < AI.passChancePerSecond * dt) {
      return { mx: 0, my: 0, sprint: false, shoot: false, pass: true };
    }
    const move = toward(player.x, player.y, goal.x, goal.y);
    // Dribble at pace while there is stamina to spend: beating a man is what the sprint is for.
    return { ...move, sprint: player.stamina > 20, shoot: false, pass: false };
  }

  // The nearest outfield team-mate presses the ball; the rest hold a shape around their
  // anchor that shifts a little with the ball, so the team never collapses onto it.
  const { player: presser } = nearestTo(mine.filter((p) => p.role !== 'GK'), ball.x, ball.y);
  if (presser === player && distBall < AI.pressRadius) {
    const move = toward(player.x, player.y, ball.x, ball.y);
    return { ...move, sprint: distBall > 120, shoot: false, pass: false };
  }
  const shift = 0.18;
  const targetX = player.anchorX + (ball.x - player.anchorX) * shift;
  const targetY = player.anchorY + (ball.y - player.anchorY) * shift;
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  if (Math.hypot(dx, dy) < 10) return idle();
  const len = Math.hypot(dx, dy);
  return { mx: dx / len, my: dy / len, sprint: false, shoot: false, pass: false };
}

/** How far the ball is from the goal this team attacks, in pixels. */
export function distanceToGoal(ball, team) {
  const goal = attackGoal(team);
  return Math.hypot(goal.x - ball.x, goal.y - ball.y);
}

export { BALL, PLAYER };
