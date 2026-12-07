// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 logical
// field is scaled to fit the window and centred, the margin filled with the backdrop colour.
// The pitch is striped and marked, the stands hold a crowd that bounces when a goal goes in,
// and the scoreboard bar, banners and panels are drawn in the same logical space.
import { BALL, FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';
import { shirtColour } from './players.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD = { height: 60 };
const PANEL = { width: 640, top: 150, line: 32, bottom: 64 };

/** Crowd dots are fixed at creation so the stands never shimmer between frames. */
function crowdDots(seed) {
  const dots = [];
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const colours = ['#e8b98a', '#8a5a3b', '#f2d5a0', '#d96a4a', '#4a7dd9', '#e8e8e8', '#c94a6a', '#5ab87a'];
  for (let index = 0; index < 520; index += 1) {
    const edge = next();
    let x;
    let y;
    if (edge < 0.42) {
      x = 8 + next() * (FIELD.width - 16);
      y = PITCH.y + PITCH.height + 8 + next() * (FIELD.height - PITCH.y - PITCH.height - 16);
    } else if (edge < 0.62) {
      x = 8 + next() * (PITCH.x - 16);
      y = PITCH.y + 8 + next() * (PITCH.height - 16);
    } else if (edge < 0.82) {
      x = PITCH.x + PITCH.width + 8 + next() * (FIELD.width - PITCH.x - PITCH.width - 16);
      y = PITCH.y + 8 + next() * (PITCH.height - 16);
    } else {
      x = 8 + next() * (FIELD.width - 16);
      y = 4 + next() * 10;
    }
    dots.push({ x, y, colour: colours[Math.floor(next() * colours.length)], phase: next() * Math.PI * 2 });
  }
  return dots;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dots = crowdDots(20261208);
  const fonts = new Map();
  let time = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || 400}-${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 400} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** Convert a pointer position on the canvas to logical field coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX * scaleX - view.x) / view.scale,
      y: (clientY * scaleY - view.y) / view.scale,
    };
  }

  function drawCrowd(state) {
    const excitement = state.crowd;
    for (const dot of dots) {
      const bounce = excitement > 0.05 ? Math.abs(Math.sin(time * 9 + dot.phase)) * 7 * excitement : 0;
      context.fillStyle = dot.colour;
      context.fillRect(dot.x - 2, dot.y - 2 - bounce, 4, 4);
    }
  }

  function drawPitch() {
    const stripes = 12;
    for (let index = 0; index < stripes; index += 1) {
      context.fillStyle = index % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      context.fillRect(PITCH.x + (index * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line, centre circle and spot.
    context.beginPath();
    context.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    context.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, goal areas and spots, both ends.
    for (const side of [0, 1]) {
      const boxW = 150;
      const boxH = 300;
      const areaW = 62;
      const areaH = 180;
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width - boxW;
      const y0 = PITCH.y + (PITCH.height - boxH) / 2;
      context.strokeRect(x0, y0, boxW, boxH);
      const ax0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width - areaW;
      context.strokeRect(ax0, PITCH.y + (PITCH.height - areaH) / 2, areaW, areaH);
      const spotX = side === 0 ? PITCH.x + 104 : PITCH.x + PITCH.width - 104;
      context.beginPath();
      context.arc(spotX, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      context.fill();
    }
    // Corner arcs.
    for (const [cx, cy, start] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5],
    ]) {
      context.beginPath();
      context.arc(cx, cy, 18, start, start + Math.PI / 2);
      context.stroke();
    }
  }

  function drawGoals() {
    const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      context.fillStyle = 'rgba(223,232,223,0.16)';
      context.fillRect(x0, mouthTop, GOAL.depth, GOAL.mouth);
      context.strokeStyle = PALETTE.goalNet;
      context.lineWidth = 1;
      for (let gx = 0; gx <= GOAL.depth; gx += 8) {
        context.beginPath();
        context.moveTo(x0 + gx, mouthTop);
        context.lineTo(x0 + gx, mouthTop + GOAL.mouth);
        context.stroke();
      }
      for (let gy = 0; gy <= GOAL.mouth; gy += 10) {
        context.beginPath();
        context.moveTo(x0, mouthTop + gy);
        context.lineTo(x0 + GOAL.depth, mouthTop + gy);
        context.stroke();
      }
      context.strokeStyle = '#ffffff';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(side === 0 ? PITCH.x : PITCH.x + PITCH.width, mouthTop);
      context.lineTo(side === 0 ? PITCH.x : PITCH.x + PITCH.width, mouthTop + GOAL.mouth);
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, mouthTop, 5, 0, Math.PI * 2);
      context.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, mouthTop + GOAL.mouth, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPlayers(state, screen) {
    const all = [...state.home, ...state.away];
    for (const player of all) {
      context.fillStyle = 'rgba(0,0,0,0.28)';
      context.beginPath();
      context.ellipse(player.x, player.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
      context.fill();
      if (screen === SCREEN_PLAY && player === state.controlled) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = 3;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = '#ffffff';
        context.beginPath();
        context.moveTo(player.x, player.y - PLAYER.radius - 16);
        context.lineTo(player.x - 7, player.y - PLAYER.radius - 26);
        context.lineTo(player.x + 7, player.y - PLAYER.radius - 26);
        context.closePath();
        context.fill();
      }
      context.fillStyle = shirtColour(player);
      context.beginPath();
      context.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.35)';
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(player.x + player.faceX * 5, player.y + player.faceY * 5, 4, 0, Math.PI * 2);
      context.fill();
      text(String(player.number), player.x, player.y + 5, 13, '#ffffff', 'center', 700);
      if (screen === SCREEN_PLAY && player === state.controlled) {
        const w = 44;
        const x0 = player.x - w / 2;
        const y0 = player.y + PLAYER.radius + 8;
        context.fillStyle = 'rgba(0,0,0,0.45)';
        context.fillRect(x0, y0, w, 5);
        context.fillStyle = player.stamina > 30 ? '#7be495' : '#f2c94c';
        context.fillRect(x0, y0, (w * player.stamina) / 100, 5);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    for (let index = 0; index < ball.trail.length; index += 1) {
      const point = ball.trail[index];
      const alpha = (index / ball.trail.length) * 0.25;
      context.fillStyle = `rgba(248,248,242,${alpha})`;
      context.beginPath();
      context.arc(point.x, point.y, BALL.radius * (0.5 + (index / ball.trail.length) * 0.5), 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + BALL.radius + 2, BALL.radius, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#222';
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = '#222';
    const spin = ball.spin;
    for (let index = 0; index < 3; index += 1) {
      const angle = spin + (index * Math.PI * 2) / 3;
      context.beginPath();
      context.arc(ball.x + Math.cos(angle) * 4, ball.y + Math.sin(angle) * 4, 1.8, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawConfetti(state) {
    for (const piece of state.confetti) {
      context.fillStyle = piece.colour;
      context.fillRect(piece.x - piece.size / 2, piece.y - piece.size / 2, piece.size, piece.size);
    }
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(10,18,14,0.92)';
    context.fillRect(0, 0, FIELD.width, HUD.height);
    context.textBaseline = 'alphabetic';
    text(TEAMS.home.name.toUpperCase(), 24, 26, 20, TEAMS.home.colour === '#2f6df6' ? '#7ea6ff' : TEAMS.home.colour, 'left', 700);
    text(TEAMS.away.name.toUpperCase(), FIELD.width - 24, 26, 20, '#f5b942', 'right', 700);
    text(String(state.scoreHome), FIELD.width / 2 - 74, 44, 40, '#ffffff', 'center', 800);
    text('-', FIELD.width / 2, 44, 40, PALETTE.muted, 'center', 800);
    text(String(state.scoreAway), FIELD.width / 2 + 74, 44, 40, '#ffffff', 'center', 800);
    const minutesLeft = Math.max(0, MATCH_SECONDS - state.elapsed);
    const clock = `${String(Math.floor(minutesLeft / 60)).padStart(2, '0')}:${String(Math.floor(minutesLeft % 60)).padStart(2, '0')}`;
    text(clock, FIELD.width / 2, 26, 22, state.phase === 'over' ? PALETTE.gold : '#ffffff', 'center', 700);
    const phase = state.phase === 'over' ? 'FULL TIME' : state.phase === 'goal' ? 'GOAL!' : 'RIVERSIDE KICKOFF';
    text(phase, FIELD.width / 2, 52, 12, PALETTE.muted, 'center', 600);
    text('RIV', 24, 52, 13, PALETTE.muted, 'left', 600);
    text('HAR', FIELD.width - 24, 52, 13, PALETTE.muted, 'right', 600);
  }

  function drawBanner(lines, colour) {
    const height = 92 + (lines.length - 1) * 34;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10,18,14,0.78)';
    context.fillRect(0, y, FIELD.width, height);
    context.textBaseline = 'alphabetic';
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 58 + index * 34, index === 0 ? 52 : 24, index === 0 ? colour : PALETTE.text, 'center', 800);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', 800);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.gold, 'center', 700);
  }

  const TITLE_LINES = [
    'Five-a-side football on a rainy night in Riverside.',
    'You are the Rovers in blue — the Hornets in amber defend the other end.',
    'Move with WASD or the arrow keys. Hold Shift to sprint (watch stamina).',
    'Click or press Space to shoot toward the pointer. Right-click or X to pass.',
    'Two minutes on the clock. Most goals when the whistle blows wins.',
    '',
  ];
  const PAUSED_LINES = ['The clock is stopped. The crowd waits.'];
  const CONTROLS_HINT = 'WASD / arrows move · Shift sprint · Click / Space shoot · Right-click / X pass · P pause';

  /** Paint one frame: stands, pitch, players, ball, HUD, then the banner or panel for the screen. */
  function draw(state, screen, now) {
    time = now / 1000;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawCrowd(state);
    drawPitch();
    drawGoals();
    drawPlayers(state, screen);
    drawBall(state);
    drawConfetti(state);
    drawHud(state);
    context.textBaseline = 'alphabetic';
    if (screen === SCREEN_TITLE) {
      drawPanel('RIVERSIDE KICKOFF', TITLE_LINES, 'Press Space or click to kick off');
    } else if (screen === SCREEN_PLAY) {
      if (state.phase === 'kickoff') drawBanner(['KICK OFF'], '#ffffff');
      else if (state.phase === 'goal') {
        const scorer = state.lastGoalTeam === 0 ? TEAMS.home.name : TEAMS.away.name;
        drawBanner(['GOAL!', `${scorer} score — ${state.scoreHome} : ${state.scoreAway}`], PALETTE.banner);
      }
      text(CONTROLS_HINT, FIELD.width / 2, FIELD.height - 8, 13, 'rgba(238,241,245,0.75)', 'center');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const winner =
        state.scoreHome > state.scoreAway
          ? `${TEAMS.home.name} win ${state.scoreHome} — ${state.scoreAway}!`
          : state.scoreAway > state.scoreHome
            ? `${TEAMS.away.name} win ${state.scoreAway} — ${state.scoreHome}!`
            : `A draw, ${state.scoreHome} — ${state.scoreAway}.`;
      const lines = [winner, ''];
      for (const goal of state.goals) {
        const name = goal.team === 0 ? TEAMS.home.short : TEAMS.away.short;
        lines.push(`${goal.minute}'  ${name} scores`);
      }
      if (state.goals.length === 0) lines.push('No goals — a goalless night in Riverside.');
      lines.push('');
      lines.push('Full time. Thanks for playing.');
      drawPanel('FULL TIME', lines, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
