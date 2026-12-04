import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { makeSeed } from '../../doodle-brawl/engine/rng.js';
import { ADVANTAGE, CLASSES, TRAITS } from '../data/classes.js';
import { EQUIPS, ITEMS, SPELLS, learnedSpells } from '../data/spells.js';
import { isAwake, threatMap } from '../engine/ai.js';
import {
  attackUnit, canAct, canEvacuate, cancelMove, castSpell, duelEntry, duelFor, endPlayerPhase, enemyStep, evacuateUnit,
  itemTargets, moveRange, moveUnit, recruitTargets, recruitUnit, resolveDuel, scenarioOf, spellTargets, useItem, waitUnit,
} from '../engine/battle.js';
import { LEVEL_EXP, canCast, effective, inRange, previewAttack, spellAmount } from '../engine/combat.js';
import { key, living, manhattan, terrainAt, tilesWithin, unitAt } from '../engine/grid.js';
import { play } from '../sound.js';
import Duel from './Duel.jsx';
import Help, { KIND } from './Help.jsx';
import WordPrompt from './WordPrompt.jsx';
import { IMG, Portrait, SPEED_LABEL, fill, portraitOf, speakerOf, spriteOf, unitName, useTypewriter } from './common.jsx';

const DECOR = new Set(['forest', 'hill', 'mountain', 'village', 'ruins', 'camp', 'bigtree']);
const KIND_NAME = { foot: '步兵', horse: '騎兵', bow: '弓兵' };
const byUid = (state, uid) => state.units.find(unit => unit.uid === uid) || null;

// Every tile a unit could strike after moving somewhere in `reach`.
function strikeArea(state, unit, reach) {
  const area = new Set();
  const cls = CLASSES[unit.cls];
  if (cls.range[1] <= 0) return area;
  for (const node of reach.values()) {
    if (node.blocked) continue;
    const { range } = effective(state, { ...unit, x: node.x, y: node.y });
    for (const tile of tilesWithin(state.map, node.x, node.y, range[0], range[1])) area.add(key(tile.x, tile.y));
  }
  for (const node of reach.values()) if (!node.blocked) area.delete(key(node.x, node.y));
  return area;
}

const foesInRange = (state, unit) => living(state).filter(other => other.side !== unit.side && CLASSES[other.cls].kind !== 'civ' && inRange(state, unit, other));

