import { readFileSync } from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { STORYBOOK_QUESTS } from '../data/storybookQuests.js';

// Loads a generated storybook with its enhancement scripts inlined; device speech keeps it offline.
function loadBook(id) {
  const root = process.cwd();
  const html = readFileSync(path.join(root, `public/picture-books/${id}.html`), 'utf8')
    .replace(/<script src="(\/[^"]+)"><\/script>/g, (_, src) => `<script>${readFileSync(path.join(root, 'public', src), 'utf8')}</script>`);
  const nativeSpeak = vi.fn();
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: `http://localhost/picture-books/${id}.html`,
    beforeParse(window) {
      window.localStorage.setItem('eg_tts_provider', 'device');
      window.speechSynthesis = { speak: nativeSpeak, cancel() {}, pause() {}, resume() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {} };
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.lang = 'en-US'; this.rate = 1; } };
      window.fetch = vi.fn(() => Promise.reject(new Error('offline')));
      window.Image = class { set src(value) { this._src = value; setTimeout(() => this.onload?.(), 0); } get src() { return this._src; } decode() { return Promise.resolve(); } };
      window.ResizeObserver = class { observe() {} disconnect() {} };
      // Reduced motion skips the flying-star animation, which jsdom cannot run.
      window.matchMedia = query => ({ matches: /reduce/.test(query), addEventListener() {}, removeEventListener() {} });
    },
  });
  return { window: dom.window, document: dom.window.document, nativeSpeak };
}

async function openBook(document) {
  document.getElementById('mSelf').click();
  document.getElementById('openBook').click();
  await vi.waitFor(() => expect(document.body.classList.contains('reading')).toBe(true));
}
const popFor = (document, tag) => [...document.querySelectorAll('.pop')].find(pop => pop.getAttribute('aria-label') === tag);
const tap = (window, el, init = {}) => el.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, ...init }));
const bubbleText = document => document.querySelector('.story-bubble .en')?.textContent;
async function turnTo(window, document, page) {
  await window.go(page, 1);
  await vi.waitFor(() => expect(document.getElementById('pageno').textContent).toBe(`PAGE ${page + 1} OF 8`));
}
// Finds the page's star, which hands the chip over to the page's mission.
async function findStar(window, document, tag) {
  await vi.waitFor(() => expect(popFor(document, tag).classList.contains('down')).toBe(false));
  document.getElementById('quest').click();
  tap(window, popFor(document, tag));
  await vi.waitFor(() => expect(document.getElementById('quest').className).toBe('quest-done'));
}

describe('storybook scenes', () => {
  it('gives each pop-up its own art layer that moves to match what it is', async () => {
    const { document } = loadBook('otto-and-the-lantern-boat');
    await openBook(document);
    const idle = tag => popFor(document, tag).querySelector(':scope > .pop-move > .pop-art').className;
    expect(idle('reeds')).toContain('idle-sway');
    expect(idle('otter')).toContain('idle-breathe');
    expect(idle('boat')).toContain('idle-rock');
    // The label travels with the object but stays outside the idle-motion layer.
    expect(popFor(document, 'boat').querySelector(':scope > .pop-move > .tag')).not.toBeNull();
    expect(popFor(document, 'boat').querySelector('.pop-art svg')).not.toBeNull();
  });

  it('lights the next arrow once a page without a mission has its star, and clears it on the next page', async () => {
    // Milo's crash page has no mission, so the star alone finishes it.
    const { window, document } = loadBook('milo-and-the-little-storm');
    await openBook(document);
    await turnTo(window, document, 1);
    const next = document.getElementById('next');
    expect(next.classList.contains('nudge')).toBe(false);
    await vi.waitFor(() => expect(popFor(document, 'ruby').classList.contains('down')).toBe(false));
    document.getElementById('quest').click();
    expect(document.getElementById('quest').className).toBe('quest-active');
    tap(window, popFor(document, 'prince'));
    expect(next.classList.contains('nudge')).toBe(false);
    tap(window, popFor(document, 'ruby'));
    await vi.waitFor(() => expect(next.classList.contains('nudge')).toBe(true));
    expect(document.getElementById('mission').hidden).toBe(true);
    next.click();
    await vi.waitFor(() => expect(document.getElementById('pageno').textContent).toBe('PAGE 3 OF 8'));
    expect(next.classList.contains('nudge')).toBe(false);
  });

  it('ends with the find-it words, marking the ones found, and reads one when tapped', async () => {
    const { window, document, nativeSpeak } = loadBook('otto-and-the-lantern-boat');
    await openBook(document);
    document.getElementById('quest').click();
    popFor(document, 'boat').dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
    await window.go(8, 1);
    expect(document.getElementById('endOv').classList.contains('hide')).toBe(false);
    const chips = [...document.querySelectorAll('.end-word')];
    expect(chips.map(chip => chip.querySelector('b').textContent)).toEqual(STORYBOOK_QUESTS['otto-and-the-lantern-boat']);
    expect(chips.filter(chip => chip.classList.contains('found')).map(chip => chip.querySelector('b').textContent)).toEqual(['boat']);
    nativeSpeak.mockClear();
    chips[1].click();
    expect(nativeSpeak.mock.calls.at(-1)[0].text).toBe('lantern');
  });

  it('lists a repeated find-it word once', async () => {
    const { window, document } = loadBook('dori-and-the-echo-in-the-mist');
    await openBook(document);
    await window.go(8, 1);
    const words = [...document.querySelectorAll('.end-word b')].map(word => word.textContent);
    expect(words).toEqual([...new Set(STORYBOOK_QUESTS['dori-and-the-echo-in-the-mist'])]);
  });
});

