import { rnd } from '../../doodle-brawl/engine/rng.js';
import { CPU_LEVELS, FIGHTERS, fighterStat } from '../data/fighters.js';
import { makeQuestion, remember } from './questions.js';

// A Word Clash match as a pure reducer. Time is passed in with every action
// (`now`, in ms), so the same actions always give the same match.
//
// Both players answer at the same time, each on their own questions. A right
// answer makes your fighter hit; quick answers and combos hit harder and fill
// the special bar. A wrong answer breaks the combo and locks your panel for a
// moment. The round ends on a knockout or when the clock runs out.

export const INTRO_MS = 2600;        // "ROUND 1" → "READY" → "FIGHT!"
export const ROUND_END_MS = 3000;    // K.O. / TIME before the next round
export const CORRECT_PAUSE = 380;    // the green flash before the next word
export const BASE_DAMAGE = 10;
export const QUICK_BONUS = 1.25;
export const METER_FULL = 100;
export const SPECIAL_DAMAGE = { flame: 28, freeze: 8, steal: 12 };
export const FREEZE_MS = 3500;
export const HEAL = 30;
const COMBO_CAP = 5;
const EVENT_LIMIT = 40;

function newPlayer(fighter) {
  const maxHp = fighterStat(fighter, 'hp');
  return {
    fighter, maxHp, hp: maxHp, meter: 0, combo: 0, wins: 0,
    question: null, questionAt: 0, reveal: null, lockedUntil: 0, frozenUntil: 0,
    shield: 0, boost: 0, recent: [], cpuPlan: null, cpuSpecialAt: null,
    stats: { correct: 0, wrong: 0, maxCombo: 0, fastest: null, time: 0, damage: 0, specials: 0 },
    words: {},
  };
}

export function newMatch({ seed = 1, mode = '2p', fighters = ['blaze', 'frost'], cpuLevel = 'normal', rounds = 3, roundTime = 60000, direction = 'mix', stage = 'rooftop', pool = [], now = 0 }) {
  return {
    seed, rng: seed >>> 0, mode, cpuLevel, direction, stage, pool,
    roundsToWin: rounds >= 3 ? 2 : 1, roundTime,
    round: 1, phase: 'intro', phaseAt: now, roundEndsAt: null, pausedAt: null,
    players: fighters.map(newPlayer),
    roundResults: [], winner: null,
    events: [], eventId: 0,
  };
}

// ── helpers that work on a draft copy ──

function draft(state) {
  return {
    ...state,
    players: state.players.map(p => ({ ...p, stats: { ...p.stats }, words: { ...p.words } })),
    roundResults: [...state.roundResults],
    events: [...state.events],
  };
}

function emit(s, type, side, data = {}, at = 0) {
  s.eventId += 1;
  s.events.push({ id: s.eventId, type, side, at, ...data });
  if (s.events.length > EVENT_LIMIT) s.events.splice(0, s.events.length - EVENT_LIMIT);
}

const isCpu = (s, side) => s.mode === '1p' && side === 1;

function deal(s, side, now) {
  const me = s.players[side];
  const question = makeQuestion(s, s.pool, me.recent, s.direction);
  me.question = question;
  me.recent = remember(me.recent, question.w);
  me.questionAt = Math.max(now, me.frozenUntil);
  me.reveal = null;
  me.cpuPlan = isCpu(s, side) ? planCpu(s, question, me.questionAt) : null;
}

// The computer reads for a while, then answers; sometimes it gets it wrong.
function planCpu(s, question, from) {
  const level = CPU_LEVELS[s.cpuLevel] || CPU_LEVELS.normal;
  const [low, high] = level.think;
  // Longer prompts take a little longer to read.
  const think = low + rnd(s) * (high - low) + Math.min(800, question.prompt.length * 35);
  let pick = question.answer;
  if (rnd(s) > level.accuracy) {
    const wrong = question.options.map((_, index) => index).filter(index => index !== question.answer);
    pick = wrong[Math.floor(rnd(s) * wrong.length)];
  }
  return { at: from + think, pick };
}

function recordWord(me, question, ok) {
  const entry = me.words[question.w] || { w: question.w, m: question.m, meaning: question.meaning, right: 0, wrong: 0 };
  me.words[question.w] = { ...entry, right: entry.right + (ok ? 1 : 0), wrong: entry.wrong + (ok ? 0 : 1) };
}

function strike(s, from, amount, info, now, { pierce = false } = {}) {
  const me = s.players[from], foe = s.players[1 - from];
  if (foe.shield > 0 && !pierce) {
    foe.shield -= 1;
    emit(s, 'block', from, { shield: foe.shield, ...info }, now);
    return;
  }
  const dealt = Math.min(foe.hp, Math.max(1, Math.round(amount)));
  foe.hp -= dealt;
  foe.meter = Math.min(METER_FULL, foe.meter + 6);
  me.stats.damage += dealt;
  emit(s, 'hit', from, { dmg: dealt, ...info }, now);
  if (foe.hp <= 0) endRound(s, from, 'ko', now);
}