export default function Battle({ initial, profile, pool, settings, onSetting, speak, onSuspend, onEnd, onQuit }) {
  const scenario = scenarioOf(initial);
  const [state, setState] = useState(initial);
  const stateRef = useRef(initial);
  const [shown, setShown] = useState(null);
  const [busy, setBusy] = useState(true);
  const [sel, setSel] = useState(null);
  const [mode, setMode] = useState('idle');
  const [sub, setSub] = useState(null);
  const [spellId, setSpellId] = useState(null);
  const [aim, setAim] = useState(null);
  const [hover, setHover] = useState(null);
  const [history, setHistory] = useState([]);
  const [showThreat, setShowThreat] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [tip, setTip] = useState(null);
  const [banner, setBanner] = useState(null);
  const [floats, setFloats] = useState([]);
  const [effects, setEffects] = useState([]);
  const [levelup, setLevelup] = useState(null);
  const [prompt, setPrompt] = useState(null);
  const [duel, setDuel] = useState(null);
  const [panel, setPanel] = useState(null);
  const [motion, setMotion] = useState({});
  const [tile, setTile] = useState(56);
  const scroller = useRef(null);
  const board = useRef(null);
  const beforeMove = useRef(null);
  const started = useRef(false);
  const log = useRef({ levelups: [], words: [] });
  const holder = useRef({ rng: makeSeed() });
  const recent = useRef([]);
  const speed = settings.speed || 1;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const wait = useCallback(ms => new Promise(resolve => setTimeout(resolve, ms / speedRef.current)), []);

  const units = shown || state.units;
  const selected = sel ? byUid(state, sel) : null;
  const modal = Boolean(dialog || tip || prompt || duel || panel || levelup);

  // ─── Board size ──────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return undefined;
    const fit = () => {
      const size = Math.floor(Math.min(el.clientWidth / state.map.w, el.clientHeight / state.map.h));
      setTile(Math.max(44, Math.min(76, size || 56)));
    };
    fit();
    if (typeof ResizeObserver !== 'function') return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [state.map.w, state.map.h]);

  const focus = useCallback(unit => {
    const el = scroller.current;
    if (!el || !unit) return;
    const cx = (unit.x + 0.5) * tile, cy = (unit.y + 0.5) * tile;
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = el;
    const margin = tile * 1.5;
    if (cx < scrollLeft + margin || cx > scrollLeft + clientWidth - margin || cy < scrollTop + margin || cy > scrollTop + clientHeight - margin) {
      el.scrollTo?.({ left: cx - clientWidth / 2, top: cy - clientHeight / 2, behavior: 'smooth' });
    }
  }, [tile]);

  // ─── Pop-ups the animation waits on ─────────────────────────────────────
  const say = useCallback(lines => new Promise(resolve => setDialog({ lines, resolve })), []);
  const showTip = useCallback((text, kind = 'tip') => new Promise(resolve => setTip({ text, kind, resolve })), []);
  const float = useCallback((unit, text, kind) => {
    const id = `${Date.now()}-${Math.random()}`;
    setFloats(list => [...list, { id, x: unit.x, y: unit.y, text, kind }]);
    setTimeout(() => setFloats(list => list.filter(item => item.id !== id)), 1100);
  }, []);
  const burst = useCallback((x, y, kind) => {
    const id = `${Date.now()}-${Math.random()}`;
    setEffects(list => [...list, { id, x, y, kind }]);
    setTimeout(() => setEffects(list => list.filter(item => item.id !== id)), 1000);
  }, []);

  // ─── Animating what an action did ───────────────────────────────────────
  const animate = useCallback(async next => {
    const work = stateRef.current.units.map(unit => ({ ...unit }));
    const known = new Set(work.map(unit => unit.uid));
    for (const unit of next.units) if (!known.has(unit.uid)) work.push({ ...unit, hidden: true });
    const find = uid => work.find(unit => unit.uid === uid);
    const push = () => setShown(work.map(unit => ({ ...unit })));
    push();
    for (const fx of next.fx || []) {
      const unit = fx.uid ? find(fx.uid) : null;
      const target = fx.target ? find(fx.target) : null;
      switch (fx.type) {
        case 'phase':
          setBanner({ title: fx.phase === 'player' ? `第 ${fx.turn} 回合` : '敵軍行動', sub: fx.phase === 'player' ? '我軍行動' : `第 ${fx.turn} 回合`, side: fx.phase });
          play(fx.phase === 'player' ? 'phase' : 'enemy');
          await wait(1050);
          setBanner(null);
          break;
        case 'move':
          if (!unit) break;
          focus(unit);
          for (const point of fx.path.slice(1)) {
            unit.x = point.x; unit.y = point.y;
            push();
            play('step');
            await wait(unit.side === 'player' ? 80 : 115);
          }
          await wait(60);
          break;
        case 'hit': {
          if (!unit || !target) break;
          focus(target);
          const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
          setMotion({ [unit.uid]: { lunge: [dx, dy] } });
          await wait(fx.duel ? 260 : 150);
          target.hp = Math.max(0, target.hp - fx.dmg);
          push();
          setMotion({ [unit.uid]: { lunge: [dx, dy] }, [target.uid]: { hurt: true } });
          float(target, fx.crit ? `${fx.dmg}!` : `${fx.dmg}`, fx.crit ? 'crit' : 'dmg');
          if (fx.counter) float(unit, '反擊', 'note');
          if (fx.crit) burst(target.x, target.y, 'slash');
          play(fx.duel || fx.crit ? 'crit' : 'hit');
          await wait(fx.counter ? 430 : 520);
          setMotion({});
          break;
        }
        case 'spell': {
          if (!unit || !target) break;
          focus(target);
          const kind = fx.spell === 'talisman' ? 'heal' : fx.spell;
          burst(target.x, target.y, kind);
          play(kind === 'fire' ? 'fire' : kind === 'rally' ? 'rally' : 'heal');
          await wait(320);
          if (fx.spell === 'fire') { target.hp = Math.max(0, target.hp - fx.amount); setMotion({ [target.uid]: { hurt: true } }); float(target, `${fx.amount}`, fx.power > 1 ? 'crit' : 'dmg'); }
          else if (fx.spell === 'rally') float(target, `攻擊 +${Math.round(fx.amount * 100)}%`, 'buff');
          else { target.hp = Math.min(target.stats.maxHp, target.hp + fx.amount); float(target, `+${fx.amount}`, 'heal'); }
          push();
          await wait(620);
          setMotion({});
          break;
        }
        case 'heal':
          if (!unit) break;
          unit.hp = Math.min(unit.stats.maxHp, unit.hp + fx.amount);
          push();
          float(unit, `+${fx.amount}`, 'heal');
          if (fx.source === 'herb') { burst(unit.x, unit.y, 'heal'); play('heal'); await wait(650); } else await wait(140);
          break;
        case 'sp':
          if (!unit) break;
          unit.sp = Math.min(unit.stats.maxSp, unit.sp + fx.amount);
          float(unit, `天書值 +${fx.amount}`, 'sp');
          play('heal');
          await wait(600);
          break;
        case 'exp':
          if (unit) float(unit, `EXP +${fx.amount}`, 'exp');
          break;
        case 'levelup':
          if (!unit) break;
          log.current.levelups.push({ uid: unit.uid, id: unit.id, lv: fx.lv, gains: fx.gains, learned: fx.learned });
          play('levelup');
          await new Promise(resolve => setLevelup({ unit: { ...unit, lv: fx.lv }, gains: fx.gains, learned: fx.learned, resolve }));
          break;
        case 'retreat':
          if (!unit) break;
          unit.fading = true;
          push();
          play('retreat');
          await wait(600);
          unit.out = true;
          push();
          if (fx.line) await say(fx.line);
          break;
        case 'say':
          await say(fx.lines);
          break;
        case 'tip':
          await showTip(fx.text);
          break;
        case 'spawn':
          for (const uid of fx.uids) { const spawned = find(uid); if (spawned) { spawned.hidden = false; spawned.arriving = true; burst(spawned.x, spawned.y, 'smoke'); } }
          push();
          focus(find(fx.uids[0]));
          play('spawn');
          await wait(750);
          for (const uid of fx.uids) { const spawned = find(uid); if (spawned) spawned.arriving = false; }
          break;
        case 'surrender':
          for (const uid of fx.uids) { const refugee = find(uid); if (refugee) { refugee.flag = true; float(refugee, '投降', 'note'); } }
          push();
          play('flag');
          await wait(800);
          for (const uid of fx.uids) { const refugee = find(uid); if (refugee) refugee.out = true; }
          push();
          break;
        case 'evacuate':
          if (!unit) break;
          float(unit, '平安撤離', 'heal');
          unit.fading = true;
          push();
          play('flag');
          await wait(650);
          unit.out = true;
          push();
          break;
        case 'plunder':
          burst(fx.x, fx.y, 'burn');
          play('burn');
          await wait(800);
          break;
        case 'treasure': {
          play('treasure');
          if (unit) burst(unit.x, unit.y, 'treasure');
          const equip = EQUIPS[fx.item], item = ITEMS[fx.item];
          await showTip(`${unit ? unitName(unit, profile) : ''}找到了「${(equip || item)?.name || fx.item}」！${equip ? `已裝備：${equip.text}` : item?.text || ''}`, 'treasure');
          break;
        }
        default:
          break;
      }
    }
    stateRef.current = next;
    setState(next);
    setShown(null);
    setMotion({});
  }, [focus, float, burst, say, showTip, wait, profile]);

  const finishBattle = useCallback(async next => {
    const won = next.outcome === 'victory';
    play(won ? 'win' : 'lose');
    setBanner({ title: won ? '勝　利' : '敗　北', sub: next.reason, side: won ? 'win' : 'lose', big: true });
    await new Promise(resolve => setTimeout(resolve, 2200));
    onEnd(next, log.current);
  }, [onEnd]);

  const run = useCallback(async next => {
    setBusy(true);
    await animate(next);
    if (next.outcome) { await finishBattle(next); return; }
    if (next.phase === 'player') onSuspend?.({ ...next, fx: [] });
    setBusy(false);
  }, [animate, finishBattle, onSuspend]);

  // Opening lines and tips.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (initial.fx?.length) run(initial);
    else setBusy(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The enemy phase plays itself, one unit at a time.
  useEffect(() => {
    if (busy || panel || state.outcome || state.phase !== 'enemy') return undefined;
    let cancelled = false;
    const timer = setTimeout(() => { if (!cancelled) run(enemyStep(stateRef.current)); }, 140 / speed);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [busy, panel, state, run, speed]);

  // ─── Selection and actions ──────────────────────────────────────────────
  const clear = () => { setSel(null); setMode('idle'); setSub(null); setAim(null); setSpellId(null); beforeMove.current = null; };

  const commit = async (next, record = true) => {
    if (next === stateRef.current) { play('cancel'); return; }
    if (record) {
      const snapshot = beforeMove.current || stateRef.current;
      setHistory(list => [...list.slice(-40), snapshot]);
    }
    clear();
    await run(next);
  };

  const select = unit => {
    play('select');
    setSel(unit.uid);
    setMode('select');
    setSub(null);
    setAim(null);
  };

  const doMove = async (unit, x, y) => {
    beforeMove.current = stateRef.current;
    if (unit.x === x && unit.y === y) { setMode('menu'); play('select'); return; }
    const next = moveUnit(stateRef.current, unit.uid, x, y);
    if (next === stateRef.current) return;
    setBusy(true);
    await animate(next);
    setBusy(false);
    setMode('menu');
  };

  const undoMove = () => {
    if (!selected) return clear();
    const next = cancelMove(stateRef.current, selected.uid);
    stateRef.current = next;
    setState(next);
    beforeMove.current = null;
    setMode('select');
    setSub(null);
    setAim(null);
    play('cancel');
  };

  const back = () => {
    if (busy || modal) return;
    if (mode === 'attack' || mode === 'spell' || mode === 'item' || mode === 'recruit') { setMode('menu'); setSub(null); setAim(null); setSpellId(null); play('cancel'); return; }
    if (mode === 'menu') { if (sub) { setSub(null); return; } undoMove(); return; }
    if (sel) { play('cancel'); clear(); }
  };

  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') back(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Ranges for whatever is selected.
  const reach = useMemo(() => {
    if (!selected || shown) return null;
    if (mode === 'select' || mode === 'inspect') return moveRange(state, selected);
    return null;
  }, [selected, mode, state, shown]);
  const area = useMemo(() => (reach && selected ? strikeArea(state, selected, reach) : null), [reach, selected, state]);
  const threat = useMemo(() => (showThreat && !shown ? threatMap(state) : null), [showThreat, state, shown]);

  const targets = useMemo(() => {
    if (!selected || mode === 'select' || mode === 'idle' || mode === 'inspect') return [];
    if (mode === 'attack') return foesInRange(state, selected);
    if (mode === 'spell' && spellId) return spellTargets(state, selected, spellId).filter(other => spellId !== 'fire' || CLASSES[other.cls].kind !== 'civ');
    if (mode === 'item' && sub) return itemTargets(state, selected, sub);
    if (mode === 'recruit') return recruitTargets(state, selected);
    return [];
  }, [selected, mode, spellId, sub, state]);
  const targetTiles = useMemo(() => {
    if (!selected) return null;
    if (mode === 'attack') return tilesWithin(state.map, selected.x, selected.y, ...effective(state, selected).range);
    if (mode === 'spell' && spellId) return tilesWithin(state.map, selected.x, selected.y, ...SPELLS[spellId].range);
    return null;
  }, [selected, mode, spellId, state]);

  const hoverUnit = hover ? unitAt(state, hover.x, hover.y) : null;
  const aimUnit = aim ? byUid(state, aim) : null;

  const attack = target => commit(attackUnit(stateRef.current, selected.uid, target.uid));
  const startDuel = async target => {
    const entry = duelFor(stateRef.current, selected, target);
    if (!entry) return;
    const hero = selected;
    setAim(null);
    if (entry.intro) await say(entry.intro);
    setDuel({ hero, foe: target });
  };
  const castOn = target => setPrompt({ spellId, caster: selected, target });
  const actOn = (target, pointer) => {
    if (!targets.some(other => other.uid === target.uid)) return false;
    const confirm = aim === target.uid || pointer === 'mouse';
    if (!confirm) { setAim(target.uid); play('select'); return true; }
    if (mode === 'attack') attack(target);
    else if (mode === 'spell') castOn(target);
    else if (mode === 'item') commit(useItem(stateRef.current, selected.uid, sub, target.uid));
    else if (mode === 'recruit') commit(recruitUnit(stateRef.current, selected.uid, target.uid));
    return true;
  };

  const onTile = (x, y, pointer) => {
    if (busy || modal || state.phase !== 'player' || state.outcome) return;
    const unit = unitAt(state, x, y);
    if (mode === 'menu') { undoMove(); return; }
    if (mode === 'attack' || mode === 'spell' || mode === 'item' || mode === 'recruit') {
      if (unit && actOn(unit, pointer)) return;
      setMode('menu'); setSub(null); setAim(null); setSpellId(null); play('cancel');
      return;
    }
    if (mode === 'select' && selected) {
      if (unit && unit.uid !== selected.uid && unit.side === 'player' && canAct(state, unit)) { select(unit); return; }
      const node = reach?.get(key(x, y));
      if (node && (!node.blocked || (x === selected.x && y === selected.y))) { doMove(selected, x, y); return; }
    }
    if (unit) {
      if (unit.side === 'player' && canAct(state, unit)) select(unit);
      else { play('select'); setSel(unit.uid); setMode('inspect'); setSub(null); setAim(null); }
      return;
    }
    clear();
  };

  const tileAt = event => {
    const rect = board.current.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / tile), y = Math.floor((event.clientY - rect.top) / tile);
    return x >= 0 && y >= 0 && x < state.map.w && y < state.map.h ? { x, y } : null;
  };
  const onBoardUp = event => {
    if (event.button === 2) { back(); return; }
    const spot = tileAt(event);
    if (spot) onTile(spot.x, spot.y, event.pointerType);
  };
  const onBoardMove = event => {
    if (event.pointerType !== 'mouse') return;
    const spot = tileAt(event);
    if (spot?.x !== hover?.x || spot?.y !== hover?.y) setHover(spot);
    // Pointing at a target locks the forecast on it, so the mouse can travel
    // to the forecast's buttons without losing it.
    const unit = spot && unitAt(state, spot.x, spot.y);
    if (unit && unit.uid !== aim && targets.some(other => other.uid === unit.uid)) setAim(unit.uid);
  };

  // ─── Turn controls ──────────────────────────────────────────────────────
  const idle = living(state).filter(unit => unit.side === 'player' && !unit.acted);
  const endTurn = async (force = false) => {
    if (busy || state.phase !== 'player' || state.outcome) return;
    if (!force && idle.length) { setPanel('confirm-end'); return; }
    setPanel(null);
    // A unit left standing mid-move goes back where it started.
    const base = mode === 'menu' && selected ? cancelMove(stateRef.current, selected.uid) : stateRef.current;
    clear();
    stateRef.current = base;
    await run(endPlayerPhase(base));
  };

  const canUndo = history.length > 0 && state.undo > 0 && !busy && state.phase === 'player' && !state.outcome;
  const undo = () => {
    if (!canUndo) return;
    const previous = history[history.length - 1];
    const restored = { ...previous, fx: [], undo: state.undo === Infinity ? Infinity : state.undo - 1 };
    setHistory(list => list.slice(0, -1));
    stateRef.current = restored;
    setState(restored);
    clear();
    play('page');
    setBanner({ title: '天命回溯', sub: `回到上一個行動之前・剩餘 ${restored.undo === Infinity ? '無限' : `${restored.undo} 次`}`, side: 'undo' });
    setTimeout(() => setBanner(null), 1100);
  };

  // ─── Action menu ────────────────────────────────────────────────────────
  const menu = useMemo(() => {
    if (mode !== 'menu' || !selected) return [];
    const cls = CLASSES[selected.cls];
    const list = [];
    if (cls.range[1] > 0) list.push({ id: 'attack', label: '攻擊', disabled: !foesInRange(state, selected).length });
    if (selected.trait === 'skybook') list.push({ id: 'book', label: '天書', disabled: !learnedSpells(selected.lv).some(id => canCast(selected, id) && spellTargets(state, selected, id).length) });
    if (cls.kind !== 'civ' && Object.values(state.items).some(count => count > 0)) list.push({ id: 'item', label: '道具' });
    if (recruitTargets(state, selected).length) list.push({ id: 'recruit', label: '招降', hot: true });
    if (canEvacuate(state, selected)) list.push({ id: 'evac', label: '撤離', hot: true });
    list.push({ id: 'wait', label: '待命' });
    return list;
  }, [mode, selected, state]);

  const pickAction = id => {
    play('pick');
    if (id === 'attack') { setMode('attack'); setAim(null); }
    else if (id === 'book') setSub(sub === 'book' ? null : 'book');
    else if (id === 'item') setSub(sub === 'item' ? null : 'item');
    else if (id === 'recruit') { setMode('recruit'); setAim(null); }
    else if (id === 'evac') commit(evacuateUnit(stateRef.current, selected.uid));
    else if (id === 'wait') commit(waitUnit(stateRef.current, selected.uid));
  };

  // ─── Rendering helpers ──────────────────────────────────────────────────
  const tileStyle = (x, y, extra = {}) => ({ '--x': x, '--y': y, ...extra });
  const civiliansLeft = living(state).some(unit => CLASSES[unit.cls].kind === 'civ');
  const ambushPending = state.marks?.ambush && !state.fired.includes('ambush') && scenario.ambush;
  const showTreasure = state.marks?.treasure && state.treasure && !state.treasure.found;
  const info = (mode === 'idle' || mode === 'inspect' || mode === 'select') && hoverUnit ? hoverUnit : aimUnit || selected;
  const goals = scenario.bonus || [];
  const undoLabel = state.undo === Infinity ? '∞' : state.undo;

  return <div className={`sb-battle phase-${state.phase}`} style={{ '--t': `${tile}px` }}>
    <header className="sb-hud">
      <div className="sb-hud-title"><small>{scenario.chapter}</small><b>{scenario.title}</b></div>
      <div className="sb-hud-turn"><b>第 {state.turn}</b><small>/ {scenario.turnLimit} 回合</small></div>
      <div className="sb-hud-actions">
        <button type="button" className={`sb-chip ${showThreat ? 'is-on' : ''}`} onClick={() => { play('select'); setShowThreat(value => !value); }} aria-pressed={showThreat}>敵軍範圍</button>
        <button type="button" className="sb-chip" onClick={() => setPanel('goals')}>戰況目標</button>
        <button type="button" className="sb-chip is-undo" onClick={undo} disabled={!canUndo} title="回到上一個行動之前">天命 <b>{undoLabel}</b></button>
        <button type="button" className="sb-chip" onClick={() => setPanel('menu')} aria-label="選單">☰</button>
        <button type="button" className={`sb-end-turn ${!idle.length && !busy ? 'is-ready' : ''}`} onClick={() => endTurn(false)} disabled={busy || state.phase !== 'player' || Boolean(state.outcome)}>結束回合</button>
      </div>
    </header>

    <div className="sb-field">
      <div className="sb-scroller" ref={scroller}>
        <div className="sb-board" ref={board} style={{ width: state.map.w * tile, height: state.map.h * tile }}
          onPointerUp={onBoardUp} onPointerMove={onBoardMove} onPointerLeave={() => setHover(null)} onContextMenu={event => event.preventDefault()}>
          {state.map.tiles.map((row, y) => row.map((terrain, x) => <div key={`t${x},${y}`} className={`sb-tile t-${terrain} ${(x + y) % 2 ? 'is-odd' : ''}`} style={tileStyle(x, y)}/>))}
          {state.map.tiles.map((row, y) => row.map((terrain, x) => DECOR.has(terrain) && <img key={`d${x},${y}`} className={`sb-decor d-${terrain} ${(x * 7 + y * 3) % 3 === 0 ? 'is-flip' : ''}`} src={`${IMG}/decor/${terrain}.webp`} alt="" draggable="false" style={tileStyle(x, y, { zIndex: 10 + y * 10 + 1 })}/>))}

          {civiliansLeft && (scenario.exits || []).map(exit => <div key={`x${exit.x},${exit.y}`} className="sb-mark is-exit" style={tileStyle(exit.x, exit.y)}><span>撤離</span></div>)}
          {ambushPending && scenario.ambush.map(spot => <div key={`a${spot.x},${spot.y}`} className="sb-mark is-ambush" style={tileStyle(spot.x, spot.y)}><span>伏</span></div>)}
          {showTreasure && <div className="sb-mark is-treasure" style={tileStyle(state.treasure.x, state.treasure.y)}><span>寶</span></div>}

          {threat && [...threat.entries()].map(([spot, count]) => { const [x, y] = spot.split(',').map(Number); return <div key={`h${spot}`} className="sb-ov is-threat" style={tileStyle(x, y, { '--n': Math.min(count, 4) })}/>; })}
          {reach && [...reach.values()].filter(node => !node.blocked || (node.x === selected.x && node.y === selected.y)).map(node => <div key={`m${node.x},${node.y}`} className={`sb-ov ${selected.side === 'player' && mode === 'select' ? 'is-move' : 'is-scan'}`} style={tileStyle(node.x, node.y)}/>)}
          {area && [...area].map(spot => { const [x, y] = spot.split(',').map(Number); return <div key={`r${spot}`} className="sb-ov is-reach" style={tileStyle(x, y)}/>; })}
          {targetTiles && targetTiles.map(spot => <div key={`g${spot.x},${spot.y}`} className={`sb-ov ${mode === 'spell' && SPELLS[spellId]?.target === 'ally' ? 'is-aid' : 'is-aim'}`} style={tileStyle(spot.x, spot.y)}/>)}
          {targets.map(target => <div key={`k${target.uid}`} className={`sb-ov is-target ${aimUnit?.uid === target.uid ? 'is-locked' : ''}`} style={tileStyle(target.x, target.y)}/>)}
          {hover && <div className="sb-ov is-cursor" style={tileStyle(hover.x, hover.y)}/>}

          {units.filter(unit => !unit.out && !unit.hidden).map(unit => {
            const m = motion[unit.uid] || {};
            const pct = Math.max(0, Math.round((unit.hp / unit.stats.maxHp) * 100));
            const asleep = unit.side === 'enemy' && !shown && !isAwake(state, unit) && CLASSES[unit.cls].trait !== 'surrender';
            const classes = ['sb-unit', `side-${unit.side}`, `k-${CLASSES[unit.cls].kind}`,
              unit.acted && unit.side === 'player' && state.phase === 'player' ? 'is-acted' : '',
              sel === unit.uid ? 'is-selected' : '', unit.fading ? 'is-fading' : '', unit.arriving ? 'is-arriving' : '',
              m.hurt ? 'is-hurt' : '', m.lunge ? 'is-lunging' : '', unit.flag ? 'is-flag' : ''].filter(Boolean).join(' ');
            return <div key={unit.uid} className={classes} style={tileStyle(unit.x, unit.y, { zIndex: 10 + unit.y * 10 + 5, '--lx': m.lunge?.[0] || 0, '--ly': m.lunge?.[1] || 0 })}>
              <span className="sb-unit-base"/>
              <img src={`${IMG}/units/${spriteOf(unit, profile)}.webp`} alt={unitName(unit, profile)} draggable="false" className={unit.side === 'enemy' ? 'is-mirrored' : ''}/>
              {(unit.boss || unit.general || unit.id === 'liubei') && <span className={`sb-unit-badge ${unit.boss ? 'is-boss' : unit.id === 'liubei' ? 'is-lord' : ''}`}>{unit.boss ? '帥' : unit.id === 'liubei' ? '主' : '將'}</span>}
              {asleep && <span className="sb-unit-sleep" title="守備中">守</span>}
              {unit.buffs?.some(buff => buff.type === 'rally') && <span className="sb-unit-buff" title="鼓舞">▲</span>}
              <span className="sb-unit-hp"><i style={{ width: `${pct}%` }} className={pct < 35 ? 'is-low' : ''}/></span>
            </div>;
          })}

          {effects.map(effect => <div key={effect.id} className={`sb-burst is-${effect.kind}`} style={tileStyle(effect.x, effect.y, { zIndex: 400 })}/>)}
          {floats.map(item => <div key={item.id} className={`sb-float is-${item.kind}`} style={tileStyle(item.x, item.y, { zIndex: 450 })}>{item.text}</div>)}

          {mode === 'menu' && selected && !busy && !modal && <ActionMenu unit={selected} state={state} menu={menu} sub={sub} tile={tile} onPick={pickAction}
            onSpell={id => { play('pick'); setSpellId(id); setSub(null); setMode('spell'); setAim(null); }}
            onItem={id => { play('pick'); setSub(id); setMode('item'); setAim(null); }}
            onCancel={undoMove}/>}
        </div>
      </div>

      {aimUnit && selected && (mode === 'attack' || mode === 'spell') && !busy && !modal && <Forecast
        state={state} unit={selected} target={aimUnit} mode={mode} spellId={spellId} profile={profile} low={aimUnit.y < state.map.h / 2}
        onAttack={() => attack(aimUnit)} onDuel={() => startDuel(aimUnit)} onCast={() => castOn(aimUnit)} onCancel={() => setAim(null)}/>}

      <aside className="sb-side">
        {info ? <UnitCard unit={byUid(state, info.uid) || info} state={state} profile={profile}/> : <TerrainCard state={state} spot={hover}/>}
        {mode === 'select' && <p className="sb-hint">點藍色格子移動；點自己原地行動。</p>}
        {mode === 'attack' && <p className="sb-hint">點紅框裡的敵人{aimUnit ? '，再點一次確認攻擊' : ''}。</p>}
        {mode === 'spell' && <p className="sb-hint">選擇「{SPELLS[spellId]?.name}」的目標。</p>}
        {mode === 'recruit' && <p className="sb-hint">點旁邊的流民，勸他們放下鋤頭。</p>}
        {state.phase === 'enemy' && <p className="sb-hint is-enemy">敵軍行動中……</p>}
      </aside>
    </div>

    {banner && <div className={`sb-banner is-${banner.side} ${banner.big ? 'is-big' : ''}`}><div><b>{banner.title}</b>{banner.sub && <small>{banner.sub}</small>}</div></div>}
    {dialog && <Dialog lines={dialog.lines} profile={profile} onDone={() => { const { resolve } = dialog; setDialog(null); resolve(); }}/>}
    {tip && <div className="sb-modal is-soft" onClick={() => { const { resolve } = tip; setTip(null); resolve(); }}>
      <div className={`sb-tip is-${tip.kind}`}><small>{tip.kind === 'treasure' ? '寶物' : '軍師筆記'}</small><p>{tip.text}</p><button type="button" className="sb-btn is-small">知道了</button></div>
    </div>}
    {levelup && <LevelUp data={levelup} profile={profile} onDone={() => { const { resolve } = levelup; setLevelup(null); resolve(); }}/>}
    {prompt && <WordPrompt pool={pool} holder={holder} recent={recent} speak={speak} autoVoice={settings.voice !== false}
      title={`${SPELLS[prompt.spellId].name}・${SPELLS[prompt.spellId].en}`}
      hint={`對 ${unitName(prompt.target, profile)} 施展。唸出天書上的英文單字吧！`}
      onCancel={() => setPrompt(null)}
      onDone={({ power, word }) => {
        const { caster, target, spellId: cast } = prompt;
        setPrompt(null);
        log.current.words.push(word);
        commit(castSpell(stateRef.current, caster.uid, cast, target.uid, power, word));
      }}/>}
    {duel && <Duel hero={duel.hero} foe={duel.foe} profile={profile} pool={pool} holder={holder} recent={recent} difficulty={state.difficulty} speak={speak}
      onDone={(won, words) => {
        const { hero, foe } = duel;
        setDuel(null);
        log.current.words.push(...words);
        commit(resolveDuel(stateRef.current, hero.uid, foe.uid, won, words));
      }}/>}
    {panel === 'goals' && <Goals scenario={scenario} state={state} goals={goals} onClose={() => setPanel(null)}/>}
    {panel === 'help' && <Help onClose={() => setPanel(null)}/>}
    {panel === 'confirm-end' && <div className="sb-modal" onClick={() => setPanel(null)}><div className="sb-sheet is-small" onClick={event => event.stopPropagation()}>
      <h3>結束回合？</h3><p>還有 {idle.length} 名部隊沒有行動：{idle.map(unit => unitName(unit, profile)).join('、')}</p>
      <div className="sb-row"><button type="button" className="sb-btn" onClick={() => setPanel(null)}>再想想</button><button type="button" className="sb-btn is-primary" onClick={() => endTurn(true)}>結束回合</button></div>
    </div></div>}
    {panel === 'menu' && <div className="sb-modal" onClick={() => setPanel(null)}><div className="sb-sheet is-small" onClick={event => event.stopPropagation()}>
      <h3>軍帳</h3>
      <div className="sb-setting"><span>動畫速度</span><div className="sb-seg">{[1, 2, 3].map(value => <button type="button" key={value} className={speed === value ? 'is-on' : ''} onClick={() => onSetting('speed', value)}>{SPEED_LABEL[value]}</button>)}</div></div>
      <div className="sb-setting"><span>音效</span><div className="sb-seg">{[true, false].map(value => <button type="button" key={String(value)} className={settings.sfx === value ? 'is-on' : ''} onClick={() => onSetting('sfx', value)}>{value ? '開' : '關'}</button>)}</div></div>
      <div className="sb-setting"><span>答題後唸出單字</span><div className="sb-seg">{[true, false].map(value => <button type="button" key={String(value)} className={(settings.voice !== false) === value ? 'is-on' : ''} onClick={() => onSetting('voice', value)}>{value ? '開' : '關'}</button>)}</div></div>
      <div className="sb-col">
        <button type="button" className="sb-btn" onClick={() => setPanel('help')}>兵法要略（兵種・地形）</button>
        <button type="button" className="sb-btn" onClick={() => setPanel(null)}>回到戰場</button>
        <button type="button" className="sb-btn is-ghost" onClick={onQuit}>暫離戰場（進度會保留）</button>
      </div>
    </div></div>}
  </div>;
}

