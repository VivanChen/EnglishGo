import { describe, expect, it } from 'vitest';
import { ENEMIES, WAVE_COUNT, enemyHp, freshEnemies, waveDuration } from '../data/enemies.js';
import { HEROES, HERO_IDS, heroUnlocked } from '../data/heroes.js';
import { ITEMS, ITEM_IDS } from '../data/items.js';
import { STATS } from '../data/stats.js';
import { WEAPONS, WEAPON_IDS } from '../data/weapons.js';
import { armorFactor, computeStats, rerollCost, tierOdds, xpForLevel } from './build.js';
import { botBetweenWaves, playRun, playWave } from './bot.js';
import { addWeapon, combinePartner, newRun, runReducer } from './run.js';
import { ARENA, SPLAT_LIFE, STEP, castSpecial, createWorld, stepWorld } from './sim.js';
import { TWIST_IDS, hasTwist, twistPlan } from '../data/twists.js';
import { camera } from '../render/draw.js';

const start = (options = {}) => newRun({ seed: 1234, hero: 'sketch', difficulty: 'normal', ...options });

// Plays wave 1 with the autopilot and moves the run to the shop.
function toShop(run = start()) {
  const world = playWave(run);
  let next = runReducer(run, { type: 'WAVE_DONE', result: world.result });
  while (next.phase === 'levelup') next = runReducer(next, { type: 'PICK_LEVEL', index: 0 });
  while (next.phase === 'crate') { next = runReducer(next, { type: 'OPEN_CRATE', ok: null }); next = runReducer(next, { type: 'TAKE_CRATE' }); }
  return next;
}

describe('Doodle Brawl data', () => {
  it('describes every weapon, item, hero and monster completely', () => {
    WEAPON_IDS.forEach(id => {
      const def = WEAPONS[id];
      expect(def.en && def.zh && def.text, id).toBeTruthy();
      ['dmg', 'cd', 'range'].forEach(key => expect(def[key], `${id}.${key}`).toHaveLength(4));
    });
    ITEM_IDS.forEach(id => {
      const item = ITEMS[id];
      expect(item.en && item.zh, id).toBeTruthy();
      expect(item.tier).toBeGreaterThanOrEqual(0);
      Object.keys(item.stats).forEach(stat => expect(STATS[stat], `${id}: ${stat}`).toBeDefined());
      expect(Object.keys(item.stats).length || item.effect, id).toBeTruthy();
    });
    HERO_IDS.forEach(id => expect(WEAPONS[HEROES[id].weapon], id).toBeDefined());
    Object.values(ENEMIES).forEach(def => expect(def.hp).toHaveLength(2));
  });

  it('unlocks heroes from records', () => {
    expect(heroUnlocked('sketch', {})).toBe(true);
    expect(heroUnlocked('zip', { bestWave: 5 })).toBe(false);
    expect(heroUnlocked('zip', { bestWave: 6 })).toBe(true);
    expect(heroUnlocked('lucky', { wins: 1 })).toBe(true);
  });

  it('introduces each new monster once, in the wave it first appears', () => {
    expect(freshEnemies(1)).toEqual(['scribble']);
    expect(freshEnemies(3)).toEqual(['dash']);
    expect(freshEnemies(6)).toEqual(['grumble']);
    expect(freshEnemies(7)).toEqual([]);
    expect(freshEnemies(WAVE_COUNT)).toEqual(['king']);
    Object.entries(ENEMIES).filter(([id]) => id !== 'mini').forEach(([id, def]) => expect(def.tip, id).toBeTruthy());
  });

  it('makes later waves longer and monsters tougher, with a boss at the end', () => {
    expect(waveDuration(1)).toBe(20);
    expect(waveDuration(WAVE_COUNT - 1)).toBe(50);
    expect(waveDuration(WAVE_COUNT)).toBe(Infinity);
    expect(enemyHp('scribble', 10, { hp: 1 })).toBeGreaterThan(enemyHp('scribble', 2, { hp: 1 }) * 4);
    expect(enemyHp('scribble', 5, { hp: 0.62 })).toBeLessThan(enemyHp('scribble', 5, { hp: 1 }));
  });
});

