import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Skybook, { battleFor, normalizeSave } from './Skybook.jsx';
import { DAXING, GUANGZONG, ZHUO } from './data/scenarios.js';
import { createBattle, findUnit } from './engine/battle.js';

afterEach(() => { cleanup(); localStorage.removeItem('eg_skybook_save'); localStorage.removeItem('eg_skybook_slots'); });

it('never reads the Chinese story or camp aloud', async () => {
  // An old save may still carry the narration setting: it no longer does anything.
  localStorage.setItem('eg_skybook_save', JSON.stringify({ step: 2, settings: { music: false, narration: true, sfx: false } }));
  const speak = vi.fn(), stopSpeech = vi.fn();
  render(<Skybook deps={{ speak, stopSpeech }}/>);
  fireEvent.click(screen.getByRole('button', { name: /繼續征途/ }));
  const story = document.querySelector('.sb-story');
  fireEvent.click(story);
  fireEvent.click(story);
  expect(screen.queryByRole('button', { name: '朗讀中文' })).toBeNull();
  expect(screen.queryByRole('button', { name: /自動朗讀/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /跳過劇情/ }));
  await waitFor(() => expect(screen.getByText(/三題全對/)).toBeTruthy());
  await new Promise(resolve => setTimeout(resolve, 200));
  expect(screen.queryByRole('button', { name: '朗讀中文' })).toBeNull();
  expect(speak.mock.calls.filter(([, lang]) => lang === 'zh-TW')).toEqual([]);
  expect(stopSpeech).toHaveBeenCalled();
});

it('recalculates legacy suspended stats for both armies and keeps the position and resources', () => {
  const suspended = createBattle(ZHUO, { difficulty: 'hard', seed: 10 });
  const guanyu = findUnit(suspended, 'guanyu');
  const raider = findUnit(suspended, 'leihu');
  const expectedPlayer = guanyu.stats, expectedEnemy = raider.stats;
  guanyu.stats = { ...guanyu.stats, atk: 28, def: 15 };
  raider.stats = { ...raider.stats, atk: 22, def: 16 };
  Object.assign(guanyu, { hp: 9, exp: 73, equip: 'mirror', acted: true, x: 7, y: 6 });
  findUnit(suspended, 'hero').sp = 2;
  const resumed = battleFor({ suspended }, 'zhuo');
  expect(findUnit(resumed, 'guanyu')).toEqual({ ...guanyu, stats: expectedPlayer });
  expect(findUnit(resumed, 'leihu').stats).toEqual(expectedEnemy);
  expect(findUnit(resumed, 'hero').sp).toBe(2);
  expect(battleFor({ suspended: resumed }, 'zhuo')).toEqual(resumed);
  expect(guanyu.stats.atk).toBe(28);
});

it('marks every battle’s treasure on easy, and hands an older save’s guests over to the computer', () => {
  const save = { difficulty: 'easy', roster: {}, items: {}, treasures: [], briefing: {} };
  expect(battleFor(save, 'daxing', { resume: false }).marks.treasure).toBe(true);
  expect(battleFor({ ...save, difficulty: 'normal' }, 'daxing', { resume: false }).marks.treasure).toBeFalsy();
  const suspended = createBattle(GUANGZONG, { seed: 4 });
  for (const unit of suspended.units.filter(other => other.side === 'player')) { delete unit.ally; unit.ai = null; }
  const resumed = battleFor({ suspended }, 'guangzong');
  expect(findUnit(resumed, 'dongzhuo')).toMatchObject({ ally: true, ai: { type: 'charge' } });
  expect(findUnit(resumed, 'liubei').ally).toBeUndefined();
});

const QUIET = { music: false, narration: false, sfx: false, voice: false, cinema: false };
const slotsSaved = () => JSON.parse(localStorage.getItem('eg_skybook_slots'));

it('saves a story scene to a slot, asking before it overwrites one', async () => {
  localStorage.setItem('eg_skybook_save', JSON.stringify({ step: 2, difficulty: 'hard', settings: QUIET }));
  render(<Skybook/>);
  fireEvent.click(screen.getByRole('button', { name: /繼續征途/ }));
  fireEvent.click(await screen.findByRole('button', { name: '存檔' }));
  fireEvent.click(screen.getByRole('button', { name: /存檔 2/ }));
  expect(screen.getByRole('status').textContent).toContain('已存入存檔 2');
  const [first, second] = slotsSaved();
  expect(first).toBeNull();
  expect(second.data).toMatchObject({ step: 2, difficulty: 'hard' });
  expect(second.data.settings).toBeUndefined();
  expect(screen.getByRole('button', { name: /存檔 2/ }).textContent).toContain('序章・桃園之誓');

  // A used slot asks first.
  fireEvent.click(screen.getByRole('button', { name: /存檔 2/ }));
  expect(screen.getByText(/要覆蓋存檔 2 嗎/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '覆蓋' }));
  expect(slotsSaved()[1].at).toBeGreaterThanOrEqual(second.at);
});

