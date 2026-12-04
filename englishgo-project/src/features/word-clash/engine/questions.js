import { shortMeaning } from '../../../data/arcade.js';
import { FALLBACK_RUNES } from '../../echo-archive/chant.js';
import { rnd, shuffle } from '../../doodle-brawl/engine/rng.js';

export const OPTION_COUNT = 4;
const RECENT = 15;

// One question for one player: a word and four choices with different
// meanings. `dir` "en" shows the English word and asks for the meaning;
// "zh" shows the meaning and asks for the word. `holder` owns the seeded rng.
export function makeQuestion(holder, pool, recent = [], direction = 'mix') {
  const usable = (pool || []).filter(word => word?.w && shortMeaning(word.m));
  const source = usable.length >= OPTION_COUNT * 2 ? usable : [...usable, ...FALLBACK_RUNES];
  const fresh = source.filter(word => !recent.includes(word.w));
  const list = fresh.length ? fresh : source;
  const word = list[Math.floor(rnd(holder) * list.length)];
  const meaning = shortMeaning(word.m);
  const distractors = [];
  for (const other of shuffle(holder, source)) {
    const label = shortMeaning(other.m);
    // 被禁止的 next to 禁止 would make two right answers.
    if (other.w === word.w || label.includes(meaning) || meaning.includes(label) || distractors.some(item => item.w === other.w || shortMeaning(item.m) === label)) continue;
    distractors.push(other);
    if (distractors.length === OPTION_COUNT - 1) break;
  }
  const dir = direction === 'mix' ? (rnd(holder) < 0.7 ? 'en' : 'zh') : direction;
  const options = shuffle(holder, [word, ...distractors]).map(item => ({ w: item.w, label: dir === 'en' ? shortMeaning(item.m) : item.w }));
  return { w: word.w, m: word.m, meaning, dir, prompt: dir === 'en' ? word.w : meaning, options, answer: options.findIndex(item => item.w === word.w) };
}

export const remember = (recent, w) => [...recent.filter(item => item !== w), w].slice(-RECENT);