describe('storybook story acts', () => {
  it('plays a new beat of the story on each tap, with a bubble and a spoken line', async () => {
    const { window, document, nativeSpeak } = loadBook('otto-and-the-lantern-boat');
    await openBook(document);
    await turnTo(window, document, 2);
    const duck = popFor(document, 'duck');
    expect(duck.classList.contains('has-act')).toBe(true);
    tap(window, duck);
    expect(bubbleText(document)).toBe("I can't find my mom!");
    expect(nativeSpeak.mock.calls.at(-1)[0].text).toBe("I can't find my mom!");
    expect(duck.classList.contains('played')).toBe(true);
    tap(window, duck);
    expect(bubbleText(document)).toBe('Waaah!');
    tap(window, duck);
    expect(bubbleText(document)).toBe("I can't find my mom!");
    tap(window, popFor(document, 'otter'));
    expect(bubbleText(document)).toBe('Who is crying?');
  });

  it('starts a page in its story state and lets the reader change it', async () => {
    const { window, document } = loadBook('otto-and-the-lantern-boat');
    await openBook(document);
    await turnTo(window, document, 1);
    const lantern = popFor(document, 'lantern'), book = document.getElementById('book');
    expect(lantern.classList.contains('st-off')).toBe(true);
    expect(book.classList.contains('scene-dusk')).toBe(true);
    tap(window, lantern);
    expect(lantern.classList.contains('st-lit')).toBe(true);
    expect(book.classList.contains('scene-glow')).toBe(true);
    // The next page starts from its own atmosphere.
    await turnTo(window, document, 2);
    expect(book.classList.contains('scene-glow')).toBe(false);
  });

  it('keeps the word card on the label, and the find-it answer during a challenge', async () => {
    const { window, document } = loadBook('otto-and-the-lantern-boat');
    await openBook(document);
    const otter = popFor(document, 'otter');
    tap(window, otter.querySelector('.tag'));
    expect(document.getElementById('vocab').classList.contains('show')).toBe(true);
    expect(otter.classList.contains('played')).toBe(false);
    document.getElementById('quest').click();
    tap(window, otter);
    expect(otter.classList.contains('played')).toBe(false);
    expect(bubbleText(document)).toBeUndefined();
    expect(document.body.classList.contains('quest-hint')).toBe(true);
  });

  it('lets the narration cue an object once, without a bubble, when its word is read', async () => {
    const { window, document } = loadBook('pip-and-the-lost-star');
    await openBook(document);
    await turnTo(window, document, 7);
    const home = popFor(document, 'home');
    await vi.waitFor(() => expect(home.classList.contains('down')).toBe(false));
    window.eval('playing=true');
    window.hl(window.eval('tokens.find(t=>t.w==="home").i'));
    window.eval('playing=false');
    expect(home.classList.contains('st-lit')).toBe(true);
    expect(home.dataset.cued).toBe('1');
    expect(home.classList.contains('played')).toBe(false);
    expect(bubbleText(document)).toBeUndefined();
  });

  it('leaves the page mission to the reader when the narration names its object', async () => {
    const { window, document } = loadBook('otto-and-the-lantern-boat');
    await openBook(document);
    await turnTo(window, document, 1);
    const lantern = popFor(document, 'lantern');
    await vi.waitFor(() => expect(lantern.classList.contains('down')).toBe(false));
    window.eval('playing=true');
    window.hl(window.eval('tokens.find(t=>t.w==="lantern").i'));
    window.eval('playing=false');
    expect(lantern.dataset.cued).toBe('1');
    expect(lantern.classList.contains('st-off')).toBe(true);
  });
});

