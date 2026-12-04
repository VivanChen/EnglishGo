// Skybook word prompts: a four-choice "chant" and a letter-tile "full
// chant" spelling. `holder.rng` is a seeded generator kept apart from the
// battle's, so answering never changes how the fight rolls.
import { shortMeaning } from '../../../data/arcade.js';
import { rnd, shuffle } from '../../doodle-brawl/engine/rng.js';
import { FALLBACK_RUNES } from '../../echo-archive/chant.js';
import { makeQuestion } from '../../word-clash/engine/questions.js';

export const choiceQuestion = (holder, pool, recent = []) => makeQuestion(holder, pool, recent, 'mix');

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

export function spellingQuestion(holder, pool, recent = []) {
  const usable = (pool || []).filter(word => /^[a-z]{3,8}$/.test(word?.w || '') && shortMeaning(word.m));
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