it('saves the battle in progress from the war tent and loads it back from the title', async () => {
  const suspended = createBattle(DAXING, { difficulty: 'easy', seed: 3 });
  Object.assign(suspended, { turn: 4, undo: Infinity });
  Object.assign(findUnit(suspended, 'guanyu'), { x: 5, y: 5, hp: 11 });
  localStorage.setItem('eg_skybook_save', JSON.stringify({ step: 6, difficulty: 'easy', suspended, settings: QUIET }));
  const { unmount } = render(<Skybook/>);
  fireEvent.click(screen.getByRole('button', { name: /繼續征途/ }));
  await waitFor(() => expect(screen.getByRole('button', { name: '結束回合' }).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: '選單' }));
  fireEvent.click(screen.getByRole('button', { name: '存檔' }));
  fireEvent.click(screen.getByRole('button', { name: /存檔 1/ }));
  const slot = slotsSaved()[0];
  expect(slot.data.step).toBe(6);
  expect(slot.data.suspended).toMatchObject({ id: 'daxing', turn: 4 });
  expect(findUnit(slot.data.suspended, 'guanyu')).toMatchObject({ x: 5, y: 5, hp: 11 });
  unmount();

  // Play on somewhere else, then read the slot back from the title.
  localStorage.setItem('eg_skybook_save', JSON.stringify({ step: 0, settings: QUIET }));
  render(<Skybook/>);
  fireEvent.click(screen.getByRole('button', { name: '讀取進度' }));
  expect(screen.queryByRole('tab')).toBeNull();
  const row = screen.getByRole('button', { name: /存檔 1/ });
  expect(row.textContent).toContain('第 4 回合');
  expect(screen.getByRole('button', { name: /存檔 2/ }).disabled).toBe(true);
  fireEvent.click(row);
  fireEvent.click(screen.getByRole('button', { name: '讀取' }));
  await waitFor(() => expect(screen.getByRole('button', { name: '結束回合' }).disabled).toBe(false));
  expect(document.querySelector('.sb-turn, .sb-hud')?.textContent).toContain('第 4');
  const resumed = JSON.parse(localStorage.getItem('eg_skybook_save'));
  expect(resumed).toMatchObject({ step: 6, difficulty: 'easy' });
  expect(resumed.settings).toMatchObject(QUIET);
});

it('offers the same battle one difficulty lower after a defeat, and lets the title change it back', async () => {
  // Liu Bei, worn down beside an awake Lei Hu, with every order given: ending the turn loses.
  const suspended = createBattle(ZHUO, { difficulty: 'normal', seed: 3 });
  suspended.turn = 5;
  for (const unit of suspended.units.filter(other => other.side === 'player')) unit.acted = true;
  Object.assign(findUnit(suspended, 'liubei'), { x: 4, y: 1, hp: 1 });
  localStorage.setItem('eg_skybook_save', JSON.stringify({ step: 1, difficulty: 'normal', suspended, settings: { ...QUIET, speed: 3 } }));
  render(<Skybook/>);
  fireEvent.click(screen.getByRole('button', { name: /繼續征途/ }));
  await waitFor(() => expect(screen.getByRole('button', { name: '結束回合' }).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: '結束回合' }));
  const easier = await screen.findByRole('button', { name: '改用「初陣」再挑戰' }, { timeout: 15000 });
  expect(screen.getByRole('button', { name: '重新挑戰' })).toBeTruthy();
  fireEvent.click(easier);
  // The battle starts over from its first turn, opening words and all.
  await waitFor(() => expect(document.querySelector('.sb-turn, .sb-hud')?.textContent).toContain('第 1'));
  expect(JSON.parse(localStorage.getItem('eg_skybook_save')).difficulty).toBe('easy');
  cleanup();

  // From the title's settings, back up to the standard difficulty for the next battle.
  render(<Skybook/>);
  fireEvent.click(screen.getByRole('button', { name: '設定' }));
  const pick = screen.getByRole('group', { name: '難度' });
  expect(pick.querySelector('[aria-pressed=true]').textContent).toBe('初陣');
  fireEvent.click(within(pick).getByRole('button', { name: '標準' }));
  expect(JSON.parse(localStorage.getItem('eg_skybook_save')).difficulty).toBe('normal');
}, 30000);

