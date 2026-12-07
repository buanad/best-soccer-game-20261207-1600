// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
// ?demo=1 lets the autopilot steer the home team, for watching a match play itself.
// ?timescale=N runs the loop N times faster (a playtest aid; the shipped game runs at 1).
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICKOFF } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playCheer, playKick, playWhistle } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const demo = params.get('demo') === '1';
const timescaleParam = Number.parseFloat(params.get('timescale') ?? '1');
const timescale = Number.isFinite(timescaleParam) && timescaleParam > 0 && timescaleParam <= 16 ? timescaleParam : 1;
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // The world and screen are visible to the playtest driver (and to anyone curious in the
  // console); the game never reads them back, they only report.
  window.__match = {
    world,
    get screen() {
      return screen;
    },
    get state() {
      return world.state;
    },
  };

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    playWhistle(false);
    announce('Kick off. Riverside Rovers against Harbour Hornets, two minutes on the clock.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    playWhistle(true);
    const s = world.state;
    announce(
      s.scoreHome === s.scoreAway
        ? `Full time. A draw, ${s.scoreHome} all.`
        : `Full time. Riverside ${s.scoreHome}, Harbour ${s.scoreAway}.`,
    );
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    if (screen !== SCREEN_PLAY) return;
    const steering = input.steering();
    const human = demo
      ? null
      : {
          mx: steering.mx,
          my: steering.my,
          sprint: input.sprinting(),
          shoot: (actions & ACTION_SHOOT) !== 0,
          pass: (actions & ACTION_PASS) !== 0,
        };
    const events = world.step(STEP, human, input.aim());
    if (events & EVENT_GOAL) {
      const s = world.state;
      playCheer();
      announce(`Goal! ${s.scoreHome} — ${s.scoreAway}.`);
    } else if (events & EVENT_KICKOFF) {
      playKick();
    }
    if (events & EVENT_FULLTIME) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME) * timescale;
    last = now;
    // One-shot presses are taken once per frame and shared: handleActions spends the
    // confirm/pause flags, step spends the shoot/pass flags.
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step(actions);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, now);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Riverside Kickoff. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
