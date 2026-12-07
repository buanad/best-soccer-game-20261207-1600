// The match: two teams, the ball, the clock, goals and the final whistle. No drawing and no
// browser in it: step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound. The controlled player is
// the home player nearest the ball; the rest of both teams are steered by ai.js.
import { AI, BALL, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { ballSpeed, createBall, GOAL_AWAY, GOAL_HOME, inMouth, kick, stepBall } from './ball.js';
import { decide, passTarget, shootTarget } from './ai.js';
import { attackGoal, createTeam, nearestTo, placeTeam, TEAM_AWAY, TEAM_HOME } from './players.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICKOFF = 4;

const KICKOFF_SECONDS = 1.2;
const CELEBRATION_SECONDS = 2.8;
const SWITCH_EVERY = 0.25;
const SWITCH_MARGIN = 50;

function clampToPitch(player) {
  const r = PLAYER.radius;
  player.x = Math.max(PITCH.x + r, Math.min(PITCH.x + PITCH.width - r, player.x));
  player.y = Math.max(PITCH.y + r, Math.min(PITCH.y + PITCH.height - r, player.y));
}

export function createWorld(random) {
  const home = createTeam(TEAM_HOME, random);
  const away = createTeam(TEAM_AWAY, random);
  const ball = createBall();
  const confetti = [];
  const state = {
    home,
    away,
    ball,
    confetti,
    scoreHome: 0,
    scoreAway: 0,
    elapsed: 0,
    phase: 'kickoff',
    phaseTimer: KICKOFF_SECONDS,
    ballOwner: null,
    controlled: null,
    goals: [],
    lastGoalTeam: null,
    crowd: 0,
    switchTimer: 0,
  };

  function reset() {
    placeTeam(home, true);
    placeTeam(away, false);
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.trail.length = 0;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.elapsed = 0;
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_SECONDS;
    state.ballOwner = null;
    state.controlled = null;
    state.goals = [];
    state.lastGoalTeam = null;
    state.crowd = 0;
    state.switchTimer = 0;
    confetti.length = 0;
    pickControlled();
  }

  function pickControlled() {
    const { player } = nearestTo(home.filter((p) => p.role !== 'GK'), ball.x, ball.y);
    state.controlled = player;
  }

  function maybeSwitchControlled(dt) {
    state.switchTimer -= dt;
    if (state.switchTimer > 0) return;
    state.switchTimer = SWITCH_EVERY;
    const current = state.controlled;
    const { player, dist } = nearestTo(home.filter((p) => p.role !== 'GK'), ball.x, ball.y);
    if (!current) {
      state.controlled = player;
      return;
    }
    const currentDist = Math.hypot(current.x - ball.x, current.y - ball.y);
    if (player !== current && dist + SWITCH_MARGIN < currentDist) state.controlled = player;
  }

  function movePlayer(player, mx, my, sprint, dt) {
    const wantSprint = sprint && player.stamina > 1;
    const speed = PLAYER.speed * (wantSprint ? PLAYER.sprintMultiplier : 1);
    player.sprinting = wantSprint && (mx !== 0 || my !== 0);
    player.stamina = Math.max(
      0,
      Math.min(
        PLAYER.staminaMax,
        player.stamina + (player.sprinting ? -PLAYER.staminaDrain : PLAYER.staminaRegen) * dt,
      ),
    );
    player.vx = mx * speed;
    player.vy = my * speed;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      player.faceX = mx / len;
      player.faceY = my / len;
    }
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    player.trapCooldown = Math.max(0, player.trapCooldown - dt);
    clampToPitch(player);
  }

  /** A kick from `player` toward a point: shoot hard at the goal, pass softer to a mate. */
  function kickFrom(player, target, speed) {
    kick(ball, target.x - ball.x, target.y - ball.y, speed);
    state.ballOwner = null;
  }

  function actOnIntent(player, intent, aim) {
    if (state.ballOwner !== player) return;
    const mine = player.team === TEAM_HOME ? home : away;
    const theirs = player.team === TEAM_HOME ? away : home;
    if (intent.shoot) {
      const target = aim && aim.seen
        ? { x: aim.x, y: aim.y }
        : shootTarget(ball, player.team, random);
      kickFrom(player, target, BALL.shotSpeed);
    } else if (intent.pass) {
      const mate = passTarget(player, mine, theirs);
      if (mate) kickFrom(player, { x: mate.x, y: mate.y }, BALL.passSpeed);
      else kickFrom(player, attackGoal(player.team), BALL.passSpeed * 0.8);
    }
  }

  function updateOwner() {
    if (state.ballOwner) {
      const owner = state.ballOwner;
      const dist = Math.hypot(owner.x - ball.x, owner.y - ball.y);
      if (dist > PLAYER.controlRadius + 14) state.ballOwner = null;
    }
    if (!state.ballOwner && ballSpeed(ball) < BALL.dribbleMaxSpeed) {
      const all = [...home, ...away];
      const { player, dist } = nearestTo(
        all.filter((p) => p.trapCooldown <= 0),
        ball.x,
        ball.y,
      );
      if (player && dist < PLAYER.controlRadius) state.ballOwner = player;
    }
    if (state.ballOwner) {
      const owner = state.ballOwner;
      ball.x = owner.x + owner.faceX * PLAYER.dribbleGap;
      ball.y = owner.y + owner.faceY * PLAYER.dribbleGap;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
    }
  }

  function separatePlayers() {
    const all = [...home, ...away];
    const min = PLAYER.radius * 2;
    for (let a = 0; a < all.length; a += 1) {
      for (let b = a + 1; b < all.length; b += 1) {
        const pa = all[a];
        const pb = all[b];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= min || dist === 0) continue;
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        pa.x -= nx * push;
        pa.y -= ny * push;
        pb.x += nx * push;
        pb.y += ny * push;
        clampToPitch(pa);
        clampToPitch(pb);
      }
    }
  }

  function tackleChecks() {
    const owner = state.ballOwner;
    if (!owner) return;
    const foes = owner.team === TEAM_HOME ? away : home;
    for (const foe of foes) {
      if (foe.tackleCooldown > 0) continue;
      if (Math.hypot(foe.x - ball.x, foe.y - ball.y) > 30) continue;
      foe.tackleCooldown = AI.tackleCooldown;
      owner.trapCooldown = 0.35;
      const dx = ball.x - foe.x;
      const dy = ball.y - foe.y;
      const len = Math.hypot(dx, dy) || 1;
      kick(ball, dx / len + (random() - 0.5) * 0.7, dy / len + (random() - 0.5) * 0.7, BALL.tackleSpeed);
      state.ballOwner = null;
      return;
    }
  }

  function looseBallTouches() {
    for (const player of [...home, ...away]) {
      const dx = ball.x - player.x;
      const dy = ball.y - player.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius + BALL.radius;
      if (dist >= min || dist === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = player.x + nx * min;
      ball.y = player.y + ny * min;
      ball.vx += player.vx * 0.9 + nx * 70;
      ball.vy += player.vy * 0.9 + ny * 70;
    }
  }

  function spawnConfetti(x, y, colour) {
    for (let index = 0; index < 90; index += 1) {
      confetti.push({
        x,
        y,
        vx: (random() - 0.5) * 520,
        vy: -random() * 420 - 60,
        life: 1.4 + random() * 0.8,
        colour: random() < 0.5 ? colour : '#ffffff',
        size: 4 + random() * 5,
      });
    }
  }

  function updateConfetti(dt) {
    for (let index = confetti.length - 1; index >= 0; index -= 1) {
      const piece = confetti[index];
      piece.vy += 900 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.life -= dt;
      if (piece.life <= 0 || piece.y > PITCH.y + PITCH.height + 40) confetti.splice(index, 1);
    }
    state.crowd = Math.max(0, state.crowd - dt * 0.25);
  }

  function onGoal(team) {
    if (team === TEAM_HOME) state.scoreHome += 1;
    else state.scoreAway += 1;
    state.lastGoalTeam = team;
    const minute = Math.max(1, Math.ceil(state.elapsed / 60));
    state.goals.push({ team, minute });
    state.phase = 'goal';
    state.phaseTimer = CELEBRATION_SECONDS;
    state.ballOwner = null;
    state.crowd = 1;
    const goal = attackGoal(team);
    const teamColour = team === TEAM_HOME ? TEAMS.home.colour : TEAMS.away.colour;
    spawnConfetti(goal.x, goal.y, teamColour);
    return EVENT_GOAL;
  }

  function kickoff() {
    placeTeam(home, true);
    placeTeam(away, false);
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.trail.length = 0;
    state.ballOwner = null;
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_SECONDS;
    pickControlled();
  }

  /**
   * One fixed step. `human` is the human's steering and intents for the controlled player, or
   * null when the autopilot steers them (demo mode, screenshot scenes). `aim` is the pointer's
   * logical position, used when the human shoots. Returns EVENT_* bit flags.
   */
  function step(dt, human, aim) {
    updateConfetti(dt);
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        return EVENT_KICKOFF;
      }
      return 0;
    }
    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) kickoff();
      return 0;
    }
    if (state.phase === 'over') return 0;

    state.elapsed += dt;
    if (state.elapsed >= MATCH_SECONDS) {
      state.elapsed = MATCH_SECONDS;
      state.phase = 'over';
      state.ballOwner = null;
      return EVENT_FULLTIME;
    }

    maybeSwitchControlled(dt);
    const ctx = { ball, ballOwner: state.ballOwner, home, away, random, dt };

    for (const player of away) {
      const decision = decide(player, ctx);
      movePlayer(player, decision.mx, decision.my, decision.sprint, dt);
      if (state.ballOwner === player) actOnIntent(player, decision, null);
    }
    for (const player of home) {
      if (player === state.controlled) continue;
      const decision = decide(player, ctx);
      movePlayer(player, decision.mx, decision.my, decision.sprint, dt);
      if (state.ballOwner === player) actOnIntent(player, decision, null);
    }
    const controlled = state.controlled;
    if (controlled) {
      if (human) {
        movePlayer(controlled, human.mx, human.my, human.sprint, dt);
        if (state.ballOwner === controlled) {
          if (human.shoot) actOnIntent(controlled, { shoot: true, pass: false }, aim);
          else if (human.pass) actOnIntent(controlled, { shoot: false, pass: true }, aim);
        }
      } else {
        const decision = decide(controlled, ctx);
        movePlayer(controlled, decision.mx, decision.my, decision.sprint, dt);
        if (state.ballOwner === controlled) actOnIntent(controlled, decision, null);
      }
    }

    tackleChecks();
    separatePlayers();
    updateOwner();
    // A dribbled ball counts the moment it crosses the line inside the mouth: a carrier
    // who walks it in has scored, the same as a shot.
    if (state.ballOwner) {
      if (ball.x <= PITCH.x && inMouth(ball.y)) return onGoal(TEAM_AWAY);
      if (ball.x >= PITCH.x + PITCH.width && inMouth(ball.y)) return onGoal(TEAM_HOME);
    }
    if (!state.ballOwner) {
      looseBallTouches();
      const result = stepBall(ball, dt);
      if (result === GOAL_HOME) return onGoal(TEAM_HOME);
      if (result === GOAL_AWAY) return onGoal(TEAM_AWAY);
    }
    return 0;
  }

  /** "01:23" of playing time left, for the scoreboard. */
  function clockText() {
    const left = Math.max(0, MATCH_SECONDS - state.elapsed);
    const minutes = Math.floor(left / 60);
    const seconds = Math.floor(left % 60);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  reset();
  return { state, reset, step, clockText, kickoff };
}

export { STEP };
