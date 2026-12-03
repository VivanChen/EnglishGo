// Synthesized fight sounds: a few oscillators and noise bursts per effect,
// so nothing has to download.
let context = null;
let enabled = true;
const lastPlayed = new Map();
const GAP = { hit: 40, select: 40, tick: 300 };

export function setSoundEnabled(value) { enabled = Boolean(value); }

function audio() {
  if (!enabled || typeof window === 'undefined') return null;
  if (document.documentElement.dataset.egQuiet === 'true') return null;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context ||= new Ctor();
    if (context.state === 'suspended') context.resume?.();
    return context;
  } catch {
    return null;
  }
}

function tone(freq, { at = 0, dur = 0.16, type = 'sine', gain = 0.06, to = null } = {}) {
  const ac = audio();
  if (!ac) return;
  const start = ac.currentTime + at;
  const osc = ac.createOscillator(), amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function noise({ at = 0, dur = 0.12, gain = 0.08, freq = 1400, q = 0.8, type = 'bandpass' } = {}) {
  const ac = audio();
  if (!ac) return;
  const start = ac.currentTime + at;
  const length = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), amp = ac.createGain();
  src.buffer = buffer;
  filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(start);
}

const SOUNDS = {
  hit: () => { noise({ dur: 0.09, gain: 0.13, freq: 700, q: 0.9 }); tone(180, { dur: 0.1, gain: 0.07, to: 90, type: 'triangle' }); },
  quick: () => { noise({ dur: 0.12, gain: 0.15, freq: 1200, q: 0.8 }); tone(520, { dur: 0.12, gain: 0.05, to: 1040, type: 'square' }); },
  combo: () => [880, 1175, 1568].forEach((f, i) => tone(f, { at: i * 0.05, dur: 0.12, gain: 0.035, type: 'square' })),
  block: () => { tone(1400, { dur: 0.18, gain: 0.05, to: 900, type: 'triangle' }); noise({ dur: 0.08, gain: 0.06, freq: 3000, q: 2 }); },
  miss: () => { tone(300, { dur: 0.22, gain: 0.05, to: 150, type: 'sawtooth' }); },
  ready: () => [784, 1175, 1568].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.16, gain: 0.045, type: 'triangle' })),
  special: () => { noise({ dur: 0.5, gain: 0.12, freq: 500, q: 0.5 }); [262, 392, 523, 784].forEach((f, i) => tone(f, { at: i * 0.05, dur: 0.35, gain: 0.05, type: 'sawtooth' })); },
  boom: () => { noise({ dur: 0.45, gain: 0.2, freq: 260, q: 0.7 }); tone(110, { dur: 0.4, gain: 0.09, to: 40 }); },
  freeze: () => [2093, 1760, 2349, 1976].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.25, gain: 0.03, type: 'sine' })),
  zap: () => { [0, 0.07, 0.14].forEach(at => noise({ at, dur: 0.06, gain: 0.1, freq: 3200, q: 1.5 })); tone(1600, { dur: 0.3, gain: 0.03, to: 400, type: 'sawtooth' }); },
  heal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.08, dur: 0.3, gain: 0.04, type: 'triangle' })),
  wind: () => noise({ dur: 0.6, gain: 0.08, freq: 900, q: 0.4, type: 'lowpass' }),
  shadow: () => { tone(220, { dur: 0.4, gain: 0.06, to: 110, type: 'sawtooth' }); noise({ at: 0.15, dur: 0.15, gain: 0.1, freq: 1800, q: 1 }); },
  round: () => { tone(988, { dur: 0.5, gain: 0.06, type: 'triangle' }); tone(1319, { at: 0.02, dur: 0.5, gain: 0.03, type: 'sine' }); },
  fight: () => { noise({ dur: 0.3, gain: 0.12, freq: 600, q: 0.6 }); [392, 523, 784].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.25, gain: 0.05, type: 'square' })); },
  ko: () => { noise({ dur: 0.9, gain: 0.2, freq: 220, q: 0.6 }); [392, 330, 262].forEach((f, i) => tone(f, { at: 0.15 + i * 0.14, dur: 0.4, gain: 0.05, type: 'triangle' })); },
  time: () => [880, 660].forEach((f, i) => tone(f, { at: i * 0.2, dur: 0.35, gain: 0.06, type: 'square' })),
  tick: () => tone(1320, { dur: 0.06, gain: 0.03, type: 'square' }),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { at: i * 0.11, dur: 0.45, gain: 0.05, type: 'triangle' })),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, { at: i * 0.18, dur: 0.4, gain: 0.045 })),
  select: () => tone(700, { dur: 0.05, gain: 0.03, type: 'triangle' }),
  pick: () => [523, 784].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.14, gain: 0.045, type: 'triangle' })),
};

export function play(name) {
  const sound = SOUNDS[name];
  if (!sound) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const gap = GAP[name] || 0;
  if (gap && now - (lastPlayed.get(name) || -1e9) < gap) return;
  lastPlayed.set(name, now);
  sound();
}