function endRound(s, winner, reason, now) {
  s.phase = 'roundEnd';
  s.phaseAt = now;
  // The clock stops where the round ended, so a knockout shows the time left.
  s.clockLeft = Math.max(0, (s.roundEndsAt ?? now) - now);
  s.roundEndsAt = null;
  s.roundResults.push({ winner, reason });
  if (winner != null) s.players[winner].wins += 1;
  for (const p of s.players) { p.cpuPlan = null; p.cpuSpecialAt = null; p.frozenUntil = 0; }
  emit(s, 'roundEnd', winner, { reason }, now);
}

function startFight(s, now) {
  s.phase = 'fight';
  s.phaseAt = now;
  s.roundEndsAt = now + s.roundTime;
  s.players.forEach((_, side) => deal(s, side, now));
  emit(s, 'fight', null, {}, now);
}

function nextRound(s, now) {
  s.round += 1;
  s.phase = 'intro';
  s.phaseAt = now;
  s.players = s.players.map(p => ({ ...p, hp: p.maxHp, meter: 0, combo: 0, question: null, reveal: null, lockedUntil: 0, frozenUntil: 0, shield: 0, boost: 0, cpuPlan: null, cpuSpecialAt: null }));
  emit(s, 'round', null, { round: s.round }, now);
}

// Best of three ends at two round wins; a run of draws still ends the match.
function matchDecided(s) {
  return s.players.some(p => p.wins >= s.roundsToWin) || s.round >= s.roundsToWin * 2 + 1;
}

function finishMatch(s, now) {
  const [a, b] = s.players;
  s.phase = 'matchEnd';
  s.phaseAt = now;
  s.winner = a.wins === b.wins ? null : a.wins > b.wins ? 0 : 1;
  emit(s, 'matchEnd', s.winner, {}, now);
}

function answer(s, side, index, now) {
  const me = s.players[side];
  const q = me.question;
  if (s.phase !== 'fight' || !q || me.reveal || now < me.frozenUntil || index < 0 || index >= q.options.length) return false;
  const ok = index === q.answer;
  const elapsed = Math.max(0, now - me.questionAt);
  recordWord(me, q, ok);
  me.cpuPlan = null;
  if (!ok) {
    me.combo = 0;
    me.stats.wrong += 1;
    me.reveal = { pick: index, ok: false };
    me.lockedUntil = now + fighterStat(me.fighter, 'stun');
    emit(s, 'miss', side, { w: q.w, meaning: q.meaning }, now);
    return true;
  }
  const quick = elapsed <= fighterStat(me.fighter, 'quick');
  me.combo += 1;
  me.stats.correct += 1;
  me.stats.time += elapsed;
  me.stats.maxCombo = Math.max(me.stats.maxCombo, me.combo);
  me.stats.fastest = me.stats.fastest == null ? elapsed : Math.min(me.stats.fastest, elapsed);
  const boosted = me.boost > 0;
  if (boosted) me.boost -= 1;
  const comboBonus = 1 + fighterStat(me.fighter, 'combo') * Math.min(me.combo - 1, COMBO_CAP);
  const amount = BASE_DAMAGE * fighterStat(me.fighter, 'power') * comboBonus * (quick ? QUICK_BONUS : 1) * (boosted ? 2 : 1);
  const before = me.meter;
  me.meter = Math.min(METER_FULL, me.meter + (quick ? 30 : 20) * fighterStat(me.fighter, 'charge'));
  me.reveal = { pick: index, ok: true };
  me.lockedUntil = now + CORRECT_PAUSE;
  if (before < METER_FULL && me.meter >= METER_FULL) emit(s, 'ready', side, {}, now);
  strike(s, side, amount, { w: q.w, quick, combo: me.combo, boosted }, now);
  return true;
}

function special(s, side, now) {
  const me = s.players[side], foe = s.players[1 - side];
  if (s.phase !== 'fight' || me.meter < METER_FULL || now < me.frozenUntil) return false;
  const id = FIGHTERS[me.fighter].special.id;
  me.meter = 0;
  me.cpuSpecialAt = null;
  me.stats.specials += 1;
  emit(s, 'special', side, { special: id }, now);
  if (id === 'flame') strike(s, side, SPECIAL_DAMAGE.flame, { special: id }, now, { pierce: true });
  else if (id === 'freeze') {
    foe.frozenUntil = now + FREEZE_MS;
    foe.questionAt = Math.max(foe.questionAt, foe.frozenUntil);
    if (foe.cpuPlan) foe.cpuPlan = { ...foe.cpuPlan, at: Math.max(foe.cpuPlan.at, foe.frozenUntil + 500) };
    strike(s, side, SPECIAL_DAMAGE.freeze, { special: id }, now);
  } else if (id === 'overcharge') me.boost = 3;
  else if (id === 'bloom') {
    const healed = Math.min(HEAL, me.maxHp - me.hp);
    me.hp += healed;
    emit(s, 'heal', side, { amount: healed }, now);
  } else if (id === 'barrier') me.shield = 2;
  else if (id === 'steal') {
    const stolen = Math.floor(foe.meter / 2);
    foe.meter -= stolen;
    me.meter = stolen;
    strike(s, side, SPECIAL_DAMAGE.steal, { special: id, stolen }, now);
  }
  return true;
}

