import { describe, expect, it } from 'vitest';
import { shortMeaning } from '../../../data/arcade.js';
import { BASE_DAMAGE, CORRECT_PAUSE, FREEZE_MS, INTRO_MS, QUICK_BONUS, ROUND_END_MS, battleReducer, newMatch, playerSummary, timeLeft } from './battle.js';
import { makeQuestion } from './questions.js';

const pool = [
  ['apple', '蘋果'], ['happy', '開心的'], ['school', '學校'], ['water', '水'], ['friend', '朋友'], ['book', '書'],
  ['river', '河流'], ['cloud', '雲'], ['green', '綠色的'], ['often', '常常'], ['never', '從不'], ['always', '總是'],
].map(([w, m]) => ({ w, m }));

const T0 = INTRO_MS;
function fight(options = {}) {
  const state = newMatch({ seed: 7, pool, fighters: ['grove', 'grove'], rounds: 1, ...options });
  return battleReducer(state, { type: 'TICK', now: T0 });
}
const right = (s, side, now, extra = {}) => battleReducer(s, { type: 'ANSWER', side, index: s.players[side].question.answer, now, ...extra });
const wrong = (s, side, now) => battleReducer(s, { type: 'ANSWER', side, index: (s.players[side].question.answer + 1) % 4, now });
const tick = (s, now) => battleReducer(s, { type: 'TICK', now });
const full = (s, side) => ({ ...s, players: s.players.map((p, i) => (i === side ? { ...p, meter: 100 } : p)) });
const special = (s, side, now) => battleReducer(s, { type: 'SPECIAL', side, now });
// Answer right, then let the next word come up.
function hitOnce(s, side, now) {
  s = right(s, side, now);
  return tick(s, now + CORRECT_PAUSE);
}

describe('word clash questions', () => {
  it('offers four choices with different meanings and marks the right one', () => {
    const holder = { rng: 3 };
    for (let i = 0; i < 30; i++) {
      const q = makeQuestion(holder, pool, [], 'en');
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options.map(option => option.label)).size).toBe(4);
      expect(q.options[q.answer].w).toBe(q.w);
      expect(q.prompt).toBe(q.w);
      expect(q.options[q.answer].label).toBe(shortMeaning(q.m));
    }
    const zh = makeQuestion(holder, pool, [], 'zh');
    expect(zh.prompt).toBe(zh.meaning);
    expect(zh.options[zh.answer].label).toBe(zh.w);
  });

  it('avoids recent words and still works with a tiny word list', () => {
    const holder = { rng: 9 };
    const recent = pool.slice(0, 11).map(word => word.w);
    expect(makeQuestion(holder, pool, recent, 'en').w).toBe('always');
    const tiny = makeQuestion(holder, pool.slice(0, 2), [], 'en');
    expect(tiny.options).toHaveLength(4);
  });
});

