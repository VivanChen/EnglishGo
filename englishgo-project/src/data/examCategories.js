import { HERE_WE_GO_DECKS, getHereWeGoCards } from './hanlinHereWeGoWords.js';
import { HOORAY_DECKS, getHoorayCards } from './hanlinHoorayWords.js';
import { KANG_HSUAN_ELEMENTARY_WORDS, getKangHsuanCardsForGrade } from './kangHsuanElementaryWords.js';
import { VOCABULARY_TOPICS, filterCardsByTopic, mergeUniqueWordCards } from './vocabularyTopics.js';
import { examWordKey } from './examPlanner.js';

// Ready-made exam ranges: textbook books and units, and word themes. Each choice also leaves a "pick" id so the
// planner can give its words that source's meaning, picture and example instead of a generic dictionary entry.
export const ANIMAL_WORDS = new Set([
  'animal', 'ant', 'bat', 'bear', 'bee', 'beetle', 'bird', 'buffalo', 'bug', 'bull', 'bunny', 'butterfly', 'calf', 'camel', 'cat', 'caterpillar',
  'cattle', 'chick', 'chicken', 'cow', 'crab', 'crocodile', 'crow', 'deer', 'dinosaur', 'dog', 'dolphin', 'donkey', 'dove', 'dragonfly', 'duck',
  'duckling', 'eagle', 'easter bunny', 'elephant', 'fish', 'fox', 'frog', 'giraffe', 'goat', 'goose', 'gorilla', 'hamster', 'hen', 'hippo',
  'hippopotamus', 'horse', 'insect', 'jellyfish', 'kangaroo', 'kitten', 'koala', 'ladybug', 'lamb', 'leopard', 'lion', 'lizard', 'lobster',
  'monkey', 'mosquito', 'moth', 'mouse', 'mice', 'octopus', 'ostrich', 'otter', 'owl', 'ox', 'panda', 'parrot', 'peacock', 'penguin', 'pet',
  'pig', 'pigeon', 'polar bear', 'pony', 'puppy', 'rabbit', 'rat', 'reindeer', 'rooster', 'seagull', 'seal', 'shark', 'sheep', 'shrimp',
  'snail', 'snake', 'sparrow', 'spider', 'squid', 'squirrel', 'swan', 'tadpole', 'tiger', 'turtle', 'whale', 'wolf', 'worm', 'yak', 'zebra',
]);
const isAnimal = card => ANIMAL_WORDS.has(examWordKey(card?.w));
const isName = card => String(card?.m || '').includes('人名');
const byWord = (a, b) => examWordKey(a.w).localeCompare(examWordKey(b.w));
const uniqueCards = cards => mergeUniqueWordCards(cards.filter(card => card?.w));

export const EXAM_THEMES = [
  { id: 'animals', label: '動物', icon: '🐶' },
  ...VOCABULARY_TOPICS.filter(topic => topic.id !== 'all').map(topic => topic.id === 'nature' ? { ...topic, label: '自然天氣', icon: '🌿' } : { id: topic.id, label: topic.label, icon: topic.icon }),
];
export function examThemeCards(pool, id) {
  const cards = id === 'animals' ? (pool || []).filter(isAnimal) : filterCardsByTopic(pool || [], id).filter(card => id !== 'nature' || !isAnimal(card));
  return uniqueCards(cards.filter(card => !isName(card))).sort(byWord);
}

export const HERE_WE_GO_BOOKS = HERE_WE_GO_DECKS.map(deck => ({ book: deck.book, label: deck.label, icon: deck.icon }));
const hereWeGoCards = book => getHereWeGoCards(`hanlin-here-we-go-${book}`);
const unitRank = label => label === 'Starter' ? [0, 0] : /^Unit (\d+)/.test(label) ? [1, Number(label.match(/^Unit (\d+)/)[1])] : label === '本冊其他字詞' ? [3, 0] : label === '人名' ? [4, 0] : [2, 0];
// Units come from the public coverage lists. Later books list only phonics words per unit, so each unit shows what it holds.
export function hereWeGoUnits(book) {
  const units = new Map();
  const add = (label, card, category) => {
    const unit = units.get(label) || { id: label, label, cards: [], categories: new Set() };
    if (!unit.cards.some(item => examWordKey(item.w) === examWordKey(card.w))) unit.cards.push(card);
    if (category) unit.categories.add(category);
    units.set(label, unit);
  };
  for (const card of hereWeGoCards(book)) {
    if (isName(card)) { add('人名', card); continue; }
    const refs = card.curriculumReferences || [];
    if (!refs.length) add('本冊其他字詞', card);
    refs.forEach(ref => add(ref.unit, card, ref.category));
  }
  return [...units.values()].map(unit => ({ ...unit, categories: [...unit.categories] }))
    .sort((a, b) => { const [ga, na] = unitRank(a.label), [gb, nb] = unitRank(b.label); return ga - gb || na - nb; });
}

export const KANG_HSUAN_BOOKS = [...new Map(KANG_HSUAN_ELEMENTARY_WORDS.map(item => [item.schoolBook, { id: item.schoolBook, grade: item.schoolGrade, semester: item.schoolSemester }])).values()];
export const kangHsuanBookWords = book => [...new Set(KANG_HSUAN_ELEMENTARY_WORDS.filter(item => item.schoolBook === book).map(item => item.w))];

// Elementary themes also draw on the textbook cards, so animals such as otter or yak are there with their pictures.
export function examThemePool(lv, pool) {
  if (lv !== 'elementary') return uniqueCards(pool || []);
  return uniqueCards([...(pool || []), ...HERE_WE_GO_BOOKS.flatMap(item => hereWeGoCards(item.book)), ...getHoorayCards(HOORAY_DECKS[0].id)].filter(card => !isName(card)));
}

// Picks: "hwg:3", "hooray", "kh:4" (康軒 grade), "theme:animals".
export async function examPresetCards(picks, { lv, loadPool }) {
  const presets = new Map(), add = cards => cards.forEach(card => { const key = examWordKey(card?.w); if (key && card.m && !presets.has(key)) presets.set(key, card); });
  let pool = null;
  const getPool = async () => { if (!pool) { try { pool = examThemePool(lv, await loadPool?.()); } catch { pool = examThemePool(lv, []); } } return pool; };
  for (const pick of Array.isArray(picks) ? picks : []) {
    const [kind, id] = String(pick).split(':');
    if (kind === 'hwg' && lv === 'elementary') add(hereWeGoCards(Number(id)));
    else if (kind === 'hooray' && lv === 'elementary') add(getHoorayCards(HOORAY_DECKS[0].id));
    else if (kind === 'kh' && lv === 'elementary') add(getKangHsuanCardsForGrade(await getPool(), Number(id)));
    else if (kind === 'theme') add(examThemeCards(await getPool(), id));
  }
  return presets;
}
