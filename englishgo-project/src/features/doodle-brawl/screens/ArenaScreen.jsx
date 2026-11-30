import { useEffect, useRef, useState } from 'react';
import { ELITE_WAVES, ENEMIES, WAVE_COUNT, freshEnemies } from '../data/enemies.js';
import { HEROES } from '../data/heroes.js';
import { TWISTS } from '../data/twists.js';
import { enemyArt, heroArt } from '../art.js';
import { xpForLevel } from '../engine/build.js';
import { STEP, createWorld, stepWorld, timeLeft } from '../engine/sim.js';
import { createRenderer } from '../render/draw.js';
import { play } from '../sound.js';
import { Art, StarIcon } from './parts.jsx';

const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
const STICK = 58;
const isTest = () => typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

function snapshot(world) {
  const p = world.player, boss = world.boss;
  return {
    hp: Math.ceil(p.hp), maxHp: p.maxHp, level: world.level, xp: world.xp, need: xpForLevel(world.level),
    stars: world.stars, crates: world.crates, time: timeLeft(world), phase: world.phase, outcome: world.outcome,
    boss: boss ? { hp: Math.max(0, Math.ceil(boss.hp)), maxHp: boss.maxHp } : null,
    special: world.special, ready: world.special >= 1,
    spell: spellState(world.spell),
  };
}

// The word being spelled: its letters, how many are collected, and its meaning.
function spellState(spell) {
  const word = spell && spell.words[spell.index];
  return word ? { w: word.w, m: word.m, got: spell.got } : null;
}

function waveTitle(wave) {
  if (wave >= WAVE_COUNT) return { en: 'Final Wave', zh: '墨水大王來了！打倒牠就贏了。' };
  if (ELITE_WAVES[wave]) return { en: `Wave ${wave}`, zh: '小心！這一波有精英怪。' };
  if (wave === 1) return { en: `Wave ${wave}`, zh: '撐到倒數結束，武器會自動攻擊！' };
  return { en: `Wave ${wave}`, zh: freshEnemies(wave).length ? '新的墨水怪出現了！撐到倒數結束！' : '撐到倒數結束！' };
}