describe('build rules', () => {
  it('adds hero, item and level-up stats', () => {
    const run = { ...start({ hero: 'brick' }), items: { snack: 2, helmet: 1 }, bonus: { damage: 5 }, level: 3 };
    const stats = computeStats(run);
    expect(stats.maxHp).toBe(15 + 8 + 6 + 3);
    expect(stats.armor).toBe(2 + 2);
    expect(stats.speed).toBe(-8 - 3);
    expect(stats.damage).toBe(5);
    expect(stats.melee).toBe(20);
  });

  it('turns armor into damage reduction and negative armor into extra damage', () => {
    expect(armorFactor(0)).toBe(1);
    expect(armorFactor(12)).toBeCloseTo(0.5);
    expect(armorFactor(-6)).toBeGreaterThan(1);
  });

  it('offers better tiers later in the run and with luck', () => {
    const early = tierOdds(1), late = tierOdds(11), lucky = tierOdds(11, 50);
    early.concat(late, lucky).forEach(p => expect(p).toBeGreaterThanOrEqual(0));
    expect(early.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(early[3]).toBe(0);
    expect(late[3]).toBeGreaterThan(0);
    expect(lucky[2] + lucky[3]).toBeGreaterThan(late[2] + late[3]);
    expect(xpForLevel(1)).toBeGreaterThan(xpForLevel(0));
  });
});

describe('the arena', () => {
  it('builds a world from the run with full health and the starting weapon', () => {
    const world = createWorld(start({ hero: 'brick' }));
    expect(world.player.hp).toBe(world.player.maxHp);
    expect(world.weapons.map(w => w.id)).toEqual(['ruler']);
    expect(world.duration).toBe(20);
  });

  it('auto-attacks, collects stars and clears the first wave', () => {
    const world = playWave(start());
    expect(world.done).toBe(true);
    expect(world.result.outcome).toBe('cleared');
    expect(world.result.kills).toBeGreaterThan(8);
    expect(world.result.stars).toBeGreaterThan(8);
    expect(world.time).toBeGreaterThanOrEqual(20);
    expect(world.enemies).toHaveLength(0);
  });

  it('replays a wave exactly from the same seed', () => {
    const a = playWave(start()), b = playWave(start());
    expect(a.result).toEqual(b.result);
  });

  it('knocks the hero out when it stands still in a late wave with a starter build', () => {
    const world = playWave({ ...start(), wave: 8 }, { idle: true });
    expect(world.result.outcome).toBe('dead');
    expect(world.player.hp).toBe(0);
  });

  it('hurts the hero on contact, but not again while it is flashing', () => {
    const world = createWorld(start());
    world.enemies.push({ ...createWorld(start()).player, id: 99, type: 'scribble', r: 17, hp: 50, maxHp: 50, speed: 0, dmg: 3, state: 'walk', t: 0, cd: 1, kx: 0, ky: 0, flash: 0, slowT: 0, slowK: 0, face: 1, wob: 0, born: 1, kiteCd: 0, x: world.player.x + 5, y: world.player.y });
    world.stats = { ...world.stats, dodge: 0 };
    stepWorld(world, {}, STEP);
    expect(world.player.hp).toBe(world.player.maxHp - 3);
    stepWorld(world, {}, STEP);
    expect(world.player.hp).toBe(world.player.maxHp - 3);
  });

  it('credits every point of damage to the weapon or item that dealt it', () => {
    const run = { ...start(), wave: 5, weapons: [{ id: 'pencil', tier: 1 }, { id: 'glue', tier: 1 }, { id: 'eraser', tier: 0 }], items: { robot: 1, kite: 1, firecracker: 2 }, bonus: { maxHp: 40 } };
    const { result } = playWave(run);
    expect(result.weaponDamage).toHaveLength(3);
    result.weaponDamage.forEach(value => expect(value).toBeGreaterThan(0));
    expect(result.itemDamage.robot).toBeGreaterThan(0);
    const total = result.weaponDamage.reduce((a, b) => a + b, 0) + Object.values(result.itemDamage).reduce((a, b) => a + b, 0);
    expect(total).toBe(result.damage);
  });

  it('points the Ink King’s charge warning at the hero, then holds it just before the dash', () => {
    const world = createWorld({ ...start(), wave: WAVE_COUNT });
    world.player.x = 300; world.player.y = 500;
    // Half health is phase two, whose second move is a charge.
    world.enemies.push({ ...createWorld(start()).player, id: 7, type: 'king', x: 900, y: 500, r: 62, hp: 10000, maxHp: 20000, speed: 0, dmg: 6, state: 'walk', t: 0, cd: 0, dirX: 0, dirY: 0, chain: 0, kx: 0, ky: 0, flash: 0, slowT: 0, slowK: 0, face: -1, wob: 0, born: 1, kiteCd: 0, phase: 2, spin: 0, volley: 0, plan: 0 });
    world.boss = world.enemies[0];
    world.bossSpawned = true;
    world.weapons = [];
    const boss = world.boss;
    stepWorld(world, {}, STEP);
    expect(boss).toMatchObject({ state: 'windup', next: 'charge' });
    expect(boss.dirX).toBeCloseTo(-1);
    // While winding up, the warning line follows the hero…
    world.player.y = 300;
    for (let i = 0; i < 10; i++) stepWorld(world, {}, STEP);
    expect(boss.dirY).toBeLessThan(-0.1);
    // …until just before the dash, when it holds still so a sidestep works.
    while (boss.t < 0.56) stepWorld(world, {}, STEP);
    const held = { x: boss.dirX, y: boss.dirY };
    world.player.y = 900;
    while (boss.state === 'windup') stepWorld(world, {}, STEP);
    expect(boss.state).toBe('dash');
    expect(boss.dirX).toBeCloseTo(held.x);
    expect(boss.dirY).toBeCloseTo(held.y);
  });

  it('fades ink splats away after a while', () => {
    const world = playWave(start());
    expect(world.fx.splats.every(splat => splat.age <= SPLAT_LIFE)).toBe(true);
    const fresh = createWorld(start());
    fresh.fx.splats.push({ x: 10, y: 10, r: 10, color: '#000', rot: 0, seed: 1, age: SPLAT_LIFE - 0.01 });
    stepWorld(fresh, {}, STEP * 3);
    expect(fresh.fx.splats).toHaveLength(0);
  });

  it('frames the hero below the HUD even at the top edge of the page', () => {
    const world = createWorld(start());
    world.player.y = world.player.r;
    const inset = 70;
    const cam = camera(world, { width: 390, height: 760, inset });
    expect(cam.toScreen(world.player.x, world.player.y - 40).y).toBeGreaterThan(inset);
    const wide = camera(world, { width: 1280, height: 720, inset });
    expect(wide.toScreen(world.player.x, world.player.y - 40).y).toBeGreaterThan(inset);
    expect(wide.toScreen(ARENA.w / 2, ARENA.h / 2).x).toBeCloseTo(640, -2);
    // At the bottom edge the hero stays above the buttons along the bottom.
    world.player.y = ARENA.h - world.player.r;
    const low = camera(world, { width: 390, height: 760, inset, insetBottom: 110 });
    expect(low.toScreen(world.player.x, world.player.y + 20).y).toBeLessThan(760 - 110);
  });

  it('ends the final wave when the Ink King falls', () => {
    const run = { ...start({ difficulty: 'easy' }), wave: WAVE_COUNT, weapons: [{ id: 'pencil', tier: 3 }, { id: 'pencil', tier: 3 }, { id: 'highlighter', tier: 3 }, { id: 'eraser', tier: 3 }, { id: 'crayon', tier: 3 }, { id: 'plane', tier: 3 }], items: { crown: 3, trophy: 3, backpack: 4, raincoat: 3 } };
    const world = createWorld(run);
    let boss = null;
    for (let i = 0; i < 60 * 240 && !world.done; i++) {
      stepWorld(world, {}, STEP);
      world.events.length = 0;
      boss ||= world.boss;
      world.player.hp = world.player.maxHp;
    }
    expect(boss?.type).toBe('king');
    expect(world.result.outcome).toBe('victory');
  });
});

// A plain monster for hand-built scenes.
const monster = (world, extra = {}) => ({
  id: world.nextId++, type: 'scribble', x: world.player.x + 100, y: world.player.y, r: 17, hp: 500, maxHp: 500, speed: 0, dmg: 2, state: 'walk', t: 0, cd: 5,
  dirX: 0, dirY: 0, chain: 0, kx: 0, ky: 0, flash: 0, slowT: 0, slowK: 0, face: 1, wob: 0, born: 1, kiteCd: 0, phase: 1, spin: 0, volley: 0, stunT: 0, boostCd: 0, scale: 1, ...extra,
});
// A wave with nothing spawning on its own, for testing one thing at a time.
const quiet = (run, options = {}) => {
  const world = createWorld(run, { twist: null, ...options });
  world.spawnAcc = -1e9;
  world.weapons = [];
  world.duration = 999;
  return world;
};

describe('wave twists', () => {
  it('plans a twist for most waves from the run seed, without back-to-back repeats', () => {
    const plan = twistPlan(4242);
    expect(twistPlan(4242)).toBe(plan);
    const waves = Object.keys(plan).map(Number);
    expect(waves).toEqual([3, 4, 5, 7, 8, 10, 11]);
    waves.forEach(wave => expect(hasTwist(wave)).toBe(true));
    expect(new Set(waves.slice(0, TWIST_IDS.length).map(wave => plan[wave])).size).toBe(TWIST_IDS.length);
    waves.slice(1).forEach((wave, i) => expect(plan[wave]).not.toBe(plan[waves[i]]));
    expect(createWorld({ ...start(), seed: 4242, wave: 4 }).twist).toBe(plan[4]);
    expect(createWorld({ ...start(), seed: 4242, wave: 6 }).twist).toBeNull();
  });

  it('Star Shower drops stars from the sky', () => {
    const world = quiet({ ...start(), wave: 4 }, { twist: 'stars' });
    for (let i = 0; i < 60 * 7; i++) stepWorld(world, {}, STEP);
    expect(world.pickups.filter(pk => pk.kind === 'star').length + world.stars).toBeGreaterThanOrEqual(3);
  });

  it('Big Blots makes monsters tougher and bigger, Ink Rush makes them faster', () => {
    const plain = createWorld({ ...start(), wave: 5 }, { twist: null });
    const giants = createWorld({ ...start(), wave: 5 }, { twist: 'giants' });
    const rush = createWorld({ ...start(), wave: 5 }, { twist: 'rush' });
    [plain, giants, rush].forEach(world => { world.rng = 99; });
    const make = world => { stepWorld(world, {}, STEP); world.telegraphs.push({ type: 'blot', x: 300, y: 300, t: 9, dur: 0 }); stepWorld(world, {}, STEP); return world.enemies.find(e => e.type === 'blot'); };
    const [a, b, c] = [make(plain), make(giants), make(rush)];
    expect(b.maxHp).toBeGreaterThan(a.maxHp * 1.7);
    expect(b.r).toBeGreaterThan(a.r);
    expect(c.speed).toBeGreaterThan(a.speed * 1.1);
  });

  it('a Star Thief runs off unless it is caught, and drops a mystery box when it is', () => {
    const world = quiet({ ...start(), wave: 4 });
    const thief = monster(world, { type: 'thief', hp: 30, maxHp: 30, speed: 150, x: world.player.x + 200 });
    world.enemies.push(thief);
    stepWorld(world, {}, STEP);
    expect(Math.hypot(thief.x - world.player.x, thief.y - world.player.y)).toBeGreaterThan(200);
    expect(world.player.hp).toBe(world.player.maxHp);
    for (let i = 0; i < 60 * 11 && world.enemies.length; i++) stepWorld(world, {}, STEP);
    expect(world.enemies).toHaveLength(0);
    expect(world.pickups.some(pk => pk.kind === 'crate')).toBe(false);

    const caught = quiet({ ...start(), wave: 4 });
    caught.enemies.push(monster(caught, { type: 'thief', hp: 1, maxHp: 30, x: caught.player.x + 60 }));
    caught.weapons = createWorld(start()).weapons;
    for (let i = 0; i < 60 && caught.enemies.length; i++) stepWorld(caught, {}, STEP);
    expect(caught.enemies).toHaveLength(0);
    expect(caught.pickups.some(pk => pk.kind === 'crate')).toBe(true);
  });

  it('an ink bottle bursts when the hero bumps it, blasting monsters but not the hero', () => {
    const world = quiet({ ...start(), wave: 5 });
    const p = world.player;
    world.props.push({ id: 900, kind: 'bottle', x: p.x + 30, y: p.y, r: 20, t: 0 });
    const near = monster(world, { x: p.x + 120, y: p.y });
    world.enemies.push(near);
    stepWorld(world, {}, STEP);
    expect(world.props).toHaveLength(0);
    expect(near.hp).toBeLessThan(500);
    expect(p.hp).toBe(p.maxHp);
    expect(world.itemDamage.bottle).toBeGreaterThan(0);
  });
});

describe('hero specials', () => {
  const charged = (hero, extra = {}) => {
    const world = quiet({ ...start({ hero }), wave: 5, ...extra });
    world.special = 1;
    return world;
  };

  it('needs a full charge, which builds up over time and from kills', () => {
    const world = quiet({ ...start(), wave: 3 });
    expect(castSpecial(world)).toBe(false);
    for (let i = 0; i < 60 * 10; i++) stepWorld(world, {}, STEP);
    expect(world.special).toBeGreaterThan(0.25);
    expect(world.special).toBeLessThan(1);
    for (let i = 0; i < 60 * 30; i++) stepWorld(world, {}, STEP);
    expect(world.special).toBe(1);
    stepWorld(world, { special: true }, STEP);
    expect(world.special).toBeLessThan(0.01);
    expect(world.casts).toBe(1);
  });

  it('Eraser Wave wipes the ink balls and hits monsters around Sketch', () => {
    const world = charged('sketch');
    world.foeShots.push({ x: 10, y: 10, vx: 0, vy: 0, r: 7, dmg: 3, life: 5 });
    const near = monster(world), far = monster(world, { x: world.player.x + 500 });
    world.enemies.push(near, far);
    stepWorld(world, { special: true }, STEP);
    expect(world.foeShots).toHaveLength(0);
    expect(near.hp).toBeLessThan(500);
    expect(far.hp).toBe(500);
  });

  it('Ground Pound stuns the monsters around Brick', () => {
    const world = charged('brick');
    const near = monster(world, { dmg: 5, x: world.player.x + 40 });
    world.enemies.push(near);
    stepWorld(world, { special: true }, STEP);
    expect(near.stunT).toBeGreaterThan(1);
    // Stunned monsters don't hurt, even when touching.
    near.x = world.player.x; near.y = world.player.y;
    world.player.shield = 0;
    stepWorld(world, {}, STEP);
    expect(world.player.hp).toBe(world.player.maxHp);
  });

  it('Turbo Dash speeds Zip up and shields it', () => {
    const world = charged('zip');
    const before = createWorld(start({ hero: 'zip' }));
    stepWorld(world, { special: true, x: 1 }, STEP);
    for (let i = 0; i < 30; i++) { stepWorld(world, { x: 1 }, STEP); stepWorld(before, { x: 1 }, STEP); }
    expect(world.player.x - ARENA.w / 2).toBeGreaterThan((before.player.x - ARENA.w / 2) * 1.4);
    expect(world.player.shield).toBeGreaterThan(2);
  });

  it('Lucky Stars pulls in the stars and doubles them for a while', () => {
    const world = charged('lucky');
    world.pickups.push({ kind: 'star', x: 50, y: 50, value: 1, vx: 0, vy: 0, t: 0, magnet: false, speed: 0 });
    world.enemies.push(monster(world));
    stepWorld(world, { special: true }, STEP);
    expect(world.golden).toBeGreaterThan(5);
    expect(world.pickups.every(pk => pk.magnet || pk.kind !== 'star')).toBe(true);
    expect(world.enemies[0].hp).toBeLessThan(500);
  });
});

describe('spelling', () => {
  const words = [{ w: 'cat', m: '貓' }, { w: 'dog', m: '狗' }];

  it('drops the next letter from defeated monsters and fills the special on the last one', () => {
    const world = quiet({ ...start(), wave: 3 }, { words: [...words, { w: 'x-ray', m: 'X 光' }] });
    expect(world.spell.words.map(word => word.w)).toEqual(['cat', 'dog']);
    world.weapons = createWorld(start()).weapons;
    world.player.shield = 999;
    const letters = [];
    for (let round = 0; round < 40 && world.spelled.length < 1; round++) {
      world.spell.cd = 0;
      world.enemies.push(monster(world, { hp: 1, maxHp: 1, x: world.player.x + 30 }));
      for (let i = 0; i < 60; i++) {
        stepWorld(world, {}, STEP);
        world.pickups.filter(pk => pk.kind === 'letter').forEach(pk => { if (!letters.includes(pk)) letters.push(pk); pk.x = world.player.x; pk.y = world.player.y; });
      }
    }
    // Letters come in order (a last one can be picked up the moment it drops).
    expect(letters.length).toBeGreaterThanOrEqual(2);
    expect('cat'.startsWith(letters.map(pk => pk.value).join(''))).toBe(true);
    expect(world.spelled).toEqual([{ w: 'cat', m: '貓' }]);
    expect(world.notices).toContainEqual({ type: 'word', w: 'cat', m: '貓' });
    expect(world.special).toBe(1);
    expect(world.spell).toMatchObject({ index: 1, got: 0 });
  });

  it('spells nothing without words, and lists spelled words in the run', () => {
    expect(createWorld(start()).spell).toBeNull();
    const run = runReducer(start(), { type: 'WAVE_DONE', result: { outcome: 'cleared', stars: 1, kills: 1, xp: 0, level: 0, levelsGained: 0, crates: 0, damage: 5, spelled: words } });
    expect(run.words).toEqual(words.map(word => ({ ...word, ok: true, wave: 1, spell: true })));
  });
});

describe('between waves', () => {
  it('turns a cleared wave into stars, level-ups and then the shop', () => {
    const run = start();
    const world = playWave(run);
    const next = runReducer(run, { type: 'WAVE_DONE', result: world.result });
    expect(next.stars).toBeGreaterThanOrEqual(world.result.stars);
    expect(next.kills).toBe(world.result.kills);
    if (world.result.levelsGained) {
      expect(next.phase).toBe('levelup');
      expect(next.levelOffer).toHaveLength(4);
      const choice = next.levelOffer[1];
      const picked = runReducer(next, { type: 'PICK_LEVEL', index: 1 });
      expect(picked.bonus[choice.stat]).toBe(choice.value);
      expect(picked.pendingLevels).toBe(next.pendingLevels - 1);
    }
    expect(toShop().phase).toBe('shop');
  });

  it('ends the run when the hero falls', () => {
    const next = runReducer(start(), { type: 'WAVE_DONE', result: { outcome: 'dead', stars: 3, kills: 4, xp: 1, level: 0, levelsGained: 0, crates: 0, damage: 50 }, at: 9 });
    expect(next.phase).toBe('defeat');
    expect(next.endedAt).toBe(9);
  });

  it('sells, locks and rerolls in the shop', () => {
    const shop = { ...toShop(), stars: 500 };
    expect(shop.shop.slots).toHaveLength(4);
    const bought = runReducer(shop, { type: 'BUY', slot: 0 });
    expect(bought.stars).toBe(500 - shop.shop.slots[0].price);
    expect(bought.shop.slots[0].sold).toBe(true);
    expect(runReducer(bought, { type: 'BUY', slot: 0 })).toBe(bought);

    const locked = runReducer(bought, { type: 'LOCK', slot: 1 });
    const rerolled = runReducer(locked, { type: 'REROLL_SHOP' });
    expect(rerolled.stars).toBe(locked.stars - rerollCost(locked.wave, 0));
    expect(rerolled.shop.slots[1].key).toBe(locked.shop.slots[1].key);
    expect(rerolled.shop.slots[2].key).not.toBe(locked.shop.slots[2].key);

    const poor = { ...locked, stars: 0 };
    expect(runReducer(poor, { type: 'REROLL_SHOP' })).toBe(poor);
    expect(runReducer(poor, { type: 'BUY', slot: 2 })).toBe(poor);

    const next = runReducer(rerolled, { type: 'NEXT_WAVE' });
    expect(next.phase).toBe('wave');
    expect(next.wave).toBe(2);
  });

  it('keeps a locked offer into the next shop', () => {
    const shop = runReducer(toShop(), { type: 'LOCK', slot: 3 });
    const kept = shop.shop.slots[3];
    let run = runReducer(shop, { type: 'NEXT_WAVE' });
    run = runReducer(run, { type: 'WAVE_DONE', result: { outcome: 'cleared', stars: 5, kills: 5, xp: run.xp, level: run.level, levelsGained: 0, crates: 0, damage: 10 } });
    expect(run.phase).toBe('shop');
    expect(run.shop.slots[3]).toMatchObject({ key: kept.key, id: kept.id, locked: true });
  });

  it('remembers what each weapon dealt last wave and totals the run', () => {
    const run = { ...start(), weapons: [{ id: 'pencil', tier: 0 }, { id: 'pencil', tier: 0 }, { id: 'ruler', tier: 0 }] };
    const result = { outcome: 'cleared', stars: 5, kills: 5, xp: 0, level: 0, levelsGained: 0, crates: 0, damage: 360, weaponDamage: [100, 60, 150], itemDamage: { robot: 50 } };
    let next = runReducer(run, { type: 'WAVE_DONE', result });
    while (next.phase === 'levelup') next = runReducer(next, { type: 'PICK_LEVEL', index: 0 });
    expect(next.weapons.map(w => w.dmg)).toEqual([100, 60, 150]);
    expect(next.damageBy).toEqual({ pencil: 160, ruler: 150, robot: 50 });
    expect(next.lastItemDamage).toEqual({ robot: 50 });
    expect(next.lastDamage).toBe(360);
    const combined = runReducer(next, { type: 'COMBINE', index: 0 });
    expect(combined.weapons).toEqual([{ id: 'pencil', tier: 1, dmg: 160 }, { id: 'ruler', tier: 0, dmg: 150 }]);
    // A report that doesn't match the weapons (an old save) leaves them alone.
    const odd = runReducer(run, { type: 'WAVE_DONE', result: { ...result, weaponDamage: [1] } });
    expect(odd.weapons).toEqual(run.weapons);
  });

  it('merges weapons: two of the same tier become the next tier', () => {
    const full = Array.from({ length: 6 }, (_, i) => ({ id: i ? 'ruler' : 'pencil', tier: 0 }));
    expect(addWeapon(full, { id: 'crayon', tier: 0 })).toBeNull();
    expect(addWeapon(full, { id: 'pencil', tier: 0 })[0]).toEqual({ id: 'pencil', tier: 1 });
    const run = { ...toShop(), weapons: [{ id: 'pencil', tier: 1 }, { id: 'ruler', tier: 0 }, { id: 'pencil', tier: 1 }] };
    expect(combinePartner(run.weapons, 0)).toBe(2);
    expect(combinePartner(run.weapons, 1)).toBe(-1);
    const merged = runReducer(run, { type: 'COMBINE', index: 0 });
    expect(merged.weapons).toEqual([{ id: 'pencil', tier: 2 }, { id: 'ruler', tier: 0 }]);
    const sold = runReducer(merged, { type: 'SELL', index: 1 });
    expect(sold.weapons).toEqual([{ id: 'pencil', tier: 2 }]);
    expect(sold.stars).toBeGreaterThan(merged.stars);
    expect(runReducer(sold, { type: 'SELL', index: 0 })).toBe(sold);
  });

  it('upgrades a crate when its word is answered and records the word', () => {
    const base = { ...toShop(), phase: 'crate', crates: 2, crate: null };
    const right = runReducer(base, { type: 'OPEN_CRATE', ok: true, word: { w: 'apple', m: '蘋果' } });
    expect(ITEMS[right.crate.item].tier).toBeGreaterThanOrEqual(1);
    expect(right.words.at(-1)).toMatchObject({ w: 'apple', ok: true });
    const taken = runReducer(right, { type: 'TAKE_CRATE' });
    expect(taken.items[right.crate.item]).toBe((base.items[right.crate.item] || 0) + 1);
    expect(taken.phase).toBe('crate');
    expect(taken.crates).toBe(1);
    const skipped = runReducer(taken, { type: 'OPEN_CRATE', ok: null });
    expect(skipped.words).toHaveLength(taken.words.length);
    const recycled = runReducer(skipped, { type: 'RECYCLE_CRATE' });
    expect(recycled.stars).toBeGreaterThan(skipped.stars);
    expect(recycled.phase).toBe('shop');
  });

  it('lets the autopilot shop and play on', () => {
    const shop = { ...toShop(), stars: 80 };
    const next = botBetweenWaves(shop);
    expect(next.phase).toBe('wave');
    expect(next.wave).toBe(2);
    expect(next.stars).toBeLessThan(80);
  });
});

describe('a whole run', () => {
  it('can be won on Chill by the autopilot', () => {
    const { run, waves } = playRun(newRun({ seed: 7919, hero: 'sketch', difficulty: 'easy' }));
    expect(waves).toHaveLength(WAVE_COUNT);
    expect(run.phase).toBe('victory');
    expect(run.kills).toBeGreaterThan(500);
  }, 30000);
});