it('arms the units of a battle saved before weapons and armour', () => {
  const suspended = createBattle(DAXING, { seed: 5 });
  for (const unit of suspended.units) { unit.weapon = ['liubei', 'guanyu', 'zhangfei'].includes(unit.id) ? { liubei: 'twinSwords', guanyu: 'qinglong', zhangfei: 'serpent' }[unit.id] : null; delete unit.armor; }
  const resumed = battleFor({ step: 6, suspended, roster: {}, armory: {} }, 'daxing');
  expect(findUnit(resumed, 'guanyu')).toMatchObject({ weapon: { item: 'qinglong' }, armor: { item: 'leather' } });
  expect(findUnit(resumed, 'jianyong').weapon.item).toBe('huntBow');
  expect(findUnit(resumed, 'cheng').armor.item).toBe('ironMail');
});

it('puts the forged weapons in the brothers’ hands and lets the briefing hand out seized gear', async () => {
  localStorage.setItem('eg_skybook_save', JSON.stringify({
    step: 4, settings: QUIET, roster: { zhangfei: { lv: 6, weapon: 'zhuo:bigSaber' }, jianyong: { lv: 3 }, liubei: { lv: 4 }, guanyu: { lv: 6 }, hero: { lv: 3 } },
    armory: { 'zhuo:bigSaber': { item: 'bigSaber', lv: 1, exp: 0 } },
  }));
  render(<Skybook/>);
  fireEvent.click(screen.getByRole('button', { name: /繼續征途/ }));
  fireEvent.click(await screen.findByRole('button', { name: /跳過劇情/ }));
  const fei = await screen.findByRole('combobox', { name: '張飛的武器' });
  const saved = () => JSON.parse(localStorage.getItem('eg_skybook_save'));
  expect(saved().step).toBe(5);
  expect(saved().roster.zhangfei.weapon).toBeNull();
  expect(fei.value).toBe('serpent');
  fireEvent.change(fei, { target: { value: 'zhuo:bigSaber' } });
  expect(saved().roster.zhangfei.weapon).toBe('zhuo:bigSaber');
  expect(screen.getByRole('combobox', { name: '張飛的武器' }).value).toBe('zhuo:bigSaber');
  // Back to the serpent spear, and the idle saber melted down into it.
  fireEvent.change(screen.getByRole('combobox', { name: '張飛的武器' }), { target: { value: 'serpent' } });
  const melt = screen.getByRole('button', { name: '熔鑄大環刀' });
  expect(melt.disabled).toBe(true);
  fireEvent.change(screen.getByRole('combobox', { name: '熔鑄大環刀給誰' }), { target: { value: 'zhangfei' } });
  fireEvent.click(melt);
  expect(saved().armory['zhuo:bigSaber']).toBeUndefined();
  expect(saved().armory.serpent).toMatchObject({ item: 'serpent', exp: 12 });
  expect(screen.queryByRole('button', { name: '熔鑄大環刀' })).toBeNull();
});

it('hands an old save’s village archer over to Jian Yong and sends the rest home', () => {
  const suspended = createBattle(DAXING, { seed: 5 });
  const archer = findUnit(suspended, 'jianyong');
  Object.assign(archer, { id: 'militia_archer', tag: 'militia_archer', name: '鄉勇弓手', trait: null, weapon: { ...archer.weapon, uid: 'militia_archer:weapon' } });
  suspended.units.push({ ...archer, uid: 'u99', id: 'militia', tag: 'militia', name: '鄉勇', x: 0, y: 0 });
  suspended.stats.retreated = ['militia', 'militia_archer'];
  const save = normalizeSave({
    step: 6, suspended,
    roster: { militia: { lv: 4, exp: 10 }, militia_archer: { lv: 5, exp: 20, weapon: 'qingzhou:hornBow', armor: 'militia_archer:armor' }, han_archer: { lv: 7 }, liubei: { lv: 6 } },
    armory: { 'militia:weapon': { item: 'saber', lv: 2, exp: 0 }, 'militia_archer:armor': { item: 'clothRobe', lv: 3, exp: 4 }, 'qingzhou:hornBow': { item: 'hornBow', lv: 2, exp: 1 }, 'han_archer:weapon': { item: 'huntBow', lv: 2, exp: 0 } },
  });
  expect(Object.keys(save.roster).sort()).toEqual(['jianyong', 'liubei']);
  expect(save.roster.jianyong).toEqual({ lv: 5, exp: 20, weapon: 'qingzhou:hornBow', armor: 'jianyong:armor' });
  expect(Object.keys(save.armory).sort()).toEqual(['jianyong:armor', 'qingzhou:hornBow']);
  expect(save.suspended.units.some(unit => unit.id === 'militia' || unit.id === 'militia_archer')).toBe(false);
  expect(findUnit(save.suspended, 'jianyong')).toMatchObject({ name: '簡雍', trait: 'eloquence', weapon: { uid: 'jianyong:weapon' } });
  expect(save.suspended.stats.retreated).toEqual(['jianyong']);
  const resumed = battleFor(save, 'daxing');
  expect(findUnit(resumed, 'jianyong').stats).toBeTruthy();
  expect(normalizeSave(save)).toEqual(save);
});