describe('storybook missions', () => {
  const rect = (left, top, width = 100, height = 100) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} });
  const sent = window => {
    const messages = [];
    window.addEventListener('message', event => messages.push(event.data));
    return messages;
  };
  const chip = document => document.getElementById('mission');
  function clock(window) {
    const time = { now: 0 };
    Object.defineProperty(window.performance, 'now', { configurable: true, value: () => time.now });
    return time;
  }
  const press = (window, el, time, ms) => { tap(window, el); time.now += ms; window.dispatchEvent(new window.MouseEvent('pointerup', {})); };

  it('hands over from the find-it star to a counting mission and saves the medal', async () => {
    const { window, document } = loadBook('otto-and-the-lantern-boat');
    const messages = sent(window);
    await openBook(document);
    await turnTo(window, document, 4);
    expect(chip(document).hidden).toBe(true);
    await findStar(window, document, 'fish');
    expect(chip(document).hidden).toBe(false);
    expect(document.body.classList.contains('mission-on')).toBe(true);
    chip(document).click();
    expect(chip(document).className).toBe('mission-active type-count');
    expect(chip(document).textContent).toContain('Count the fish!');
    const fish = popFor(document, 'fish');
    tap(window, fish);
    expect(bubbleText(document)).toBe('One!');
    expect(chip(document).textContent).toContain('1/3');
    tap(window, fish);
    tap(window, fish);
    expect(bubbleText(document)).toBe('Three!');
    await vi.waitFor(() => expect(chip(document).className).toBe('mission-done type-count'));
    await vi.waitFor(() => expect(bubbleText(document)).toBe('Three silver fish!'));
    await vi.waitFor(() => expect(messages).toContainEqual({ type: 'pip:mission', page: 4 }));
    await vi.waitFor(() => expect(document.getElementById('next').classList.contains('nudge')).toBe(true), { timeout: 2500 });
  });

  it('lets the reader drag the duckling into the boat, and springs it back after a miss', async () => {
    const { window, document } = loadBook('otto-and-the-lantern-boat');
    await openBook(document);
    await turnTo(window, document, 3);
    await findStar(window, document, 'frog');
    chip(document).click();
    expect(chip(document).className).toBe('mission-active type-drag');
    const duck = popFor(document, 'duck'), boat = popFor(document, 'boat'), layer = duck.querySelector('.pop-move');
    let duckAt = rect(400, 300);
    duck.querySelector('.pop-art').getBoundingClientRect = () => duckAt;
    boat.querySelector('.pop-art').getBoundingClientRect = () => rect(40, 300, 220, 110);
    // Dropped in open water: it springs back and the mission waits.
    tap(window, duck, { clientX: 450, clientY: 350 });
    window.dispatchEvent(new window.MouseEvent('pointermove', { clientX: 380, clientY: 330 }));
    expect(layer.style.transform).toMatch(/^translate\(/);
    window.dispatchEvent(new window.MouseEvent('pointerup', { clientX: 380, clientY: 330 }));
    expect(layer.style.transform).toBe('');
    expect(chip(document).className).toBe('mission-active type-drag');
    // Dropped on the boat: it settles there.
    tap(window, duck, { clientX: 450, clientY: 350 });
    window.dispatchEvent(new window.MouseEvent('pointermove', { clientX: 150, clientY: 340 }));
    duckAt = rect(110, 300);
    window.dispatchEvent(new window.MouseEvent('pointerup', { clientX: 150, clientY: 340 }));
    expect(duck.dataset.at).toBe('boat');
    expect(layer.style.transform).toMatch(/^translate\(/);
    expect(chip(document).className).toBe('mission-done type-drag');
    await vi.waitFor(() => expect(bubbleText(document)).toBe('Hop in!'));
  });

  it('counts only long enough breaths in the breathing mission', async () => {
    const { window, document } = loadBook('milo-and-the-little-storm');
    await openBook(document);
    await turnTo(window, document, 4);
    await findStar(window, document, 'breathe');
    chip(document).click();
    const time = clock(window), cloud = popFor(document, 'breathe');
    press(window, cloud, time, 300);
    expect(chip(document).textContent).toContain('0/3');
    press(window, cloud, time, 1600);
    expect(chip(document).textContent).toContain('1/3');
    expect(bubbleText(document)).toBe('In... and out.');
    press(window, cloud, time, 1600);
    press(window, cloud, time, 1600);
    expect(bubbleText(document)).toBe('My hands begin to open.');
    await vi.waitFor(() => expect(chip(document).className).toBe('mission-done type-hold'), { timeout: 2500 });
  });

  it('listens for one long and two short presses in Dori\'s call', async () => {
    const { window, document } = loadBook('dori-and-the-echo-in-the-mist');
    await openBook(document);
    await turnTo(window, document, 5);
    await findStar(window, document, 'signal');
    chip(document).click();
    expect(chip(document).className).toBe('mission-active type-rhythm');
    const time = clock(window), dori = popFor(document, 'triceratops'), lit = () => chip(document).querySelectorAll('.m-progress i.on').length;
    press(window, dori, time, 150); // the call starts with a long one
    expect(lit()).toBe(0);
    press(window, dori, time, 900);
    expect(lit()).toBe(1);
    press(window, dori, time, 150);
    expect(lit()).toBe(2);
    press(window, dori, time, 150);
    expect(chip(document).className).toBe('mission-done type-rhythm');
  });
});
