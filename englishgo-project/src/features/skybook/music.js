// The background score. A composed track has its own opening and ending, so
// rather than jumping back to the start each pass fades into a fresh copy of
// itself. Volume runs through Web Audio where it can: iOS ignores the volume
// of a plain <audio> element, so the score would otherwise play at full blast.
// How far the score dips under a spoken line.
const DUCK = 0.35;

let shared = null;
function context() {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  try { shared ||= new Ctor(); } catch { shared = null; }
  return shared;
}

// Moves a gain (or, without Web Audio, an element's volume) to `value` over `seconds`.
function ramp(target, value, seconds) {
  if (target.gain) {
    const { currentTime } = target.context;
    target.gain.cancelScheduledValues(currentTime);
    target.gain.setValueAtTime(target.gain.value, currentTime);
    target.gain.linearRampToValueAtTime(value, currentTime + Math.max(0.01, seconds));
    return;
  }
  clearInterval(target.timer);
  const from = target.volume, start = performance.now();
  target.timer = setInterval(() => {
    const t = Math.min(1, (performance.now() - start) / (seconds * 1000));
    target.volume = from + (value - from) * t;
    target.apply();
    if (t >= 1) clearInterval(target.timer);
  }, 50);
}

// Crossfades one deck in or out along an equal-power curve, so the loop
// point does not sag in loudness halfway through.
function swell(target, rising, seconds) {
  if (!target.gain) { ramp(target, rising ? 1 : 0, seconds); return; }
  const curve = new Float32Array(32);
  for (let i = 0; i < curve.length; i++) {
    const x = i / (curve.length - 1) * Math.PI / 2;
    curve[i] = rising ? Math.sin(x) : Math.cos(x);
  }
  const { currentTime } = target.context;
  target.gain.cancelScheduledValues(currentTime);
  target.gain.setValueCurveAtTime(curve, currentTime, Math.max(0.05, seconds));
}

export class Score {
  // `level` is the track's own volume; `crossfade` how many seconds each
  // pass overlaps the next.
  constructor(src, { level = 0.1, crossfade = 4 } = {}) {
    this.src = src;
    this.ac = context();
    this.base = level;
    this.level = level;
    this.overlap = crossfade;
    this.stopped = false;
    if (this.ac) {
      this.master = this.ac.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ac.destination);
    } else {
      // Without Web Audio both the master level and each deck's fade live in plain numbers.
      this.master = { volume: 0, apply: () => this.decks.forEach(deck => deck.apply()) };
    }
    this.decks = [this.deck(), this.deck()];
    this.current = 0;
    this.fading = false;
  }

  deck() {
    const el = new Audio();
    el.preload = 'none';
    const deck = { el, volume: 0, apply: () => { el.volume = Math.max(0, Math.min(1, deck.volume * (this.master.volume ?? this.level))); } };
    if (this.ac) {
      try {
        deck.gain = this.ac.createGain();
        deck.gain.gain.value = 0;
        this.ac.createMediaElementSource(el).connect(deck.gain).connect(this.master);
        delete deck.volume;
      } catch { /* fall back to the element's own volume */ }
    }
    el.addEventListener('timeupdate', () => this.watch(deck));
    // A track shorter than the crossfade, or a missed timeupdate, still loops.
    el.addEventListener('ended', () => { if (deck === this.decks[this.current]) this.crossfade(0.5); });
    return deck;
  }

  start() {
    const deck = this.decks[this.current];
    deck.el.src = this.src;
    deck.el.preload = 'auto';
    this.resume();
    ramp(deck.gain || deck, 1, 0.01);
    ramp(this.master, this.level, 1.5);
  }

  watch(deck) {
    if (deck !== this.decks[this.current] || this.fading || this.stopped) return;
    const left = deck.el.duration - deck.el.currentTime;
    if (!Number.isFinite(left)) return;
    const next = this.decks[1 - this.current];
    // Have the other deck buffered well before it is needed.
    if (left < this.overlap + 10 && !next.el.getAttribute('src')) { next.el.src = this.src; next.el.preload = 'auto'; }
    if (left <= this.overlap) this.crossfade(left);
  }

  crossfade(seconds) {
    if (this.stopped) return;
    this.fading = true;
    const old = this.decks[this.current];
    this.current = 1 - this.current;
    const next = this.decks[this.current];
    if (!next.el.getAttribute('src')) next.el.src = this.src;
    next.el.currentTime = 0;
    swell(next.gain || next, true, seconds);
    swell(old.gain || old, false, seconds);
    this.play(next.el);
    setTimeout(() => {
      old.el.pause();
      this.fading = false;
    }, seconds * 1000 + 100);
  }

  play(el) {
    if (this.stopped || document.hidden) return;
    if (this.ac?.state === 'suspended') this.ac.resume?.().catch?.(() => {});
    el.play()?.catch?.(() => {});
  }

  // Called on start, on any gesture (browsers hold sound until one) and when the page shows again.
  resume() {
    if (this.stopped || document.hidden) return;
    const el = this.decks[this.current].el;
    if (el.paused || this.ac?.state === 'suspended') this.play(el);
  }

  pause() {
    this.decks.forEach(deck => deck.el.pause());
  }

  duck(active) {
    this.level = active ? this.base * DUCK : this.base;
    ramp(this.master, this.level, active ? 0.25 : 0.8);
  }

  // Fades out, then lets go of both decks.
  stop() {
    this.stopped = true;
    ramp(this.master, 0, 0.6);
    setTimeout(() => this.decks.forEach(({ el, gain }) => {
      el.pause();
      el.removeAttribute('src');
      el.load();
      gain?.disconnect();
    }), 700);
    setTimeout(() => this.master.disconnect?.(), 750);
  }
}
