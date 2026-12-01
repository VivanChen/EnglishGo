import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { ACT_FX, ACT_MISSIONS, ACT_MOTIONS, ACT_SCENES, ACT_STATES, STORYBOOK_ACTS, missionPages } from './storybookActs.js';
import { STORYBOOK_QUESTS } from './storybookQuests.js';
import { STORYBOOKS_AUDIO, bookWords } from './storybookAudio.js';

const BOOK_KEYS = { 'pip-and-the-lost-star': 'pip', 'milo-and-the-little-storm': 'milo', 'dori-and-the-echo-in-the-mist': 'dori', 'otto-and-the-lantern-boat': 'otto', 'nova-and-the-silent-lighthouse': 'nova' };
const built = id => readFileSync(path.join(process.cwd(), `public/picture-books/${id}.html`), 'utf8');
function bookScenes(id) {
  const html = built(id);
  const code = html.slice(html.indexOf('const VOCAB ='), html.indexOf('/* ================= STATE'));
  return vm.runInNewContext(`${code};({pages:PAGES,pops:POPS,acts:typeof ACTS==='undefined'?null:ACTS})`, {});
}
// A pop-up is addressed by its label, or by its artwork file when it has none (tree-paper.webp → tree).
const looks = pops => pops.map(pop => String(pop.tag || (pop.h.match(/([a-z-]+?)(?:-paper)?\.webp/) || [])[1] || '').toLowerCase()).filter(Boolean);
const enhancements = readFileSync(path.join(process.cwd(), 'public/picture-books/pip-enhancements.js'), 'utf8');
// Every beat names things the book can play, on objects that stand on the same page.
const beatChecker = (words, onPage) => function checkBeat(beat, key, label) {
  expect(beat.line || beat.move || beat.fx || beat.state || beat.call, `${label} does something`).toBeTruthy();
  if (beat.line) {
    expect(beat.zh, `${label} has a translation`).toBeTruthy();
    expect(beat.line.length, `${label} stays a short bubble`).toBeLessThanOrEqual(48);
  }
  expect(words.has(beat.word || key), `${label}: "${beat.word || key}" has a recording`).toBe(true);
  if (beat.move) expect(ACT_MOTIONS, label).toContain(beat.move);
  if (beat.fx) expect(ACT_FX, label).toContain(beat.fx);
  if (beat.state) expect(ACT_STATES, label).toContain(beat.state);
  if (beat.call) expect(beat.call, label).toMatch(/^[LS]{1,5}$/);
  [...(beat.scene || []), ...(beat.clear || [])].forEach(scene => expect(ACT_SCENES, label).toContain(scene));
  if ('ambient' in beat && beat.ambient !== null) expect(ACT_FX, label).toContain(beat.ambient);
  if (beat.to) expect(onPage.has(beat.to), `${label} jumps to ${beat.to}`).toBe(true);
  if (beat.cue) {
    expect(onPage.has(beat.cue[0]), `${label} cues ${beat.cue[0]}`).toBe(true);
    if (beat.cue[2] !== undefined) expect(beat.cue[2], `${label} cue delay`).toBeGreaterThanOrEqual(0);
    checkBeat(beat.cue[1], beat.cue[0], `${label} cue`);
  }
};

