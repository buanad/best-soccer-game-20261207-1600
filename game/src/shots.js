// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by the same autopilot that drives
// the human team in demo mode, so the frame is what a real match looks like and the same
// seed always gives the same frame. The goal scene keeps playing until a goal really goes
// in; only if the defence holds for two minutes does it place the ball in front of the goal
// and let the real physics finish the job.
import { PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 0.6;
const PLAY_SECONDS = 38;
const GOAL_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 200;

/** Step the world with the autopilot steering the human team until `until` says stop. */
function simulate(world, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, null, null);
    if (until && until(events)) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Open play, not a celebration: keep going until the clock is past PLAY_SECONDS and
    // the ball is live again (a goal in the meantime plays out and kicks off again).
    simulate(world, 90, () => world.state.elapsed >= PLAY_SECONDS && world.state.phase === 'play');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    let events = simulate(world, GOAL_LIMIT_SECONDS, (flags) => (flags & EVENT_GOAL) !== 0);
    if ((events & EVENT_GOAL) === 0) {
      // The defence held: put the ball twelve metres out and let it fly in for real.
      for (let attempt = 0; attempt < 3 && (events & EVENT_GOAL) === 0; attempt += 1) {
        const ball = world.state.ball;
        world.state.ballOwner = null;
        ball.x = PITCH.x + PITCH.width - 130 - attempt * 40;
        ball.y = PITCH.y + PITCH.height / 2 + 24;
        ball.vx = 760;
        ball.vy = -30;
        events = simulate(world, 3, (flags) => (flags & EVENT_GOAL) !== 0);
      }
    }
    // Step a second into the celebration so the GOAL banner is up and the crowd is jumping.
    simulate(world, 1.0, null);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT_SECONDS, (events) => (events & EVENT_FULLTIME) !== 0);
    return { screen: SCREEN_OVER };
  }
  simulate(world, START_SECONDS, null);
  return { screen: SCREEN_TITLE };
}
