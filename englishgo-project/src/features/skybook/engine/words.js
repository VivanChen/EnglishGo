// Skybook word prompts: a four-choice "chant" and a letter-tile "full
// chant" spelling. `holder.rng` is a seeded generator kept apart from the
// battle's, so answering never changes how the fight rolls.
import { shortMeaning } from '../../../data/arcade.js';
import { rnd, shuffle } from '../../doodle-brawl/engine/rng.js';
import { FALLBACK_RUNES } from '../../echo-archive/chant.js';
import { makeQuestion } from '../../word-clash/engine/questions.js';

export const choiceQuestion = (holder, pool, recent = [], tier = 0) => makeQuestion(holder, hardPool(pool, tier), recent, 'mix');

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

// The higher strategies (SPELLS[id].tier) ask harder words: the longer part
// of the learner's own list, a smaller and longer slice at each tier. Length
// stands in for difficulty: longer words are the harder ones to spell and to
// recognise. Never fewer than HARD_MIN words, so the choices stay varied.
const HARD_SHARE = [1, 0.5, 0.35, 0.25];
const HARD_MIN = 12;
export function hardPool(pool, tier = 0) {
  const usable = (pool || []).filter(word => word?.w && shortMeaning(word.m));
  if (!tier || usable.length <= HARD_MIN) return usable;
  const longest = [...usable].sort((a, b) => b.w.length - a.w.length || (a.w < b.w ? -1 : 1));
  return longest.slice(0, Math.max(HARD_MIN, Math.ceil(longest.length * HARD_SHARE[Math.min(tier, 3)])));
}

// Spelled words stay short enough to lay out as tiles; a higher strategy may
// ask for a longer one.
export const spellLimit = (tier = 0) => (tier ? 10 : 8);

export function spellingQuestion(holder, pool, recent = [], tier = 0) {
  const fits = new RegExp(`^[a-z]{3,${spellLimit(tier)}}$`);
  const usable = hardPool((pool || []).filter(word => fits.test(word?.w || '')), tier);
  const source = usable.length >= 6 ? usable : [...usable, ...FALLBACK_RUNES.filter(word => word.w.length >= 3)];
  const fresh = source.filter(word => !recent.includes(word.w));
  const list = fresh.length ? fresh : source;
  const word = list[Math.floor(rnd(holder) * list.length)];
  const decoys = [];
  while (decoys.length < 2) {
    const letter = LETTERS[Math.floor(rnd(holder) * LETTERS.length)];
    if (!word.w.includes(letter) && !decoys.includes(letter)) decoys.push(letter);
  }
  const tiles = shuffle(holder, [...word.w, ...decoys].map((ch, id) => ({ id, ch })));
  return { w: word.w, m: word.m, meaning: shortMeaning(word.m), tiles };
}

export const rememberWord = (recent, w) => [...recent.filter(item => item !== w), w].slice(-20);