// The computer fires its special a moment after the bar fills. The bear
// keeps its heal until it has lost enough health for it to count.
function cpuSpecial(s, side, now) {
  const me = s.players[side];
  if (me.meter < METER_FULL || now < me.frozenUntil) return;
  if (me.cpuSpecialAt == null) { me.cpuSpecialAt = now + 700 + rnd(s) * 1300; return; }
  if (now < me.cpuSpecialAt) return;
  if (FIGHTERS[me.fighter].special.id === 'bloom' && me.hp > me.maxHp - HEAL * 0.8) { me.cpuSpecialAt = now + 1500; return; }
  special(s, side, now);
}

function timeUp(s, now) {
  const [a, b] = s.players.map(p => p.hp / p.maxHp);
  const winner = Math.abs(a - b) < 0.001 ? null : a > b ? 0 : 1;
  endRound(s, winner, 'time', now);
}

// Is anything waiting on the clock? Lets TICK skip work most of the time.
function due(state, now) {
  if (state.pausedAt != null) return false;
  if (state.phase === 'intro') return now >= state.phaseAt + INTRO_MS;
  if (state.phase === 'roundEnd') return now >= state.phaseAt + ROUND_END_MS;
  if (state.phase !== 'fight') return false;
  if (now >= state.roundEndsAt) return true;
  return state.players.some((p, side) => (p.reveal && now >= p.lockedUntil)
    || (isCpu(state, side) && ((p.cpuPlan && now >= p.cpuPlan.at) || (p.meter >= METER_FULL && (p.cpuSpecialAt == null || now >= p.cpuSpecialAt)))));
}

function tick(s, now) {
  if (s.phase === 'intro') { startFight(s, now); return; }
  if (s.phase === 'roundEnd') { if (matchDecided(s)) finishMatch(s, now); else nextRound(s, now); return; }
  for (let side = 0; side < 2 && s.phase === 'fight'; side++) {
    const me = s.players[side];
    if (me.reveal && now >= me.lockedUntil) deal(s, side, now);
    if (!isCpu(s, side) || s.phase !== 'fight') continue;
    if (me.cpuPlan && now >= me.cpuPlan.at && now >= me.frozenUntil && !me.reveal) answer(s, side, me.cpuPlan.pick, now);
    if (s.phase === 'fight') cpuSpecial(s, side, now);
  }
  if (s.phase === 'fight' && now >= s.roundEndsAt) timeUp(s, now);
}

// Pausing moves every deadline forward by the time spent paused.
function shiftTimes(s, delta) {
  s.phaseAt += delta;
  if (s.roundEndsAt != null) s.roundEndsAt += delta;
  for (const p of s.players) {
    p.questionAt += delta;
    if (p.lockedUntil) p.lockedUntil += delta;
    if (p.frozenUntil) p.frozenUntil += delta;
    if (p.cpuPlan) p.cpuPlan = { ...p.cpuPlan, at: p.cpuPlan.at + delta };
    if (p.cpuSpecialAt != null) p.cpuSpecialAt += delta;
  }
}

export function battleReducer(state, action) {
  if (action.type === 'NEW') return newMatch(action.options);
  if (!state) return state;
  const now = action.now ?? 0;
  switch (action.type) {
    case 'TICK': {
      if (!due(state, now)) return state;
      const s = draft(state);
      tick(s, now);
      return s;
    }
    case 'ANSWER': {
      if (state.pausedAt != null || isCpu(state, action.side)) return state;
      const s = draft(state);
      return answer(s, action.side, action.index, now) ? s : state;
    }
    case 'SPECIAL': {
      if (state.pausedAt != null || isCpu(state, action.side)) return state;
      const s = draft(state);
      return special(s, action.side, now) ? s : state;
    }
    case 'PAUSE':
      return state.pausedAt != null || state.phase === 'matchEnd' ? state : { ...state, pausedAt: now };
    case 'RESUME': {
      if (state.pausedAt == null) return state;
      const s = draft(state);
      shiftTimes(s, now - state.pausedAt);
      s.pausedAt = null;
      return s;
    }
    default:
      return state;
  }
}

// Seconds left in the round, for the clock.
export function timeLeft(state, now) {
  if (!state) return 0;
  if (state.phase === 'intro') return Math.ceil(state.roundTime / 1000);
  if (state.phase !== 'fight') return Math.ceil((state.clockLeft || 0) / 1000);
  const at = state.pausedAt ?? now;
  return Math.max(0, Math.ceil((state.roundEndsAt - at) / 1000));
}

// The end-of-match numbers for one player.
export function playerSummary(player) {
  const { correct, wrong, maxCombo, fastest, time, damage, specials } = player.stats;
  const answered = correct + wrong;
  return {
    correct, wrong, maxCombo, damage, specials,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    fastest: fastest == null ? null : Math.round(fastest / 100) / 10,
    average: correct ? Math.round(time / correct / 100) / 10 : null,
    missed: Object.values(player.words).filter(word => word.wrong > 0),
    learned: Object.values(player.words).filter(word => word.wrong === 0),
  };
}
