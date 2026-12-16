// Synthesized sounds for 天書三國: drums, blades, brush strokes. Nothing to
// download, and everything stays quiet when the app's quiet mode is on.
let context = null;
let enabled = true;
const lastPlayed = new Map();
const GAP = { select: 40, step: 60, hit: 50, float: 80 };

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

const drum = (at = 0, gain = 0.16) => { tone(90, { at, dur: 0.28, gain, to: 45 }); noise({ at, dur: 0.12, gain: gain * 0.5, freq: 180, q: 0.6, type: 'lowpass' }); };

const SOUNDS = {
  select: () => tone(660, { dur: 0.05, gain: 0.03, type: 'triangle' }),
  pick: () => [523, 784].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.14, gain: 0.045, type: 'triangle' })),
  cancel: () => tone(330, { dur: 0.08, gain: 0.03, type: 'triangle', to: 260 }),
  step: () => noise({ dur: 0.05, gain: 0.05, freq: 500, q: 1.2 }),
  hit: () => { noise({ dur: 0.09, gain: 0.14, freq: 900, q: 0.9 }); tone(170, { dur: 0.1, gain: 0.07, to: 80, type: 'triangle' }); },
  crit: () => { noise({ dur: 0.18, gain: 0.2, freq: 2400, q: 1.4 }); tone(1200, { dur: 0.2, gain: 0.05, to: 300, type: 'sawtooth' }); drum(0.04, 0.12); },
  clash: () => { noise({ dur: 0.22, gain: 0.16, freq: 3200, q: 3 }); tone(1760, { dur: 0.3, gain: 0.04, to: 1400, type: 'triangle' }); },
  fire: () => { noise({ dur: 0.6, gain: 0.18, freq: 420, q: 0.5 }); tone(160, { dur: 0.5, gain: 0.06, to: 60, type: 'sawtooth' }); },
  heal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.08, dur: 0.3, gain: 0.04, type: 'triangle' })),
  rally: () => { drum(0, 0.12); drum(0.16, 0.12); [392, 523, 659].forEach((f, i) => tone(f, { at: 0.1 + i * 0.07, dur: 0.3, gain: 0.04, type: 'square' })); },
  levelup: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.32, gain: 0.05, type: 'triangle' })),
  phase: () => { drum(0, 0.18); drum(0.22, 0.14); tone(196, { at: 0.02, dur: 0.9, gain: 0.04, type: 'triangle' }); },
  enemy: () => { drum(0, 0.2); drum(0.15, 0.2); drum(0.3, 0.2); },
  spawn: () => { drum(0, 0.16); drum(0.12, 0.16); noise({ at: 0.05, dur: 0.4, gain: 0.08, freq: 700, q: 0.4 }); },
  page: () => noise({ dur: 0.25, gain: 0.06, freq: 2600, q: 0.6, type: 'highpass' }),
  right: () => [784, 1175].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.18, gain: 0.05, type: 'triangle' })),
  wrong: () => tone(220, { dur: 0.28, gain: 0.05, to: 140, type: 'sawtooth' }),
  retreat: () => [330, 262, 196].forEach((f, i) => tone(f, { at: i * 0.1, dur: 0.22, gain: 0.04, type: 'triangle' })),
  treasure: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.35, gain: 0.035 })),
  flag: () => [392, 494, 587].forEach((f, i) => tone(f, { at: i * 0.09, dur: 0.3, gain: 0.04, type: 'sine' })),
  burn: () => { noise({ dur: 0.8, gain: 0.14, freq: 350, q: 0.4 }); drum(0, 0.1); },
  // A splash of blood on the altar, then the spell shattering like glass.
  altar: () => {
    noise({ dur: 0.18, gain: 0.16, freq: 600, q: 0.7 }); drum(0, 0.14);
    [1568, 1175, 880, 659].forEach((f, i) => tone(f, { at: 0.18 + i * 0.06, dur: 0.28, gain: 0.035, type: 'triangle', to: f * 0.92 }));
    noise({ at: 0.2, dur: 0.45, gain: 0.07, freq: 3600, q: 0.8, type: 'highpass' });
  },
  // A bronze gong: a few slowly fading, slightly detuned partials over a strike.
  gong: () => {
    [147, 221, 297, 418].forEach((f, i) => tone(f, { dur: 2 - i * 0.35, gain: 0.07 / (i + 1), type: 'sine', to: f * 0.985 }));
    noise({ dur: 0.14, gain: 0.12, freq: 1600, q: 0.7 });
  },
  // A gust: a slow swell of filtered noise.
  wind: () => {
    noise({ dur: 1.4, gain: 0.12, freq: 520, q: 0.6 });
    noise({ at: 0.35, dur: 1.2, gain: 0.08, freq: 900, q: 0.5 });
  },
  // A full Momentum gauge: a bright rising chime over a single drum.
  primed: () => { drum(0, 0.1); [659, 988, 1319].forEach((f, i) => tone(f, { at: 0.04 + i * 0.06, dur: 0.28, gain: 0.04, type: 'triangle' })); },
  // A tactic unleashed: a war-drum roll swelling into a brass blare.
  tactic: () => {
    [0, 0.09, 0.18, 0.27].forEach((at, i) => drum(at, 0.1 + i * 0.03));
    [196, 262, 392].forEach(f => tone(f, { at: 0.34, dur: 0.7, gain: 0.035, type: 'sawtooth' }));
    noise({ at: 0.34, dur: 0.5, gain: 0.07, freq: 2600, q: 0.7 });
  },
  // Zhang Fei's roar: a low growl and a shock of air.
  roar: () => {
    tone(110, { dur: 0.8, gain: 0.09, type: 'sawtooth', to: 70 });
    tone(165, { dur: 0.7, gain: 0.05, type: 'square', to: 95 });
    noise({ dur: 0.9, gain: 0.16, freq: 380, q: 0.5 });
  },
  thunder: () => { noise({ dur: 1.2, gain: 0.25, freq: 160, q: 0.4, type: 'lowpass' }); noise({ dur: 0.2, gain: 0.18, freq: 2200, q: 0.5 }); },
  // The Skybook falls open: a rush of pages and a shimmering rising chime.
  chant: () => {
    noise({ dur: 0.5, gain: 0.07, freq: 3000, q: 0.5, type: 'highpass' });
    [523, 659, 784, 988, 1175, 1568].forEach((f, i) => tone(f, { at: 0.08 + i * 0.05, dur: 0.5, gain: 0.03, type: 'sine' }));
    tone(262, { at: 0.05, dur: 1, gain: 0.03, type: 'triangle' });
  },
  // Golden chains snapping tight: bright clinks over a low hum.
  chain: () => {
    [0, 0.07, 0.15, 0.21].forEach((at, i) => { noise({ at, dur: 0.06, gain: 0.08, freq: 4200 + i * 400, q: 4 }); tone(1900 + i * 230, { at, dur: 0.12, gain: 0.025, type: 'triangle' }); });
    tone(130, { dur: 0.6, gain: 0.04, type: 'sawtooth', to: 110 });
  },
  win: () => { drum(0, 0.16); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { at: 0.12 + i * 0.11, dur: 0.45, gain: 0.05, type: 'triangle' })); },
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, { at: i * 0.18, dur: 0.4, gain: 0.045 })),
  tick: () => tone(1320, { dur: 0.05, gain: 0.025, type: 'square' }),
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