export default function ArenaScreen({ run, paused, onPause, onDone, firstTime, words = [], onWord }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const barsRef = useRef(null);
  const hudRef = useRef(null);
  const bossRef = useRef(null);
  const specialRef = useRef(null);
  const inputRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef(new Set());
  const stickRef = useRef(null);
  const pausedRef = useRef(paused);
  const doneRef = useRef(onDone);
  const pauseRef = useRef(onPause);
  const worldRef = useRef(null);
  const castRef = useRef(false);
  const wordRef = useRef(onWord);
  pausedRef.current = paused;
  doneRef.current = onDone;
  pauseRef.current = onPause;
  wordRef.current = onWord;
  if (!worldRef.current) worldRef.current = createWorld(run, { words });
  const [hud, setHud] = useState(() => snapshot(worldRef.current));
  const [stick, setStick] = useState(null);
  const [intro, setIntro] = useState(true);
  const [hint, setHint] = useState(firstTime);
  const coarse = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  // Monsters met for the first time, and the wave's twist, get a longer intro.
  const fresh = freshEnemies(run.wave);
  const twist = worldRef.current.twist ? TWISTS[worldRef.current.twist] : null;
  const longIntro = fresh.length > 0 || Boolean(twist);
  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), longIntro ? 3600 : 2200);
    return () => window.clearTimeout(timer);
  }, [longIntro]);
  const hero = HEROES[run.hero] || HEROES.sketch;
  const cast = () => { if (!pausedRef.current) castRef.current = true; };
  useEffect(() => {
    if (!hint) return undefined;
    const timer = window.setTimeout(() => setHint(false), 7000);
    return () => window.clearTimeout(timer);
  }, [hint]);

  // The game loop: fixed simulation steps, one draw per frame, HUD at 10 fps.
  useEffect(() => {
    const world = worldRef.current;
    const canvas = canvasRef.current;
    const ctx = isTest() ? null : canvas?.getContext?.('2d');
    const draw = createRenderer();
    const raf = window.requestAnimationFrame?.bind(window) || (cb => window.setTimeout(() => cb(performance.now()), 16));
    const cancel = window.cancelAnimationFrame?.bind(window) || window.clearTimeout;
    let frameId = 0, last = performance.now(), acc = 0, hudAt = 0, reported = false, ticked = Infinity;
    let size = { width: 0, height: 0, dpr: 1, inset: 0 };
    const resize = () => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect || !canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      // The health and level bars cover the top of the stage; the camera
      // frames the page below them.
      const covered = [barsRef.current, bossRef.current].filter(Boolean).map(el => el.getBoundingClientRect().bottom - rect.top + 6);
      const inset = Math.max(0, ...covered);
      const button = specialRef.current?.getBoundingClientRect();
      const insetBottom = button ? Math.max(0, rect.bottom - button.top + 6) : 0;
      size = { width: rect.width, height: rect.height, dpr, inset, insetBottom };
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
    };
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (observer && wrapRef.current) observer.observe(wrapRef.current);
    // The HUD grows when the boss bar appears.
    if (observer && hudRef.current) observer.observe(hudRef.current);
    window.addEventListener('resize', resize);
    const frame = now => {
      frameId = raf(frame);
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (!pausedRef.current && !world.done) {
        acc += dt;
        let steps = 0;
        while (acc >= STEP && steps < 6) {
          // A special request rides on the next step only.
          const input = castRef.current ? { ...inputRef.current, special: true } : inputRef.current;
          castRef.current = false;
          stepWorld(world, input, STEP);
          acc -= STEP; steps += 1;
        }
        if (steps === 6) acc = 0;
      }
      if (world.notices.length) world.notices.splice(0).forEach(notice => wordRef.current?.(notice));
      // Tick for the last three seconds of a wave.
      if (!world.final && world.phase === 'fight') {
        const left = Math.ceil(world.duration - world.time);
        if (left <= 3 && left >= 1 && left < ticked) { ticked = left; play('tick'); }
      }
      if (world.events.length) {
        const heard = new Set(world.events);
        world.events.length = 0;
        heard.forEach(play);
      }
      if (ctx && size.width) draw(ctx, world, { ...size, time: now / 1000 });
      if (now - hudAt > 100 || world.done) { hudAt = now; setHud(snapshot(world)); }
      if (world.done && !reported) { reported = true; doneRef.current?.(world.result); }
    };
    frameId = raf(frame);
    return () => { cancel(frameId); observer?.disconnect(); window.removeEventListener('resize', resize); };
  }, []);

  // Keyboard: WASD or arrows to move, Esc or P to pause.
  useEffect(() => {
    const update = () => {
      let x = 0, y = 0;
      keysRef.current.forEach(code => { x += KEYS[code][0]; y += KEYS[code][1]; });
      if (!stickRef.current) inputRef.current = { x, y };
      if (x || y) setHint(false);
    };
    const down = event => {
      if (event.code === 'Escape' || event.code === 'KeyP') { event.preventDefault(); pauseRef.current?.(); return; }
      // Space or E: the hero's special.
      if ((event.code === 'Space' || event.code === 'KeyE') && !event.target?.closest?.('button, input, textarea')) {
        event.preventDefault();
        if (!event.repeat && !pausedRef.current) castRef.current = true;
        return;
      }
      if (!KEYS[event.code] || event.target?.closest?.('input, textarea')) return;
      event.preventDefault();
      keysRef.current.add(event.code);
      update();
    };
    const up = event => { if (KEYS[event.code]) { keysRef.current.delete(event.code); update(); } };
    const clear = () => { keysRef.current.clear(); update(); };
    const hide = () => { if (document.hidden) { clear(); pauseRef.current?.(); } };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  // Touch (or mouse drag): a floating joystick wherever the finger lands.
  const pointerDown = event => {
    if (event.button > 0 || event.target.closest('button')) return;
    const rect = wrapRef.current.getBoundingClientRect();
    stickRef.current = { id: event.pointerId, ox: event.clientX - rect.left, oy: event.clientY - rect.top };
    try { wrapRef.current.setPointerCapture?.(event.pointerId); } catch { /* the pointer was already released */ }
    setStick({ ox: stickRef.current.ox, oy: stickRef.current.oy, kx: 0, ky: 0 });
    setHint(false);
  };
  const pointerMove = event => {
    const s = stickRef.current;
    if (!s || event.pointerId !== s.id) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const dx = event.clientX - rect.left - s.ox, dy = event.clientY - rect.top - s.oy;
    const length = Math.hypot(dx, dy);
    const strength = Math.min(1, length / (STICK * 0.6));
    inputRef.current = length > 5 ? { x: (dx / length) * strength, y: (dy / length) * strength } : { x: 0, y: 0 };
    const k = length > STICK ? STICK / length : 1;
    setStick({ ox: s.ox, oy: s.oy, kx: dx * k, ky: dy * k });
  };
  const pointerUp = event => {
    if (!stickRef.current || event.pointerId !== stickRef.current.id) return;
    stickRef.current = null;
    setStick(null);
    let x = 0, y = 0;
    keysRef.current.forEach(code => { x += KEYS[code][0]; y += KEYS[code][1]; });
    inputRef.current = { x, y };
  };

  const title = waveTitle(run.wave);
  const hpRatio = Math.max(0, hud.hp / hud.maxHp);
  const lowHp = hpRatio < 0.35;
  return <div className="db-arena">
    <div ref={wrapRef} className="db-arena-stage" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
      <canvas ref={canvasRef} className="db-canvas" aria-label={`第 ${run.wave} 波戰場`}/>
      {stick && <div className="db-stick" style={{ left: stick.ox, top: stick.oy }} aria-hidden="true"><i style={{ transform: `translate(${stick.kx}px, ${stick.ky}px)` }}/></div>}
    </div>

    <div ref={hudRef} className="db-hud">
      <div ref={barsRef} className="db-hud-left">
        <div className={`db-bar is-hp ${lowHp ? 'is-low' : ''}`} role="meter" aria-label="生命" aria-valuemin={0} aria-valuemax={hud.maxHp} aria-valuenow={hud.hp}>
          <span style={{ width: `${hpRatio * 100}%` }}/><b>{hud.hp} / {hud.maxHp}</b>
        </div>
        <div className="db-bar is-xp" role="meter" aria-label={`等級 ${hud.level}`} aria-valuemin={0} aria-valuemax={hud.need} aria-valuenow={hud.xp}>
          <span style={{ width: `${(hud.xp / hud.need) * 100}%` }}/><b lang="en">LV {hud.level}</b>
        </div>
      </div>
      <div className="db-hud-center">
        <small lang="en">{run.wave >= WAVE_COUNT ? 'FINAL WAVE' : `WAVE ${run.wave} / ${WAVE_COUNT}`}</small>
        {hud.time !== null && <strong className={hud.time <= 5 && hud.phase === 'fight' ? 'is-ending' : ''} aria-live="off">{hud.time}</strong>}
      </div>
      <div className="db-hud-right">
        <span className="db-hud-stars" aria-label={`星星 ${run.stars + hud.stars}`}><StarIcon size={20}/><b>{run.stars + hud.stars}</b></span>
        {hud.crates > 0 && <span className="db-hud-crates" aria-label={`寶箱 ${hud.crates}`}>🎁<b>{hud.crates}</b></span>}
        <button type="button" className="db-pause-btn" onClick={onPause} aria-label="暫停">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor"/></svg>
        </button>
      </div>
      {/* Its own row, so it never squeezes the hero's health bar on a phone. */}
      {hud.boss && <div ref={bossRef} className="db-boss-bar" role="meter" aria-label="墨水大王的生命" aria-valuemin={0} aria-valuemax={hud.boss.maxHp} aria-valuenow={hud.boss.hp}>
        <span style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }}/><b lang="en">The Ink King</b>
      </div>}
    </div>

    {intro && hud.phase === 'fight' && <div className="db-banner is-intro" aria-live="polite">
      <b lang="en">{title.en}</b><span>{title.zh}</span>
      {fresh.length > 0 && <ul className="db-intro-foes">{fresh.map(id => {
        const def = ENEMIES[id];
        return <li key={id} className={def.boss || def.elite ? 'is-big' : ''}>
          <Art src={enemyArt(def.sprite || id)} label={def.en} size={def.boss || def.elite ? 64 : 52}/>
          <span><em>{def.boss ? 'BOSS' : def.elite ? 'ELITE' : 'NEW'}</em><b lang="en">{def.en}</b> {def.zh}<small>{def.tip}</small></span>
        </li>;
      })}</ul>}
      {twist && <p className="db-intro-twist"><span aria-hidden="true">{twist.icon}</span><span><em>EVENT</em><b lang="en">{twist.en}</b> {twist.zh}<small>{twist.text}</small></span></p>}
    </div>}
    {hud.phase === 'outro' && <div className="db-banner is-clear" aria-live="polite"><b lang="en">{hud.outcome === 'victory' ? 'You Win!' : 'Wave Clear!'}</b><span>{hud.outcome === 'victory' ? '筆記本得救了！' : '星星收集中…'}</span></div>}
    {hud.phase === 'dead' && <div className="db-banner is-dead" aria-live="polite"><b lang="en">Oh no!</b><span>被墨水淹沒了…</span></div>}
    {hud.spell && <div className="db-spell" role="status" aria-label={`拼字能量：${hud.spell.w}，${hud.spell.m}，已拼 ${hud.spell.got} 個字母`}>
      <small>拼字能量</small>
      <span className="db-spell-word" lang="en" aria-hidden="true">{hud.spell.w.split('').map((ch, i) => <i key={i} className={i < hud.spell.got ? 'is-got' : i === hud.spell.got ? 'is-next' : ''}>{ch}</i>)}</span>
      {hud.spell.m && <b>{hud.spell.m}</b>}
    </div>}
    <button ref={specialRef} type="button" className={`db-special ${hud.ready ? 'is-ready' : ''}`} style={{ '--charge': Math.min(1, hud.special) }}
      disabled={!hud.ready || hud.phase !== 'fight'} onClick={cast}
      aria-label={`必殺技：${hero.special.zh}${hud.ready ? '，可以使用' : `，充能 ${Math.floor(hud.special * 100)}%`}`}>
      <span className="db-special-ring" aria-hidden="true"><Art src={heroArt(run.hero)} label={hero.en} size={50}/></span>
      <b>{hud.ready ? '必殺技！' : hero.special.zh}</b>
      {!coarse && <kbd>Space</kbd>}
    </button>
    {hint && !intro && <div className="db-hint">{coarse ? '按住畫面任何地方拖曳來移動' : '用 WASD 或方向鍵移動（也可以按住滑鼠拖曳）'}<small>武器會自動瞄準最近的墨水怪；能量滿了，按右下角放必殺技{coarse ? '' : '（空白鍵）'}</small></div>}
  </div>;
}
