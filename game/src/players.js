// The two teams: five players each, a goalkeeper, two defenders and two forwards, with
// formation anchors on the pitch. Home attacks right, away attacks left. Nothing here moves;
// ai.js decides where each player wants to go and world.js moves them.
import { PITCH, PLAYER, TEAMS } from './config.js';

export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;

const ROLES = ['GK', 'DF', 'DF', 'FW', 'FW'];

/** Formation anchors as fractions of the pitch, from the team's own goal outwards. */
const ANCHORS = [
  { x: 0.04, y: 0.5 },
  { x: 0.26, y: 0.24 },
  { x: 0.26, y: 0.76 },
  { x: 0.5, y: 0.32 },
  { x: 0.5, y: 0.68 },
];

export function createTeam(team, random) {
  const players = [];
  for (let index = 0; index < 5; index += 1) {
    const anchor = ANCHORS[index];
    players.push({
      team,
      role: ROLES[index],
      number: index + 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      faceX: team === TEAM_HOME ? 1 : -1,
      faceY: 0,
      stamina: PLAYER.staminaMax,
      sprinting: false,
      tackleCooldown: 0,
      shootCooldown: 0,
      trapCooldown: 0,
      // A little per-player wobble so the formation never looks stamped out.
      jitter: (random() - 0.5) * 26,
    });
  }
  return players;
}

/** Put a team on its formation anchors; `attackRight` is true for the team attacking right. */
export function placeTeam(players, attackRight) {
  for (let index = 0; index < players.length; index += 1) {
    const player = players[index];
    const anchor = ANCHORS[index];
    const fx = attackRight ? anchor.x : 1 - anchor.x;
    player.x = PITCH.x + fx * PITCH.width;
    player.y = PITCH.y + anchor.y * PITCH.height + player.jitter;
    // The anchor stays with the player: the AI holds its shape around this spot.
    player.anchorX = player.x;
    player.anchorY = PITCH.y + anchor.y * PITCH.height;
    player.vx = 0;
    player.vy = 0;
    player.faceX = attackRight ? 1 : -1;
    player.faceY = 0;
    player.stamina = PLAYER.staminaMax;
    player.tackleCooldown = 0;
    player.shootCooldown = 0;
    player.trapCooldown = 0;
  }
}

/** The goal this team attacks: its centre, for shooting and for runs. */
export function attackGoal(team) {
  const y = PITCH.y + PITCH.height / 2;
  return team === TEAM_HOME
    ? { x: PITCH.x + PITCH.width, y }
    : { x: PITCH.x, y };
}

/** The goal this team defends: its centre, for the keeper's line. */
export function defendGoal(team) {
  const y = PITCH.y + PITCH.height / 2;
  return team === TEAM_HOME
    ? { x: PITCH.x, y }
    : { x: PITCH.x + PITCH.width, y };
}

/** The nearest player of a team to a point, and how far away they are. */
export function nearestTo(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    const dist = Math.hypot(player.x - x, player.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return { player: best, dist: bestDist };
}

/** The shirt colour for a player: keepers wear their team's keeper colour. */
export function shirtColour(player) {
  const team = player.team === TEAM_HOME ? TEAMS.home : TEAMS.away;
  return player.role === 'GK' ? team.keeper : team.colour;
}
