import { expect, it } from 'vitest';
import { battleFor } from './Skybook.jsx';
import { ZHUO } from './data/scenarios.js';
import { createBattle, findUnit } from './engine/battle.js';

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
