// Synthesised sound only, no audio files: a thump for a kick, a two-tone whistle for
// kickoff and full time, and a swell of crowd noise for a goal. The AudioContext is created
// on the first user gesture, so a quiet tab never complains; every call is guarded, so a
// browser without audio still plays the game.
let context = null;

function audio() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    return context;
  } catch {
    return null;
  }
}

function tone(frequency, seconds, type, gainValue, when) {
  const ctx = audio();
  if (!ctx) return;
  try {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(ctx.currentTime + when);
    oscillator.stop(ctx.currentTime + when + seconds);
  } catch {
    // Sound is garnish; a failure here never stops the match.
  }
}

function noise(seconds, gainValue) {
  const ctx = audio();
  if (!ctx) return;
  try {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  } catch {
    // As above: garnish only.
  }
}

export function playKick() {
  tone(120, 0.09, 'sine', 0.25, 0);
}

export function playWhistle(long) {
  tone(2350, 0.18, 'square', 0.08, 0);
  if (long) {
    tone(2350, 0.18, 'square', 0.08, 0.22);
    tone(2350, 0.5, 'square', 0.08, 0.44);
  }
}

export function playCheer() {
  noise(1.6, 0.3);
  tone(660, 0.4, 'triangle', 0.06, 0);
  tone(880, 0.4, 'triangle', 0.06, 0.12);
}