describe('storybook story acts', () => {
  it('covers every book and page, and ships inside each built book', () => {
    expect(Object.keys(STORYBOOK_ACTS).sort()).toEqual(Object.keys(STORYBOOK_QUESTS).sort());
    Object.entries(STORYBOOK_ACTS).forEach(([id, book]) => {
      const scenes = bookScenes(id);
      expect(book.pages, id).toHaveLength(scenes.pages.length);
      expect(scenes.acts, `${id} has ACTS built in`).toEqual(JSON.parse(JSON.stringify(book)));
    });
  });

  it('only scripts objects that stand on that page, with words that have recordings', () => {
    Object.entries(STORYBOOK_ACTS).forEach(([id, book]) => {
      const scenes = bookScenes(id);
      const words = new Set(bookWords(STORYBOOKS_AUDIO.find(audio => audio.key === BOOK_KEYS[id])));
      Object.values(book.names).forEach(key => expect(looks(Object.values(scenes.pops).flat()), `${id} name → ${key}`).toContain(key));
      book.pages.forEach((page, index) => {
        const where = `${id} page ${index + 1}`;
        const onPage = new Set(looks(scenes.pops[scenes.pages[index].s]));
        const checkBeat = beatChecker(words, onPage);
        Object.entries(page.acts).forEach(([key, beats]) => {
          expect(onPage.has(key), `${where}: ${key} is in the scene`).toBe(true);
          expect(beats.length, `${where}: ${key}`).toBeGreaterThan(0);
          beats.forEach((beat, n) => checkBeat(beat, key, `${where} ${key} beat ${n + 1}`));
        });
        const start = page.start || {};
        (start.scene || []).forEach(scene => expect(ACT_SCENES, where).toContain(scene));
        Object.entries(start.states || {}).forEach(([key, state]) => { expect(onPage.has(key), `${where}: starts ${key}`).toBe(true); expect(ACT_STATES).toContain(state); });
        Object.entries(start.ambient || {}).forEach(([key, fx]) => { expect(onPage.has(key), `${where}: ambient ${key}`).toBe(true); expect(ACT_FX).toContain(fx); });
      });
    });
  });

  it('gives every labelled object on every page something to do', () => {
    Object.entries(STORYBOOK_ACTS).forEach(([id, book]) => {
      const scenes = bookScenes(id);
      book.pages.forEach((page, index) => {
        scenes.pops[scenes.pages[index].s].filter(pop => pop.tag).forEach(pop => {
          expect(page.acts[pop.tag.toLowerCase()], `${id} page ${index + 1}: ${pop.tag}`).toBeDefined();
        });
      });
    });
  });

  it('offers hands-on missions that fit each page', () => {
    Object.entries(STORYBOOK_ACTS).forEach(([id, book]) => {
      const scenes = bookScenes(id);
      const words = new Set(bookWords(STORYBOOKS_AUDIO.find(audio => audio.key === BOOK_KEYS[id])));
      expect(book.missions, id).toHaveLength(scenes.pages.length);
      expect(missionPages(id).length, `${id} has missions on most pages`).toBeGreaterThanOrEqual(5);
      book.missions.forEach((mission, index) => {
        if (!mission) return;
        const where = `${id} page ${index + 1} mission`;
        const onPage = new Set(looks(scenes.pops[scenes.pages[index].s]));
        expect(ACT_MISSIONS, where).toContain(mission.type);
        expect(onPage.has(mission.what), `${where}: ${mission.what} is in the scene`).toBe(true);
        // A tap reaches a mission through the object's story acts, so it must have some.
        expect(book.pages[index].acts[mission.what], `${where}: ${mission.what} has acts`).toBeDefined();
        expect(mission.say && mission.zh, where).toBeTruthy();
        expect(mission.say.length, `${where} instruction stays short`).toBeLessThanOrEqual(50);
        expect(words.has(mission.word || mission.what), `${where}: "${mission.word}" has a recording`).toBe(true);
        if (mission.type === 'drag') expect(onPage.has(mission.to) && mission.to !== mission.what, `${where} drops on ${mission.to}`).toBe(true);
        if (mission.type === 'count') expect(mission.steps.length, where).toBeGreaterThanOrEqual(2);
        if (mission.type === 'hold') expect(mission.count >= 1 && mission.ms >= 800 && (!mission.steps || mission.steps.length === mission.count), where).toBe(true);
        if (mission.type === 'rhythm') expect(mission.pattern, where).toMatch(/^[LS]{2,5}$/);
        if (mission.done) beatChecker(words, onPage)(mission.done, mission.what, `${where} done`);
        (mission.steps || []).forEach(([line, zh]) => { expect(line && zh, where).toBeTruthy(); expect(line.length).toBeLessThanOrEqual(48); });
        // Narration and taps never walk an object over to its drop target before the reader can.
        if (mission.type === 'drag') Object.values(book.pages[index].acts).flat().forEach(beat => expect(beat.to, `${where}: an act moves objects`).toBeUndefined());
      });
    });
  });

  it('has a player for every motion, effect, state and scene it names', () => {
    [...ACT_MOTIONS, ...ACT_FX].forEach(name => expect(enhancements, name).toMatch(new RegExp(`\\b${name}:`)));
    ACT_STATES.filter(state => state !== 'normal').forEach(state => expect(readFileSync(path.join(process.cwd(), 'public/picture-books/pip-enhancements.css'), 'utf8'), state).toContain(`.st-${state}`));
    ACT_SCENES.filter(scene => scene !== 'flash').forEach(scene => expect(readFileSync(path.join(process.cwd(), 'public/picture-books/pip-enhancements.css'), 'utf8'), scene).toContain(`.scene-${scene}`));
  });
});