describe('word clash battle', () => {
  it('counts in, then deals both players a word and starts the clock', () => {
    const start = newMatch({ seed: 1, pool, rounds: 3, roundTime: 60000 });
    expect(start.phase).toBe('intro');
    expect(tick(start, T0 - 1)).toBe(start);
    const s = tick(start, T0);
    expect(s.phase).toBe('fight');
    expect(s.roundEndsAt).toBe(T0 + 60000);
    expect(s.players.every(p => p.question?.options.length === 4)).toBe(true);
    expect(timeLeft(s, T0 + 1500)).toBe(59);
  });

  it('hits harder for quick answers and combos, and fills the special bar', () => {
    let s = fight();
    s = right(s, 0, T0 + 1000);
    const quickHit = Math.round(BASE_DAMAGE * 0.9 * QUICK_BONUS);
    expect(s.players[1].hp).toBe(125 - quickHit);
    expect(s.players[0].meter).toBe(30);
    expect(s.players[0].combo).toBe(1);
    // The panel waits for the next word.
    expect(right(s, 0, T0 + 1100)).toBe(s);
    s = tick(s, T0 + 1000 + CORRECT_PAUSE);
    expect(s.players[0].reveal).toBeNull();
    // A slow second answer: no quick bonus, but a 10% combo bonus.
    const slowAt = s.players[0].questionAt + 2500;
    s = right(s, 0, slowAt);
    expect(s.players[1].hp).toBe(125 - quickHit - Math.round(BASE_DAMAGE * 0.9 * 1.1));
    expect(s.players[0].meter).toBe(50);
    expect(s.events.filter(event => event.type === 'hit').map(event => event.quick)).toEqual([true, false]);
  });

  it('breaks the combo and locks the panel after a wrong answer', () => {
    let s = fight({ fighters: ['grove', 'frost'] });
    s = hitOnce(s, 0, T0 + 500);
    s = wrong(s, 0, T0 + 2000);
    expect(s.players[0].combo).toBe(0);
    expect(s.players[0].reveal).toEqual({ pick: expect.any(Number), ok: false });
    expect(tick(s, T0 + 2000 + 1199)).toBe(s);
    s = tick(s, T0 + 2000 + 1200);
    expect(s.players[0].reveal).toBeNull();
    expect(playerSummary(s.players[0])).toMatchObject({ correct: 1, wrong: 1, accuracy: 50 });
    // Frost keeps calm: only 0.6 s.
    s = wrong(s, 1, T0 + 4000);
    expect(s.players[1].lockedUntil).toBe(T0 + 4600);
    expect(playerSummary(s.players[1]).missed).toHaveLength(1);
  });

  it('plays each special', () => {
    // Flame Rush goes through a wind barrier.
    let s = full(full(fight({ fighters: ['blaze', 'aero'] }), 0), 1);
    s = special(s, 1, T0 + 100);
    expect(s.players[1].shield).toBe(2);
    s = right(s, 0, T0 + 200);
    expect(s.players[1].hp).toBe(100);
    expect(s.players[1].shield).toBe(1);
    s = full(s, 0);
    s = special(s, 0, T0 + 300);
    expect(s.players[1].hp).toBe(72);
    expect(s.players[1].shield).toBe(1);

    // Deep Freeze stops the other panel.
    s = full(fight({ fighters: ['frost', 'grove'] }), 0);
    s = special(s, 0, T0 + 100);
    expect(s.players[1].hp).toBe(125 - 8);
    expect(right(s, 1, T0 + 200)).toBe(s);
    expect(right(s, 1, T0 + 100 + FREEZE_MS).players[0].hp).toBeLessThan(100);

    // Overcharge doubles the next three hits.
    s = full(fight({ fighters: ['volt', 'grove'] }), 0);
    s = special(s, 0, T0 + 100);
    s = right(s, 0, T0 + 200);
    expect(s.players[1].hp).toBe(125 - Math.round(BASE_DAMAGE * QUICK_BONUS * 2));
    expect(s.players[0].boost).toBe(2);

    // Blossom Heal can't go over full health.
    s = fight({ fighters: ['grove', 'grove'] });
    s = hitOnce(s, 1, T0 + 100);
    s = special(full(s, 0), 0, T0 + 600);
    expect(s.players[0].hp).toBe(125);
    expect(s.events.at(-1)).toMatchObject({ type: 'heal', amount: 11 });

    // Shadow Steal takes half the other bar.
    s = fight({ fighters: ['shade', 'grove'] });
    s = { ...s, players: [{ ...s.players[0], meter: 100 }, { ...s.players[1], meter: 80 }] };
    s = special(s, 0, T0 + 100);
    expect(s.players[0].meter).toBe(40);
    expect(s.players[1].meter).toBe(40 + 6);
    expect(s.players[1].hp).toBe(125 - 12);
  });

  it('ends the round on a knockout and plays to two round wins', () => {
    let s = newMatch({ seed: 4, pool, fighters: ['blaze', 'volt'], rounds: 3 });
    s = tick(s, T0);
    s = { ...s, players: [s.players[0], { ...s.players[1], hp: 5 }] };
    s = right(s, 0, T0 + 500);
    expect(s.phase).toBe('roundEnd');
    expect(s.players[0].wins).toBe(1);
    expect(s.events.at(-1)).toMatchObject({ type: 'roundEnd', side: 0, reason: 'ko' });
    // The clock stays where the knockout stopped it.
    expect(timeLeft(s, T0 + 9000)).toBe(60);
    expect(right(s, 1, T0 + 600)).toBe(s);
    let now = T0 + 500 + ROUND_END_MS;
    s = tick(s, now);
    expect(s).toMatchObject({ phase: 'intro', round: 2 });
    expect(s.players.map(p => p.hp)).toEqual([100, 90]);
    s = tick(s, now += INTRO_MS);
    s = { ...s, players: [s.players[0], { ...s.players[1], hp: 1 }] };
    s = right(s, 0, now += 300);
    s = tick(s, now + ROUND_END_MS);
    expect(s).toMatchObject({ phase: 'matchEnd', winner: 0 });
  });

  it('gives a timed-out round to the healthier fighter, or calls a draw', () => {
    let s = fight({ fighters: ['grove', 'volt'], roundTime: 30000 });
    s = { ...s, players: [{ ...s.players[0], hp: 70 }, { ...s.players[1], hp: 60 }] };
    s = tick(s, T0 + 30000);
    expect(s.roundResults).toEqual([{ winner: 1, reason: 'time' }]);
    s = fight({ roundTime: 30000 });
    s = tick(s, T0 + 30000);
    expect(s.roundResults).toEqual([{ winner: null, reason: 'time' }]);
    s = tick(s, T0 + 30000 + ROUND_END_MS);
    expect(s.phase).toBe('intro');
  });

  it('lets the computer answer on its own and ignores taps on its panel', () => {
    let s = fight({ mode: '1p', cpuLevel: 'hard', fighters: ['grove', 'blaze'] });
    const plan = s.players[1].cpuPlan;
    expect(plan.at).toBeGreaterThan(T0);
    expect(right(s, 1, T0 + 100)).toBe(s);
    s = tick(s, plan.at);
    expect(s.players[1].reveal).not.toBeNull();
    expect(s.players[1].stats.correct + s.players[1].stats.wrong).toBe(1);
  });

  it('lets the computer fire its special once the bar is full', () => {
    let s = full(fight({ mode: '1p', fighters: ['grove', 'blaze'] }), 1);
    s = { ...s, players: [s.players[0], { ...s.players[1], cpuPlan: null }] };
    s = tick(s, T0 + 10);
    expect(s.players[1].cpuSpecialAt).toBeGreaterThan(T0);
    s = tick(s, s.players[1].cpuSpecialAt);
    expect(s.players[1].meter).toBe(0);
    expect(s.players[0].hp).toBe(125 - 28);
  });

  it('pauses the clock and every timer', () => {
    let s = fight({ roundTime: 60000 });
    s = wrong(s, 0, T0 + 1000);
    s = battleReducer(s, { type: 'PAUSE', now: T0 + 2000 });
    expect(right(s, 1, T0 + 2100)).toBe(s);
    expect(timeLeft(s, T0 + 50000)).toBe(58);
    s = battleReducer(s, { type: 'RESUME', now: T0 + 12000 });
    expect(s.roundEndsAt).toBe(T0 + 70000);
    expect(s.players[0].lockedUntil).toBe(T0 + 1000 + 1200 + 10000);
  });
});