// ─── Pieces ──────────────────────────────────────────────────────────────────

function ActionMenu({ unit, state, menu, sub, tile, onPick, onSpell, onItem, onCancel }) {
  const right = unit.x < state.map.w - 3;
  const style = { left: right ? (unit.x + 1) * tile + 6 : undefined, right: right ? undefined : (state.map.w - unit.x) * tile + 6, top: Math.max(4, Math.min(unit.y * tile - tile * 0.4, state.map.h * tile - 260)) };
  const box = useRef(null);
  // On a phone the map scrolls sideways, so the menu (or its submenu) can open past the edge.
  useEffect(() => {
    const shown = box.current?.querySelector('.sb-submenu') || box.current;
    shown?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [sub]);
  return <div className="sb-menu" ref={box} style={style} onPointerUp={event => event.stopPropagation()}>
    {menu.map(entry => <button type="button" key={entry.id} className={`${entry.hot ? 'is-hot' : ''} ${sub === entry.id ? 'is-open' : ''}`} disabled={entry.disabled} onClick={() => onPick(entry.id)}>{entry.label}</button>)}
    <button type="button" className="is-cancel" onClick={onCancel}>取消</button>
    {sub === 'book' && <div className="sb-submenu">{learnedSpells(unit.lv).map(id => {
      const spell = SPELLS[id];
      const ok = canCast(unit, id) && spellTargets(state, unit, id).length > 0;
      return <button type="button" key={id} disabled={!ok} onClick={() => onSpell(id)}><b>{spell.name}</b><small lang="en">{spell.en}</small><em>{spell.cost}</em></button>;
    })}<p>天書值 {unit.sp}/{unit.stats.maxSp}</p></div>}
    {sub === 'item' && <div className="sb-submenu">{Object.entries(ITEMS).map(([id, item]) => {
      const count = state.items[id] || 0;
      return <button type="button" key={id} disabled={!count || !itemTargets(state, unit, id).length} onClick={() => onItem(id)}><b>{item.name}</b><small>{item.text}</small><em>×{count}</em></button>;
    })}</div>}
  </div>;
}

function Forecast({ state, unit, target, mode, spellId, profile, low, onAttack, onDuel, onCast, onCancel }) {
  if (mode === 'spell') {
    const spell = SPELLS[spellId];
    const normal = spellAmount(state, unit, spellId, target, 1), full = spellAmount(state, unit, spellId, target, 1.4);
    const text = spellId === 'fire' ? `約 ${normal} 傷害（全力 ${full}）${full >= target.hp ? '・全力可擊退！' : ''}`
      : spellId === 'heal' ? `恢復約 ${Math.min(normal, target.stats.maxHp - target.hp)} 兵力（全力 ${Math.min(full, target.stats.maxHp - target.hp)}）`
        : `攻擊 +${Math.round(normal * 100)}%（全力 +${Math.round(full * 100)}%），持續兩回合`;
    return <div className={`sb-forecast ${low ? 'is-low' : ''}`} onPointerUp={event => event.stopPropagation()}>
      <div className="sb-fc-head"><b>{spell.name}</b><span>→ {unitName(target, profile)}</span></div>
      <p>{text}</p>
      <div className="sb-row"><button type="button" className="sb-btn is-small" onClick={onCancel}>換目標</button><button type="button" className="sb-btn is-small is-primary" onClick={onCast}>翻開天書</button></div>
    </div>;
  }
  const preview = previewAttack(state, unit, target);
  const entry = duelEntry(state, unit, target);
  const open = entry && duelFor(state, unit, target);
  const adv = preview.adv > 1 ? 'up' : preview.adv < 1 ? 'down' : '';
  const tEffect = effective(state, target);
  return <div className={`sb-forecast ${low ? 'is-low' : ''}`} onPointerUp={event => event.stopPropagation()}>
    <div className="sb-fc-vs">
      <div><Portrait id={portraitOf(unit, profile)}/><b>{unitName(unit, profile)}</b></div>
      <span>VS</span>
      <div><Portrait id={portraitOf(target, profile)} mirrored/><b>{unitName(target, profile)}</b></div>
    </div>
    <p className="sb-fc-dmg">傷害 <b>{preview.min}–{preview.max}</b>{preview.sure ? <em className="is-kill">必定擊退</em> : preview.kill ? <em className="is-kill">可能擊退</em> : <em>敵兵力 {target.hp}</em>}</p>
    <p className="sb-fc-meta">
      {adv && <span className={`is-${adv}`}>{adv === 'up' ? '▲ 兵種有利' : '▼ 兵種不利'}</span>}
      {tEffect.terrain.def > 0 && <span>地形防禦 {Math.round(tEffect.terrain.def * 100)}%</span>}
      <span>暴擊 {Math.round(preview.crit * 100)}%</span>
    </p>
    <p className="sb-fc-counter">{preview.counter ? `反擊：${preview.counter.min}–${preview.counter.max}${preview.counter.max >= unit.hp ? '（危險！）' : ''}` : preview.sure ? '' : '對方無法反擊'}</p>
    {entry && !open && entry.locked && <p className="sb-fc-locked">{entry.locked}</p>}
    <div className="sb-row">
      <button type="button" className="sb-btn is-small" onClick={onCancel}>換目標</button>
      {open && <button type="button" className="sb-btn is-small is-duel" onClick={onDuel}>單挑！</button>}
      <button type="button" className="sb-btn is-small is-primary" onClick={onAttack}>攻擊</button>
    </div>
  </div>;
}

function UnitCard({ unit, state, profile }) {
  const cls = CLASSES[unit.cls];
  const e = effective(state, unit);
  const trait = unit.trait && TRAITS[unit.trait];
  const classTrait = cls.trait && TRAITS[cls.trait] && cls.trait !== unit.trait ? TRAITS[cls.trait] : null;
  const beats = ADVANTAGE[cls.kind], fears = Object.keys(ADVANTAGE).find(kind => ADVANTAGE[kind] === cls.kind);
  const asleep = unit.side === 'enemy' && !isAwake(state, unit) && cls.trait !== 'surrender';
  return <div className={`sb-card side-${unit.side}`}>
    <div className="sb-card-head">
      <Portrait id={portraitOf(unit, profile)} mirrored={unit.side === 'enemy'}/>
      <div>
        <b>{unitName(unit, profile)}</b>
        <small>{unit.title && unit.title !== cls.name ? `${fill(unit.title, profile)} ・ ` : ''}<span className={`sb-kind k-${cls.kind}`}>{KIND[cls.kind]}</span> {cls.name}</small>
        <small>Lv {unit.lv}{unit.side === 'player' && cls.kind !== 'civ' ? `　EXP ${unit.exp}/${LEVEL_EXP}` : ''}{asleep ? '　・守備中' : ''}</small>
      </div>
    </div>
    <div className="sb-bar is-hp"><span>兵力</span><i><em style={{ width: `${(unit.hp / unit.stats.maxHp) * 100}%` }}/></i><b>{unit.hp}/{unit.stats.maxHp}</b></div>
    {unit.stats.maxSp > 0 && <div className="sb-bar is-sp"><span>天書</span><i><em style={{ width: `${(unit.sp / unit.stats.maxSp) * 100}%` }}/></i><b>{unit.sp}/{unit.stats.maxSp}</b></div>}
    {cls.kind !== 'civ' && <dl className="sb-stats">
      <div><dt>攻擊</dt><dd>{Math.round(e.atk)}</dd></div><div><dt>防禦</dt><dd>{Math.round(e.def)}</dd></div>
      <div><dt>智力</dt><dd>{Math.round(e.int)}</dd></div><div><dt>移動</dt><dd>{e.mov}</dd></div>
      <div><dt>射程</dt><dd>{e.range[0] === e.range[1] ? e.range[0] : `${e.range[0]}–${e.range[1]}`}</dd></div>
      <div><dt>地形</dt><dd>{e.terrain.name}{e.terrain.def ? ` ${e.terrain.def > 0 ? '+' : ''}${Math.round(e.terrain.def * 100)}%` : ''}</dd></div>
    </dl>}
    {beats && <p className="sb-card-line">剋制 <b>{KIND_NAME[beats]}</b>・怕 <b>{KIND_NAME[fears]}</b></p>}
    {[trait, classTrait].filter(Boolean).map(item => <p key={item.name} className="sb-card-line"><b>【{item.name}】</b>{item.text}</p>)}
    {unit.equip && <p className="sb-card-line"><b>【{EQUIPS[unit.equip].name}】</b>{EQUIPS[unit.equip].text}</p>}
    {unit.buffs?.map(buff => <p key={buff.type} className="sb-card-line is-buff">{buff.type === 'rally' ? `鼓舞：攻擊 +${Math.round(buff.amount * 100)}%` : '動搖：攻擊 −10%'}</p>)}
    {cls.kind === 'civ' && <p className="sb-card-line">{cls.blurb}</p>}
  </div>;
}

function TerrainCard({ state, spot }) {
  if (!spot) return <div className="sb-card is-empty"><p>點選部隊查看能力。</p><p className="sb-muted">滑鼠移到格子上，可以看到地形資訊。</p></div>;
  const t = terrainAt(state.map, spot.x, spot.y);
  return <div className="sb-card is-terrain">
    <b>{t.name} <small lang="en">{t.en}</small></b>
    <p>步兵移動 {t.cost.foot ?? '✕'}・騎兵移動 {t.cost.horse ?? '✕'}</p>
    <p>防禦 {t.def ? `${t.def > 0 ? '+' : ''}${Math.round(t.def * 100)}%` : '—'}{t.heal ? `・每回合恢復 ${Math.round(t.heal * 100)}%` : ''}{t.high ? '・弓兵射程 +1' : ''}</p>
  </div>;
}

function Dialog({ lines, profile, onDone }) {
  const [index, setIndex] = useState(0);
  const line = lines[index];
  const speaker = speakerOf(line.who, profile);
  const typer = useTypewriter(fill(line.text, profile), 22);
  const next = () => {
    if (!typer.done) { typer.finish(); return; }
    play('select');
    if (index + 1 < lines.length) setIndex(index + 1);
    else onDone();
  };
  useEffect(() => {
    const onKey = event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); next(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return <div className="sb-modal is-dialog" onClick={next}>
    <div className={`sb-dialog is-${speaker.side} ${speaker.narrator ? 'is-narrator' : ''}`}>
      {speaker.portrait && <Portrait id={speaker.portrait} mirrored={speaker.side === 'right'}/>}
      <div className="sb-dialog-box">
        {speaker.name && <span className="sb-story-name">{line.think ? `${speaker.name}（心想）` : speaker.name}</span>}
        <p>{line.think ? `（${typer.shown}${typer.done ? '）' : ''}` : typer.shown}{typer.done && <i className="sb-next-mark" aria-hidden="true">▼</i>}</p>
      </div>
    </div>
  </div>;
}

function LevelUp({ data, profile, onDone }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 3200);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const names = { maxHp: '兵力', atk: '攻擊', def: '防禦', int: '智力', maxSp: '天書值' };
  return <div className="sb-modal is-soft" onClick={onDone}>
    <div className="sb-levelup">
      <Portrait id={portraitOf(data.unit, profile)}/>
      <div>
        <small>LEVEL UP</small>
        <h3>{unitName(data.unit, profile)} <b>Lv {data.lv}</b></h3>
        <ul>{Object.entries(data.gains).filter(([, gain]) => gain > 0).map(([stat, gain]) => <li key={stat}>{names[stat]} <b>+{gain}</b></li>)}</ul>
        {data.learned?.length > 0 && <p className="sb-learned">天書浮現新的策略：{data.learned.map(id => `「${SPELLS[id].name}」`).join('')}</p>}
      </div>
    </div>
  </div>;
}

function Goals({ scenario, state, goals, onClose }) {
  return <div className="sb-modal" onClick={onClose}><div className="sb-sheet is-small sb-goals" onClick={event => event.stopPropagation()}>
    <header><small>{scenario.chapter}</small><h3>{scenario.title}</h3><button type="button" className="sb-close" onClick={onClose} aria-label="關閉">✕</button></header>
    <p><b className="is-win">勝利</b>{scenario.objectives.win}</p>
    <p><b className="is-lose">敗北</b>{scenario.objectives.lose}</p>
    <h4>額外目標（影響評價）</h4>
    <ul>{goals.map(goal => {
      const ok = goal.check(state);
      return <li key={goal.id} className={ok ? 'is-ok' : 'is-off'}><i>{ok ? '✓' : '·'}</i>{goal.text}</li>;
    })}</ul>
    <p className="sb-muted">天命（悔棋）剩餘：{state.undo === Infinity ? '無限' : `${state.undo} 次`}・{state.treasure ? (state.treasure.found ? '寶物已找到' : '戰場某處藏有寶物') : ''}</p>
  </div></div>;
}
