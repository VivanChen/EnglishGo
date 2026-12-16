import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { makeSeed } from '../../doodle-brawl/engine/rng.js';
import { ADVANTAGE, CLASSES, MOUNTS, TRAITS } from '../data/classes.js';
import { career, hasOwnLine } from '../data/progression.js';
import { GEAR, MAX_GEAR_LEVEL, SLOT_NAME, gearLabel, gearNeed, gearStats } from '../data/gear.js';
import { BIND_SLOW, EQUIPS, ITEMS, SPELLS, SPELL_POWER, learnedSpells } from '../data/spells.js';
import { MOMENTUM_MAX, TACTICS, tacticFor, tacticOf, tacticTitle } from '../data/tactics.js';
import { artOf, backdropOf } from '../data/battleArts.js';
import { enemyMoveRange, isAwake, tauntedBy, threatMap } from '../engine/ai.js';
import {
  aiStep, attackUnit, canAct, canEvacuate, cancelMove, castSpell, commandable, duelEntry, duelFor, endPlayerPhase, escorted, evacuateUnit,
  itemTargets, moveRange, moveUnit, recruitTargets, recruitUnit, resolveDuel, scenarioOf, spellTargets, standingAltars, strikeSpot,
  openWinches, tacticReady, tacticTargets, useItem, useTactic, waitUnit, damSpots, floodDanger, turncoatOf, willing,
} from '../engine/battle.js';
import { BROTHERS, COMMAND, DESPERATE, DRUNK, FLANK, FLOOD, FURY, INSIGHT, LEVEL_EXP, LOCK, MOUNT_MOV, PANIC, RED_HARE, UNHORSED, WARD, bogged, commandedBy, foresightOf, locked, peerlessShare, canCast, effective, inRange, previewAttack, spellAmount, thunderSplash, warded } from '../engine/combat.js';
import { UNITS } from '../data/units.js';
import { key, living, terrainAt, terrainKey, tilesWithin, unitAt } from '../engine/grid.js';
import { HEADING, WIND_ARROWS, WIND_NAMES, burnable, fireDanger, firesArrows } from '../engine/fire.js';
import { play } from '../sound.js';
import { GameSettings } from './GameAudio.jsx';
import Duel from './Duel.jsx';
import BattleScene from './BattleScene.jsx';
import { groupExchanges } from './exchange.js';
import TacticCutin from './TacticCutin.jsx';
import { tileLooks } from './scenery.js';
import Help, { KIND } from './Help.jsx';
import WordPrompt from './WordPrompt.jsx';
import { DockBar, MapLegend, RangePicker, TroopArt, TroopList } from './BattleOrders.jsx';
import { IMG, Portrait, UnitAbilities, bannerOf, fill, portraitOf, rangeText, speakerOf, spriteOf, unitName, useTypewriter } from './common.jsx';

const DECOR = new Set(['forest', 'hill', 'mountain', 'village', 'ruins', 'camp', 'yurt', 'bigtree', 'wall', 'gate', 'shut', 'grass', 'blaze', 'altar', 'brokenaltar', 'roof', 'dike', 'wagon']);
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

// The last few turns before the turn limit are announced and shown in red.
const LATE = 3;

const foesInRange = (state, unit) => living(state).filter(other => other.side !== unit.side && inRange(state, unit, other));

export default function Battle({ initial, profile, pool, settings, onSetting, speak, onSuspend, onEnd, onQuit, onSlots }) {
  const scenario = scenarioOf(initial);
  const [state, setState] = useState(initial);
  const stateRef = useRef(initial);
  const [shown, setShown] = useState(null);
  const [busy, setBusy] = useState(true);
  const [sel, setSel] = useState(null);
  const [mode, setMode] = useState('idle');
  const [rangeView, setRangeView] = useState('move');
  const [sub, setSub] = useState(null);
  const [spellId, setSpellId] = useState(null);
  const [aim, setAim] = useState(null);
  const [hover, setHover] = useState(null);
  const [terrainSpot, setTerrainSpot] = useState(null);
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
  const [cinematic, setCinematic] = useState(null);
  // A tactic's portrait band, while it plays.
  const [banding, setBanding] = useState(null);
  // The map as the animation has it, while fire spreads or burns out.
  const [scorch, setScorch] = useState(null);
  const sceneDone = useRef(null);
  // Named officers who have already had their portrait cut-in this battle.
  const introduced = useRef(new Set());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; sceneDone.current?.(); };
  }, []);
  const [panel, setPanel] = useState(null);
  const [motion, setMotion] = useState({});
  const [tile, setTile] = useState(56);
  const [zoomed, setZoomed] = useState(false);
  // Upright phones fold the orders panel under the map (see .sb-dock).
  const [docked, setDocked] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [peek, setPeek] = useState(false);
  const scroller = useRef(null);
  const board = useRef(null);
  const field = useRef(null);
  const sidebar = useRef(null);
  const beforeMove = useRef(null);
  const started = useRef(false);
  const cameraReady = useRef(false);
  const log = useRef({ levelups: [], words: [], gearups: [] });
  const holder = useRef({ rng: makeSeed() });
  const recent = useRef([]);
  const speed = settings.speed || 1;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  // Fast-forward for the rest of one enemy phase: triple pace, no close-ups.
  const [rushing, setRushing] = useState(false);
  const rush = useRef(false);
  const setRush = useCallback(value => { rush.current = value; setRushing(value); }, []);
  // Whose phase the banners last announced: the board state only catches up
  // once the animation, and any lines in it, are done.
  const [shownPhase, setShownPhase] = useState('player');
  const pace = useCallback(() => speedRef.current * (rush.current ? 3 : 1), []);
  const wait = useCallback(ms => new Promise(resolve => setTimeout(resolve, ms / pace())), [pace]);
  const lastTurns = useCallback(turn => {
    const left = scenario.turnLimit ? scenario.turnLimit - turn + 1 : Infinity;
    return left === 1 ? '・最後一回合！' : left <= LATE ? `・最後 ${left} 回合` : '';
  }, [scenario]);

  const units = shown || state.units;
  const selected = sel ? byUid(state, sel) : null;
  const modal = Boolean(dialog || tip || prompt || duel || panel || levelup);
  const planning = mode === 'select' || mode === 'inspect';
  useLayoutEffect(() => {
    if (sidebar.current) sidebar.current.scrollTop = 0;
  }, [sel, mode, sub, aim, terrainSpot]);

  // ─── Board size ──────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return undefined;
    const fit = () => {
      const dock = Boolean(field.current) && getComputedStyle(field.current).getPropertyValue('--sb-dock').trim() === '1';
      setDocked(dock);
      // Scrollbars and overhanging sprites must not change the size used to fit the map.
      let width = el.offsetWidth - 16, height = el.offsetHeight - 16;
      if (dock) {
        // Fit the map to the space it has while the panel is folded, so opening
        // the panel scrolls the map instead of shrinking it.
        const pad = getComputedStyle(el), px = name => parseFloat(pad[name]) || 0;
        width = el.offsetWidth - px('paddingLeft') - px('paddingRight');
        height = el.offsetHeight + (sidebar.current?.offsetHeight || 0) - px('paddingTop') - px('paddingBottom');
      }
      const size = Math.floor(Math.min(width / state.map.w, height / state.map.h));
      if (size > 0) setTile(zoomed ? Math.max(48, Math.round(size * 1.5)) : size);
    };
    fit();
    if (typeof ResizeObserver !== 'function') return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(el, { box: 'border-box' });
    return () => observer.disconnect();
  }, [state.map.w, state.map.h, zoomed]);

  const focus = useCallback(unit => {
    const el = scroller.current;
    if ((!zoomed && !docked) || !el || !board.current || !unit) return;
    const mapBox = board.current.getBoundingClientRect(), viewBox = el.getBoundingClientRect();
    const cx = mapBox.left - viewBox.left + (unit.x + 0.5) * tile;
    const cy = mapBox.top - viewBox.top + (unit.y + 0.5) * tile;
    const { clientWidth, clientHeight } = el;
    const margin = tile * 1.5;
    if (cx < margin || cx > clientWidth - margin || cy < margin || cy > clientHeight - margin) {
      el.scrollTo?.({ left: el.scrollLeft + cx - clientWidth / 2, top: el.scrollTop + cy - clientHeight / 2, behavior: 'instant' });
    }
  }, [tile, zoomed, docked]);

  useEffect(() => {
    if (busy || cameraReady.current || state.phase !== 'player') return;
    const ready = living(state).filter(unit => commandable(unit) && !unit.acted);
    focus(ready.find(unit => unit.id === 'liubei') || ready[0]);
    cameraReady.current = true;
  }, [busy, focus, state]);

  // ─── Pop-ups the animation waits on ─────────────────────────────────────
  const say = useCallback(lines => new Promise(resolve => setDialog({ lines, resolve })), []);
  const showTip = useCallback((text, kind = 'tip') => new Promise(resolve => setTip({ text, kind, resolve })), []);
  const float = useCallback((unit, text, kind) => {
    const id = `${Date.now()}-${Math.random()}`;
    setFloats(list => [...list, { id, x: unit.x, y: unit.y, text, kind }]);
    setTimeout(() => setFloats(list => list.filter(item => item.id !== id)), 1100);
  }, []);
  // Which way each unit looks: 1 (the way the art is drawn) or -1, mirrored.
  // Units turn as they walk and to face whoever they fight.
  const [facing, setFacing] = useState({});
  const face = useCallback((uid, dx) => {
    if (dx) setFacing(current => (current[uid] === Math.sign(dx) ? current : { ...current, [uid]: Math.sign(dx) }));
  }, []);
  const burst = useCallback((x, y, kind) => {
    const id = `${Date.now()}-${Math.random()}`;
    setEffects(list => [...list, { id, x, y, kind }]);
    setTimeout(() => setEffects(list => list.filter(item => item.id !== id)), 1000);
  }, []);

  // ─── Animating what an action did ───────────────────────────────────────
  // Battle scenes and portrait bands play unless the player turned them off or wants calm.
  const cinema = useCallback(() => settings.cinema !== false && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    && document.documentElement.dataset.egCalm !== 'true', [settings.cinema]);
  const tacticTip = useRef(settings.tacticTip);
  const animate = useCallback(async next => {
    const work = stateRef.current.units.map(unit => ({ ...unit }));
    const known = new Set(work.map(unit => unit.uid));
    for (const unit of next.units) if (!known.has(unit.uid)) work.push({ ...unit, hidden: true });
    const find = uid => work.find(unit => unit.uid === uid);
    const push = () => setShown(work.map(unit => ({ ...unit })));
    let painted = null;
    const paint = (spots, terrain) => {
      painted ||= stateRef.current.map.tiles.map(row => [...row]);
      for (const { x, y } of spots) painted[y][x] = terrain;
      setScorch(painted.map(row => [...row]));
    };
    push();
    // One blow on the map, without the battle scene: a lunge, a flash, a number.
    const strikeOnMap = async fx => {
      const unit = find(fx.uid), target = find(fx.target);
      if (!unit || !target) return;
      focus(target);
      // The two turn to face each other before the blow.
      face(unit.uid, target.x - unit.x);
      face(target.uid, unit.x - target.x);
      const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
      setMotion({ [unit.uid]: { lunge: [dx, dy] } });
      await wait(fx.duel ? 260 : 150);
      target.hp = Math.max(0, target.hp - fx.dmg);
      push();
      setMotion({ [unit.uid]: { lunge: [dx, dy] }, [target.uid]: { hurt: true } });
      float(target, fx.crit ? `${fx.dmg}!` : `${fx.dmg}`, fx.crit ? 'crit' : 'dmg');
      if (fx.counter) float(unit, fx.spared ? '手下留情' : '反擊', 'note');
      if (fx.follow) float(unit, '連斬', 'note');
      else if (fx.support) float(unit, '援護', 'note');
      else if (fx.flank) float(unit, `圍攻 +${Math.round(fx.flank * FLANK * 100)}%`, 'note');
      if (fx.crit || fx.sweep) burst(target.x, target.y, 'slash');
      play(fx.duel || fx.crit ? 'crit' : 'hit');
      await wait(fx.counter ? 430 : fx.sweep ? 380 : 520);
      setMotion({});
    };
    // A strategy on the map: a burst on the target and its number.
    const spellOnMap = async fx => {
      const unit = find(fx.uid), target = find(fx.target);
      if (!unit || !target) return;
      focus(target);
      const kind = fx.spell === 'talisman' ? 'heal' : fx.spell;
      // A revived officer stands up again beside the strategist.
      if (fx.spell === 'revive') Object.assign(target, { out: false, fading: false, hp: 0, x: fx.x, y: fx.y });
      burst(target.x, target.y, kind);
      play({ fire: 'fire', thunder: 'thunder', rally: 'rally', bind: 'primed', revive: 'levelup' }[kind] || 'heal');
      await wait(fx.splash ? 120 : 320);
      if (fx.spell === 'fire' || fx.spell === 'thunder') { target.hp = Math.max(0, target.hp - fx.amount); setMotion({ [target.uid]: { hurt: true } }); float(target, `${fx.amount}`, fx.power > 1 ? 'crit' : 'dmg'); }
      else if (fx.spell === 'rally') float(target, `攻擊 +${Math.round(fx.amount * 100)}%`, 'buff');
      else if (fx.spell === 'bind') float(target, fx.hold === 'root' ? `定身 ${fx.turns} 回合` : `移動 −${BIND_SLOW}`, 'buff');
      else { target.hp = Math.min(target.stats.maxHp, target.hp + fx.amount); float(target, `+${fx.amount}`, 'heal'); }
      push();
      await wait(620);
      setMotion({});
    };
    // A blow, its second cut and the counter play as one battle scene.
    for (const fx of groupExchanges(next.fx || [])) {
      if (!mounted.current) return;
      const unit = fx.uid ? find(fx.uid) : null;
      const target = fx.target ? find(fx.target) : null;
      switch (fx.type) {
        case 'phase':
          setShownPhase(fx.phase);
          if (fx.phase === 'player') setRush(false);
          setBanner({
            title: fx.phase === 'player' ? `第 ${fx.turn} 回合` : fx.phase === 'ally' ? '友軍行動' : '敵軍行動',
            sub: fx.phase === 'player' ? `我軍行動${lastTurns(fx.turn)}` : fx.phase === 'ally' ? `第 ${fx.turn} 回合・由電腦指揮` : `第 ${fx.turn} 回合`,
            side: fx.phase,
          });
          play(fx.phase === 'enemy' ? 'enemy' : 'phase');
          await wait(1050);
          setBanner(null);
          break;
        case 'move':
          if (!unit) break;
          focus(unit);
          setMotion({ [unit.uid]: { walk: true } });
          for (const point of fx.path.slice(1)) {
            face(unit.uid, point.x - unit.x);
            unit.x = point.x; unit.y = point.y;
            push();
            play('step');
            await wait(unit.side === 'player' ? 80 : 115);
          }
          setMotion({});
          await wait(60);
          break;
        case 'exchange': {
          const striker = find(fx.uid), struck = find(fx.target);
          if (!striker || !struck) break;
          if (!rush.current && cinema()) {
            focus(struck);
            face(striker.uid, struck.x - striker.x);
            face(struck.uid, striker.x - struck.x);
            await new Promise(resolve => {
              const done = () => {
                if (sceneDone.current !== done) return;
                sceneDone.current = null;
                if (mounted.current) setCinematic(null);
                resolve();
              };
              sceneDone.current = done;
              // A famous general's portrait cuts in on his first blow of the
              // battle and on every critical hit after that.
              const cutins = fx.beats.map(beat => {
                const actor = find(beat.uid);
                const cut = Boolean(actor) && !beat.counter && !beat.follow && !beat.support && artOf(actor).signature
                  && (beat.crit || !introduced.current.has(actor.uid));
                if (cut) introduced.current.add(actor.uid);
                return cut;
              });
              // The enemy stands on the left, our side (and our allies) on the right.
              const left = striker.side === 'enemy' ? striker : struck;
              const right = left === striker ? struck : striker;
              // Sworn brothers joining the blow (the Peach Garden oath) ride in as helpers.
              const helpers = [...new Set(fx.beats.map(beat => beat.uid))]
                .filter(uid => uid !== left.uid && uid !== right.uid).map(find).filter(Boolean).map(unit => ({ ...unit }));
              for (const helper of helpers) face(helper.uid, struck.x - helper.x);
              setCinematic({
                left: { ...left }, right: { ...right }, helpers, beats: fx.beats, cutins, pace: pace(), seed: next.turn || 0,
                terrain: backdropOf(terrainKey(next.map, struck.x, struck.y)), onDone: done,
              });
            });
            if (!mounted.current) return;
            for (const beat of fx.beats) {
              const hurt = find(beat.target);
              if (hurt) hurt.hp = Math.max(0, hurt.hp - beat.dmg);
            }
            push();
            const spared = fx.beats.find(beat => beat.spared);
            if (spared) { float(find(spared.uid), '手下留情', 'note'); await wait(450); }
            break;
          }
          // Without the scene, each blow lands on the map in turn.
          for (const beat of fx.beats) await strikeOnMap(beat);
          break;
        }
        case 'hit':
          // A sweep's blows land on the map, one after another, right after its band.
          await strikeOnMap(fx);
          break;
        case 'spell':
          // Strategies on our own side, and a thunderbolt's splash, play on the map.
          await spellOnMap(fx);
          break;
        case 'casting': {
          // A strategy cast at a foe gets the battle scene: the Skybook's chant, then the strategy.
          const [cast] = fx.beats;
          const caster = find(fx.uid), foe = find(fx.target);
          if (!caster || !foe) break;
          if (rush.current || !cinema()) { await spellOnMap(cast); break; }
          focus(foe);
          face(caster.uid, foe.x - caster.x);
          face(foe.uid, caster.x - foe.x);
          await new Promise(resolve => {
            const done = () => {
              if (sceneDone.current !== done) return;
              sceneDone.current = null;
              if (mounted.current) setCinematic(null);
              resolve();
            };
            sceneDone.current = done;
            const left = caster.side === 'enemy' ? caster : foe;
            const right = left === caster ? foe : caster;
            setCinematic({
              left: { ...left }, right: { ...right }, helpers: [], beats: fx.beats, cutins: [], pace: pace(), seed: next.turn || 0,
              terrain: backdropOf(terrainKey(next.map, foe.x, foe.y)), onDone: done,
            });
          });
          if (!mounted.current) return;
          if (cast.spell !== 'bind') foe.hp = Math.max(0, foe.hp - cast.amount);
          push();
          if (cast.spell === 'bind') { float(foe, cast.hold === 'root' ? `定身 ${cast.turns} 回合` : `移動 −${BIND_SLOW}`, 'buff'); await wait(450); }
          break;
        }
        case 'heal':
          if (!unit) break;
          unit.hp = Math.min(unit.stats.maxHp, unit.hp + fx.amount);
          push();
          float(unit, `+${fx.amount}`, 'heal');
          if (fx.source === 'seal') float(unit, '玉璽', 'note');
          if (fx.source === 'herb') { burst(unit.x, unit.y, 'heal'); play('heal'); await wait(650); } else await wait(140);
          break;
        case 'guard':
          if (!unit) break;
          focus(unit);
          burst(unit.x, unit.y, 'rally');
          float(unit, '天書護主', 'buff');
          play('levelup');
          await wait(550);
          await showTip(`無字天書忽然發出金光，替${unitName(unit, profile)}擋下了致命的一擊！兵力只剩 1，快退到安全的地方——這一戰，天書不會再護主了。`);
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
          await new Promise(resolve => setLevelup({ unit: { ...unit, lv: fx.lv }, gains: fx.gains, learned: fx.learned, promotion: fx.promotion, tactic: fx.tactic, tacticName: fx.tacticName, resolve }));
          break;
        case 'retreat':
          if (!unit) break;
          unit.fading = true;
          burst(unit.x, unit.y, 'smoke');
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
          for (const uid of fx.uids) { const spawned = find(uid); if (spawned) { spawned.hidden = false; spawned.arriving = true; burst(spawned.x, spawned.y, fx.conjured ? 'paper' : 'smoke'); } }
          push();
          focus(find(fx.uids[0]));
          play('spawn');
          await wait(750);
          for (const uid of fx.uids) { const spawned = find(uid); if (spawned) spawned.arriving = false; }
          break;
        case 'panic':
          play('gong');
          for (const uid of fx.uids) {
            const foe = find(uid);
            if (!foe) continue;
            foe.buffs = [...(foe.buffs || []).filter(buff => buff.type !== 'panic'), { type: 'panic', turns: 2 }];
            burst(foe.x, foe.y, 'smoke');
            float(foe, '混亂', 'debuff');
          }
          push();
          await wait(1000);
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
        case 'flee':
          if (!unit) break;
          focus(unit);
          float(unit, fx.text || '逃走了', 'debuff');
          unit.fading = true;
          push();
          play('retreat');
          await wait(650);
          unit.out = true;
          push();
          break;
        case 'challenge':
          if (!unit || !target) break;
          focus(target);
          face(unit.uid, target.x - unit.x);
          face(target.uid, unit.x - target.x);
          float(unit, '單挑！', 'buff');
          play('crit');
          await wait(700);
          break;
        case 'desperate':
          if (!unit) break;
          focus(unit);
          unit.buffs = [...(unit.buffs || []).filter(buff => buff.type !== 'panic' && buff.type !== 'desperate'), { type: 'desperate', turns: 1 }];
          burst(unit.x, unit.y, 'smoke');
          float(unit, '死戰', 'dmg');
          push();
          play('enemy');
          await wait(800);
          break;
        case 'open':
          focus(fx.tiles[0]);
          paint(fx.tiles, 'gate');
          for (const spot of fx.tiles) burst(spot.x, spot.y, 'smoke');
          play('gong');
          setBanner({ title: '城門大開', sub: '大軍可以從城門殺進去了', side: 'player' });
          await wait(1300);
          setBanner(null);
          break;
        // One of ours turned the winch: the gate swings shut again.
        case 'close':
          focus(fx.tiles[0]);
          paint(fx.tiles, 'shut');
          for (const spot of fx.tiles) burst(spot.x, spot.y, 'smoke');
          if (unit) float(unit, '關門', 'buff');
          play('gong');
          setBanner({ title: '城門關上了', sub: fx.sub || '城外的敵軍再也進不來了', side: 'player' });
          await wait(1300);
          setBanner(null);
          break;
        // Our borrowed banners come down (scenario.ruse): we struck first, or they saw through us.
        case 'reveal':
          for (const uid of fx.uids || []) {
            const ours = find(uid);
            if (ours) ours.buffs = (ours.buffs || []).filter(buff => buff.type !== 'disguise');
          }
          push();
          play('gong');
          setBanner(fx.how === 'seen'
            ? { title: '計謀被識破了', sub: '敵軍認出了我們，開始反擊', side: 'enemy' }
            : { title: '撕下曹軍旗號', sub: '我軍搶先動手，殺他個措手不及！', side: 'player' });
          await wait(1300);
          setBanner(null);
          break;
        // A cold arrow out of hiding (an event): it never takes the last of the target's troops.
        case 'shot':
          if (!unit || !target) break;
          focus(target);
          face(unit.uid, target.x - unit.x);
          setMotion({ [unit.uid]: { lunge: [Math.sign(target.x - unit.x), Math.sign(target.y - unit.y)] } });
          play('hit');
          await wait(260);
          target.hp = Math.max(1, target.hp - fx.dmg);
          push();
          setMotion({ [target.uid]: { hurt: true } });
          burst(target.x, target.y, 'slash');
          float(target, `${fx.dmg}!`, 'crit');
          play('crit');
          await wait(650);
          setMotion({});
          break;
        case 'buff':
          if (!unit) break;
          focus(unit);
          unit.buffs = [...(unit.buffs || []).filter(buff => buff.type !== fx.buff.type), fx.buff];
          push();
          burst(unit.x, unit.y, 'rally');
          float(unit, fx.buff.type === 'rally' ? `怒氣 +${Math.round(fx.buff.amount * 100)}%` : '振奮', 'buff');
          play('rally');
          await wait(700);
          break;
        // Hou Cheng has led the Red Hare away.
        case 'unhorse':
          if (!unit) break;
          focus(unit);
          unit.move = 'foot';
          unit.buffs = [...(unit.buffs || []).filter(buff => buff.type !== 'unhorsed'), { type: 'unhorsed', turns: 999 }];
          push();
          burst(unit.x, unit.y, 'smoke');
          float(unit, '失去赤兔馬', 'debuff');
          play('retreat');
          await wait(900);
          break;
        // An officer talked over to our side.
        case 'defect':
          if (!unit) break;
          focus(unit);
          if (fx.by) face(fx.by, unit.x - (find(fx.by)?.x ?? unit.x));
          float(unit, '倒戈！', 'buff');
          burst(unit.x, unit.y, 'primed');
          push();
          play('flag');
          await wait(800);
          Object.assign(unit, { side: 'player', ally: true, turncoat: false, acted: true });
          push();
          await wait(250);
          break;
        // The dike breaks and the river comes in.
        case 'dam':
          focus(fx.tiles[0]);
          paint(fx.tiles, 'breach');
          for (const spot of fx.tiles) burst(spot.x, spot.y, 'splash');
          if (unit) float(unit, '決堤！', 'buff');
          play('gong');
          setBanner({ title: '決堤了', sub: '大水灌進城裡，水位每回合上漲', side: 'flood' });
          await wait(1400);
          setBanner(null);
          break;
        case 'flood': {
          for (const to of ['flood', 'roof']) {
            const spots = fx.tiles.filter(spot => spot.to === to);
            if (spots.length) paint(spots, to);
          }
          const mid = fx.tiles[Math.floor(fx.tiles.length / 2)];
          if (mid) focus(mid);
          for (const spot of fx.tiles.filter((_, i) => i % 4 === 0)) burst(spot.x, spot.y, 'splash');
          play('wind');
          setBanner({ title: `水位 ${fx.level}／${fx.max}`, sub: fx.level >= fx.max ? '大水漲到最高了' : '站在水裡的部隊會損失兵力，百姓會被沖走', side: 'flood' });
          await wait(1200);
          setBanner(null);
          break;
        }
        case 'soak':
          if (!unit) break;
          unit.hp = Math.max(0, unit.hp - fx.dmg);
          setMotion({ [unit.uid]: { hurt: true } });
          burst(unit.x, unit.y, 'splash');
          float(unit, `${fx.dmg}`, 'dmg');
          push();
          await wait(380);
          setMotion({});
          break;
        case 'sober':
          if (!unit) break;
          focus(unit);
          unit.buffs = (unit.buffs || []).filter(buff => buff.type !== 'drunk');
          push();
          burst(unit.x, unit.y, 'heal');
          float(unit, '酒醒了！', 'buff');
          await wait(650);
          break;
        case 'plunder':
          // A village burns; a wagon is only stripped bare.
          burst(fx.x, fx.y, fx.terrain === 'wagon' ? 'treasure' : 'burn');
          play(fx.terrain === 'wagon' ? 'pick' : 'burn');
          await wait(800);
          break;
        case 'altar': {
          focus(fx);
          paint([{ x: fx.x, y: fx.y }], 'brokenaltar');
          burst(fx.x, fx.y, 'altar');
          play('altar');
          if (unit) float(unit, '潑血破壇', 'buff');
          await wait(650);
          // Its paper soldiers flutter down into scraps.
          for (const uid of fx.uids) { const paper = find(uid); if (paper) { paper.fading = true; burst(paper.x, paper.y, 'paper'); } }
          push();
          if (fx.uids.length) await wait(650);
          for (const uid of fx.uids) { const paper = find(uid); if (paper) paper.out = true; }
          push();
          setBanner({ title: fx.left ? '法壇已破' : '妖術已破', sub: fx.left ? `還剩 ${fx.left} 座法壇` : '張寶的妖術護體消失了', side: 'altar' });
          await wait(1300);
          setBanner(null);
          break;
        }
        case 'wind':
          play('wind');
          setBanner({ title: '起風了', sub: `${WIND_NAMES[fx.wind]}・火勢會往${HEADING[fx.wind]}延燒`, side: 'wind' });
          await wait(1500);
          setBanner(null);
          break;
        case 'ignite':
          focus(fx.tiles[0]);
          paint(fx.tiles, 'blaze');
          for (const spot of fx.tiles) burst(spot.x, spot.y, 'burn');
          play('burn');
          await wait(fx.tiles.length > 1 ? 750 : 500);
          break;
        case 'burnout':
          paint(fx.tiles, 'ashes');
          await wait(220);
          break;
        case 'burn':
          if (!unit) break;
          if (fx.fireproof) { float(unit, '火浣布護身', 'note'); await wait(450); break; }
          if (fx.dmg) {
            unit.hp = Math.max(0, unit.hp - fx.dmg);
            setMotion({ [unit.uid]: { hurt: true } });
            float(unit, `${fx.dmg}`, 'dmg');
          }
          if (fx.panic) unit.buffs = [...(unit.buffs || []).filter(buff => buff.type !== 'panic'), { type: 'panic', turns: 2 }];
          push();
          await wait(fx.dmg ? 260 : 120);
          if (fx.panic) float(unit, '混亂', 'debuff');
          await wait(fx.dmg ? 220 : 380);
          setMotion({});
          break;
        case 'gearup':
          if (!unit) break;
          log.current.gearups.push({ id: unit.id, item: fx.item, lv: fx.lv });
          play('levelup');
          float(unit, `${GEAR[fx.item]?.name} Lv${fx.lv}`, 'exp');
          await wait(500);
          break;
        case 'loot': {
          const item = GEAR[fx.item];
          play('treasure');
          if (unit) burst(unit.x, unit.y, 'treasure');
          await showTip(`繳獲${unit ? `${unitName(unit, profile)}的` : ''}「${item.name}」（${gearStats({ item: fx.item, lv: 1 })}）！${item.text}打贏這一戰，就能在「部隊整備」裡裝備。`, 'loot');
          break;
        }
        case 'treasure': {
          play('treasure');
          if (unit) burst(unit.x, unit.y, 'treasure');
          const equip = EQUIPS[fx.item], item = ITEMS[fx.item];
          const detail = equip ? (fx.equipped ? `已裝備。${equip.text}` : '寶物庫已有這件寶物。') : item?.text || '';
          await showTip(`${unit ? unitName(unit, profile) : ''}找到了「${(equip || item)?.name || fx.item}」！${detail}`, 'treasure');
          break;
        }
        case 'fury':
          // Cao Cao's ambition: another of his men down, another notch on his blade.
          if (!unit) break;
          unit.fury = fx.stacks;
          push();
          focus(unit);
          float(unit, `奸雄・攻擊 +${Math.round(fx.stacks * FURY * 100)}%`, 'buff');
          burst(unit.x, unit.y, 'rally');
          play('roar');
          await wait(650);
          break;
        case 'primed': {
          if (!unit) break;
          unit.momentum = MOMENTUM_MAX;
          push();
          float(unit, '戰法就緒', 'buff');
          burst(unit.x, unit.y, 'primed');
          play('primed');
          await wait(520);
          // The first full gauge of the campaign explains itself.
          if (unit.side === 'player' && !tacticTip.current) {
            tacticTip.current = true;
            onSetting?.('tacticTip', true);
            const tactic = TACTICS[tacticOf(unit)];
            await showTip(`${unitName(unit, profile)}的「氣勢」滿了！選他行動時，指令裡的「${tactic.name}」就能發動：${tactic.text}關羽、張飛、劉備和軍師各有一招戰法，打仗、施法、挨打都會累積氣勢。`);
          }
          break;
        }
        case 'tactic': {
          if (!unit) break;
          focus(unit);
          unit.momentum = 0;
          push();
          const tactic = { ...TACTICS[fx.tactic], grade: fx.grade || 0 };
          play('tactic');
          if (cinema()) {
            await new Promise(resolve => {
              const done = () => {
                if (sceneDone.current !== done) return;
                sceneDone.current = null;
                if (mounted.current) setBanding(null);
                resolve();
              };
              sceneDone.current = done;
              setBanding({ unit: { ...unit }, tactic: fx.tactic, duration: 1700 / pace(), onDone: done });
            });
            if (!mounted.current) return;
          } else {
            setBanner({ title: tacticTitle(tactic), sub: `${unitName(unit, profile)}・戰法`, side: 'tactic' });
            await wait(1050);
            setBanner(null);
          }
          burst(unit.x, unit.y, tactic.kind === 'ward' ? 'ward' : 'primed');
          await wait(220);
          break;
        }
        case 'roar': {
          if (unit) burst(unit.x, unit.y, 'roar');
          play('roar');
          setMotion(Object.fromEntries(fx.uids.map(uid => [uid, { hurt: true }])));
          await wait(320);
          for (const uid of fx.uids) {
            const foe = find(uid);
            if (!foe) continue;
            foe.buffs = [...(foe.buffs || []).filter(buff => buff.type !== 'panic' && buff.type !== 'taunt'),
              { type: 'panic', turns: 2, ...(fx.panic ? { amount: fx.panic } : {}) }, { type: 'taunt', by: fx.uid, turns: 2 }];
            float(foe, '混亂', 'debuff');
          }
          if (unit && fx.guard) {
            unit.buffs = [...(unit.buffs || []).filter(buff => buff.type !== 'shield'), { type: 'shield', amount: fx.guard, turns: 1 }];
            float(unit, '怒目', 'buff');
          }
          push();
          await wait(900);
          setMotion({});
          break;
        }
        case 'inspire':
          if (!target) break;
          focus(target);
          target.acted = false;
          if (fx.healed) target.hp = Math.min(target.stats.maxHp, target.hp + fx.healed);
          if (fx.rally) target.buffs = [...(target.buffs || []).filter(buff => buff.type !== 'rally'), { type: 'rally', amount: fx.rally, turns: 1 }];
          push();
          burst(target.x, target.y, 'primed');
          float(target, fx.healed ? `再動！ +${fx.healed}` : '再動！', 'buff');
          play('rally');
          await wait(800);
          break;
        case 'ward':
          for (const uid of fx.uids) {
            const ally = find(uid);
            if (!ally) continue;
            ally.buffs = [...(ally.buffs || []).filter(buff => buff.type !== 'shield'), { type: 'shield', amount: fx.cut || TACTICS.ward.cut, turns: fx.turns || 1 }];
            burst(ally.x, ally.y, 'ward');
            float(ally, '護陣', 'buff');
          }
          push();
          play('heal');
          await wait(850);
          break;
        default:
          break;
      }
    }
    stateRef.current = next;
    setState(next);
    setShown(null);
    setScorch(null);
    setMotion({});
  }, [focus, float, burst, face, say, showTip, wait, pace, setRush, lastTurns, profile, cinema, onSetting]);

  const finishBattle = useCallback(async next => {
    setRush(false);
    const won = next.outcome === 'victory';
    play(won ? 'win' : 'lose');
    setBanner({ title: won ? '勝　利' : '敗　北', sub: next.reason, side: won ? 'win' : 'lose', big: true });
    await new Promise(resolve => setTimeout(resolve, 2200));
    if (mounted.current) onEnd(next, log.current);
  }, [onEnd, setRush]);

  const run = useCallback(async next => {
    setBusy(true);
    await animate(next);
    if (!mounted.current) return;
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

  // The ally and enemy phases play themselves, one unit at a time. An ally
  // who gets a duel stops the phase: the player fights it for them.
  const allyDuel = useRef(null);
  useEffect(() => {
    if (busy || panel || duel || state.outcome || state.phase === 'player') return undefined;
    if (state.pendingDuel) {
      const asked = `${state.turn}:${state.pendingDuel.hero}:${state.pendingDuel.foe}`;
      if (allyDuel.current === asked) return undefined;
      allyDuel.current = asked;
      const hero = byUid(state, state.pendingDuel.hero), foe = byUid(state, state.pendingDuel.foe);
      const entry = duelFor(state, hero, foe);
      (async () => {
        if (entry?.intro) await say(entry.intro);
        if (mounted.current) setDuel({ hero, foe, entry, ally: true });
      })();
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => { if (!cancelled) run(aiStep(stateRef.current)); }, 140 / pace());
    return () => { cancelled = true; clearTimeout(timer); };
  }, [busy, panel, duel, state, run, pace, say]);

  // ─── Selection and actions ──────────────────────────────────────────────
  const clear = () => { setSel(null); setMode('idle'); setRangeView('move'); setSub(null); setAim(null); setSpellId(null); setTerrainSpot(null); beforeMove.current = null; };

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
    focus(unit);
    setTerrainSpot(null);
    setSel(unit.uid);
    setMode(canAct(state, unit) ? 'select' : 'inspect');
    setRangeView('move');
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

  // Tapping a foe in reach: move to the chosen tile, then show the forecast.
  const strikeFrom = async (unit, spot, target) => {
    await doMove(unit, spot.x, spot.y);
    if (!mounted.current) return;
    chooseTarget('attack', null, target);
  };

  const undoMove = () => {
    if (!selected) return clear();
    const next = cancelMove(stateRef.current, selected.uid);
    stateRef.current = next;
    setState(next);
    beforeMove.current = null;
    focus(byUid(next, selected.uid));
    setMode('select');
    setRangeView('move');
    setSub(null);
    setAim(null);
    play('cancel');
  };

  // Put a unit caught mid-move back where it started, as if it never walked.
  const settle = () => {
    if (!beforeMove.current || !selected) return stateRef.current;
    const next = cancelMove(stateRef.current, selected.uid);
    stateRef.current = next;
    setState(next);
    beforeMove.current = null;
    return next;
  };

  // Picking another unit while one is still taking orders: the first one
  // steps back to where it started and the new one is picked up, so the
  // player never has to back out of the menus first.
  const switchTo = unit => {
    settle();
    setSpellId(null);
    select(unit);
  };

  // After a move, tapping somewhere else the unit could have gone from its
  // starting tile sends it there instead; tapping a foe it could have reached
  // walks it over to strike that one.
  const redirect = (x, y, unit) => {
    if (!selected || !beforeMove.current) return false;
    const base = cancelMove(stateRef.current, selected.uid);
    const self = byUid(base, selected.uid);
    if (unit && unit.uid !== self.uid) {
      if (unit.side !== 'enemy' || CLASSES[unit.cls].trait === 'surrender') return false;
      const spot = strikeSpot(base, self, byUid(base, unit.uid));
      if (!spot) return false;
      settle(); setSub(null); setAim(null);
      strikeFrom(self, spot, unit);
      return true;
    }
    const node = moveRange(base, self).get(key(x, y));
    if (!node || (node.blocked && !(x === self.x && y === self.y))) return false;
    settle(); setSub(null); setAim(null);
    doMove(self, x, y);
    return true;
  };

  // The troop list and the dock bar pick a unit the same way the map does.
  const pickTroop = unit => {
    if (busy || modal || (unit.uid === selected?.uid && !planning)) return;
    switchTo(unit);
  };

  const back = () => {
    if (busy || modal) return;
    if (mode === 'attack' || mode === 'spell' || mode === 'item' || mode === 'recruit' || mode === 'tactic') {
      if (aim) { setAim(null); return; }
      setMode(beforeMove.current ? 'menu' : 'select'); setSub(null); setAim(null); setSpellId(null); play('cancel'); return;
    }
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
    if (planning && rangeView === 'move') return selected.side === 'enemy' ? enemyMoveRange(state, selected) : moveRange(state, selected);
    return null;
  }, [selected, planning, rangeView, state, shown]);
  const area = useMemo(() => (reach && selected ? strikeArea(state, selected, reach) : null), [reach, selected, state]);
  const threat = useMemo(() => (showThreat && !shown ? threatMap(state) : null), [showThreat, state, shown]);
  // Smoking tiles catch fire at the next spread.
  const smoke = useMemo(() => (state.fire?.wind && !shown ? [...fireDanger(state)] : []), [state, shown]);
  // Tiles the water takes when it next rises.
  const rising = useMemo(() => (state.flood?.open && !shown ? [...floodDanger(state)] : []), [state, shown]);

  const rangeSpell = planning ? (SPELLS[rangeView] ? rangeView : null) : spellId;
  const menuAttack = mode === 'menu' && !sub && selected && CLASSES[selected.cls].range[1] > 0;
  const rangeAction = planning ? (rangeSpell ? 'spell' : rangeView) : menuAttack ? 'attack' : mode;
  const tactic = selected && rangeAction === 'tactic' ? tacticFor(selected) : null;
  const friendly = rangeSpell ? SPELLS[rangeSpell].target !== 'enemy' : mode === 'item' || tactic?.kind === 'inspire' || tactic?.kind === 'ward';
  const targets = useMemo(() => {
    if (!selected) return [];
    if (rangeAction === 'attack') return foesInRange(state, selected);
    if (rangeAction === 'spell' && rangeSpell) return spellTargets(state, selected, rangeSpell);
    if (rangeAction === 'item' && sub) return itemTargets(state, selected, sub);
    if (rangeAction === 'recruit') return recruitTargets(state, selected);
    if (rangeAction === 'tactic') return tacticTargets(state, selected);
    return [];
  }, [selected, rangeAction, rangeSpell, sub, state]);
  const targetTiles = useMemo(() => {
    if (!selected) return null;
    if (rangeAction === 'attack') return tilesWithin(state.map, selected.x, selected.y, ...effective(state, selected).range);
    if (rangeAction === 'spell' && rangeSpell) return tilesWithin(state.map, selected.x, selected.y, ...SPELLS[rangeSpell].range);
    if (mode === 'item' && sub) return tilesWithin(state.map, selected.x, selected.y, ...ITEMS[sub].range);
    if (mode === 'recruit') return tilesWithin(state.map, selected.x, selected.y, 1, 1);
    if (tactic) return tilesWithin(state.map, selected.x, selected.y, tactic.kind === 'ward' ? 0 : 1, tactic.radius);
    return null;
  }, [selected, mode, rangeAction, rangeSpell, sub, state, tactic]);

  const aimUnit = aim ? byUid(state, aim) : null;
  const chooseTarget = (action, spell, target = null) => {
    setRangeView(spell || action);
    setSpellId(spell); setMode(action); setSub(null); setAim(target?.uid || null);
    play('select');
  };

  const attack = target => commit(attackUnit(stateRef.current, selected.uid, target.uid));
  const startDuel = async target => {
    const entry = duelFor(stateRef.current, selected, target);
    if (!entry) return;
    const hero = selected;
    setAim(null);
    if (entry.intro) await say(entry.intro);
    setDuel({ hero, foe: target, entry });
  };
  const castOn = target => setPrompt({ spellId, caster: selected, target });
  const fireTactic = () => commit(useTactic(stateRef.current, selected.uid, aim));
  const actOn = (target, pointer) => {
    if (!targets.some(other => other.uid === target.uid)) return false;
    if (mode === 'attack' || mode === 'spell') { setAim(target.uid); play('select'); return true; }
    // Only Inspire picks one ally; the other tactics take everyone shown.
    if (mode === 'tactic') { if (tactic?.kind === 'inspire') { setAim(target.uid); play('select'); } else focus(target); return true; }
    const confirm = aim === target.uid || pointer === 'mouse';
    if (!confirm) { setAim(target.uid); play('select'); return true; }
    if (mode === 'item') commit(useItem(stateRef.current, selected.uid, sub, target.uid));
    else if (mode === 'recruit') commit(recruitUnit(stateRef.current, selected.uid, target.uid));
    return true;
  };

  const onTile = (x, y, pointer) => {
    if (busy || modal || state.phase !== 'player' || state.outcome) return;
    const unit = unitAt(state, x, y);
    // Another of our troops that can still act: switch to it at any point.
    const other = unit && selected && unit.uid !== selected.uid && unit.side === 'player' && canAct(state, unit);
    if (mode === 'menu') {
      if (menuAttack && unit && targets.some(target => target.uid === unit.uid)) { chooseTarget('attack', null, unit); return; }
      if (unit && unit.uid === selected?.uid) return;
      if (other) { switchTo(unit); return; }
      if (redirect(x, y, unit)) return;
      if (unit) { switchTo(unit); return; }
      // Anywhere else: take the move back and show the move range again.
      undoMove();
      return;
    }
    if (mode === 'select' && rangeView !== 'move') {
      if (unit && targets.some(target => target.uid === unit.uid) && (!rangeSpell || canCast(selected, rangeSpell))) {
        chooseTarget(rangeAction, rangeSpell, unit);
      } else if (unit && unit.uid !== selected?.uid) switchTo(unit);
      else if (!unit) setRangeView('move');
      return;
    }
    if (mode === 'attack' || mode === 'spell' || mode === 'item' || mode === 'recruit' || mode === 'tactic') {
      if (unit && actOn(unit, pointer)) return;
      if (other) { switchTo(unit); return; }
      setAim(null);
      return;
    }
    if (mode === 'select' && selected) {
      if (unit && unit.uid !== selected.uid && unit.side === 'player' && canAct(state, unit)) { select(unit); return; }
      // A foe in reach: walk over and line up the attack. Refugees are left to
      // be talked down, and tapping them still shows who they are.
      if (unit && unit.side === 'enemy' && CLASSES[unit.cls].trait !== 'surrender') {
        const spot = strikeSpot(state, selected, unit);
        if (spot) { strikeFrom(selected, spot, unit); return; }
      }
      const node = reach?.get(key(x, y));
      if (node && (!node.blocked || (x === selected.x && y === selected.y))) { doMove(selected, x, y); return; }
    }
    if (unit) {
      select(unit);
      return;
    }
    clear();
    setTerrainSpot({ x, y });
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
  };

  // ─── Turn controls ──────────────────────────────────────────────────────
  const idle = living(state).filter(unit => commandable(unit) && !unit.acted);
  const ours = living(state).filter(commandable);
  const allies = living(state).filter(unit => unit.ally);
  const computerTurn = !state.outcome && shownPhase !== 'player';
  const turnsLeft = scenario.turnLimit ? scenario.turnLimit - state.turn + 1 : Infinity;
  const endTurn = async (force = false) => {
    if (busy || state.phase !== 'player' || state.outcome) return;
    if (!force && idle.length) { setPanel('confirm-end'); return; }
    setPanel(null);
    // A unit left standing mid-move goes back where it started.
    const base = beforeMove.current || stateRef.current;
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

  // Save between actions in our own turn. A unit caught mid-move is saved
  // where it started, as ending the turn would leave it.
  const canSave = !busy && state.phase === 'player' && !state.outcome;
  const openSlots = mode => {
    play('pick');
    const snapshot = canSave ? { ...(beforeMove.current || stateRef.current), fx: [] } : null;
    onSlots(mode, snapshot, canSave);
  };

  // ─── Action menu ────────────────────────────────────────────────────────
  // Talking a turncoat over is 勸降; a famine refugee laying down arms, 招降.
  const recruitWord = selected && recruitTargets(state, selected).some(other => turncoatOf(state, other)) ? '勸降' : '招降';
  const menu = useMemo(() => {
    if (mode !== 'menu' || !selected) return [];
    const cls = CLASSES[selected.cls];
    const list = [];
    if (cls.range[1] > 0) list.push({ id: 'attack', label: '攻擊', disabled: !foesInRange(state, selected).length, note: '射程內無敵軍' });
    const own = tacticOf(selected);
    if (own && selected.momentum != null) {
      const ready = tacticReady(selected), reach = tacticTargets(state, selected).length;
      list.push({
        id: 'tactic', label: tacticTitle(tacticFor(selected)), tactic: true, hot: ready && reach > 0, disabled: !ready || !reach,
        note: !ready ? `氣勢 ${selected.momentum}/${MOMENTUM_MAX}` : TACTICS[own].kind === 'inspire' ? '身旁沒有已行動的友軍' : '範圍內沒有目標',
      });
    }
    if (selected.trait === 'skybook') list.push({ id: 'book', label: '天書策略' });
    if (cls.kind !== 'civ' && Object.values(state.items).some(count => count > 0)) list.push({ id: 'item', label: '道具' });
    if (recruitTargets(state, selected).length) list.push({ id: 'recruit', label: recruitWord, hot: true });
    if (canEvacuate(state, selected)) list.push({ id: 'evac', label: '撤離', hot: true });
    list.push({ id: 'wait', label: '待命' });
    return list;
  }, [mode, selected, state, recruitWord]);

  const pickAction = id => {
    play('pick');
    if (id === 'attack') { setMode('attack'); setAim(null); }
    else if (id === 'tactic') { setMode('tactic'); setAim(null); setSub(null); }
    else if (id === 'book') setSub(sub === 'book' ? null : 'book');
    else if (id === 'item') setSub(sub === 'item' ? null : 'item');
    else if (id === 'recruit') { setMode('recruit'); setAim(null); }
    else if (id === 'evac') commit(evacuateUnit(stateRef.current, selected.uid));
    else if (id === 'wait') commit(waitUnit(stateRef.current, selected.uid));
  };

  // ─── Rendering helpers ──────────────────────────────────────────────────
  const tileStyle = (x, y, extra = {}) => ({ '--x': x, '--y': y, ...extra });
  const tiles = scorch || state.map.tiles;
  const looks = useMemo(() => tileLooks({ tiles }), [tiles]);
  // Exits glow while anyone we must lead out is still on the field.
  const escortLeft = living(state).some(unit => escorted(state, unit));
  // The gap left open glows while anyone is still running for it.
  // The way out shows while anyone runs for it, or from the start where a
  // scenario warns of it (scenario.escapeShown).
  const runnersLeft = living(state).some(unit => unit.side === 'enemy' && (unit.ai?.type === 'flee' || scenario.escapeShown));
  // Read from the drawn tiles, so an altar's mark goes as soon as it breaks on screen.
  const altarsLeft = standingAltars(state).filter(altar => tiles[altar.y]?.[altar.x] === 'altar');
  const ambushPending = state.marks?.ambush && !state.fired.includes('ambush') && scenario.ambush;
  const showTreasure = state.marks?.treasure && state.treasure && !state.treasure.found;
  // Tiles a unit must reach to set off a plan, such as the gong at Qingzhou.
  const signals = (scenario.signals || []).filter(signal => !signal.until?.some(id => state.fired.includes(id)));
  // The winches beside a gate held open, read from the drawn tiles like the altars.
  const winches = scenario.bar && tiles[scenario.bar.gate.y]?.[scenario.bar.gate.x] === 'gate' ? scenario.bar.winches : [];
  // The dike, while it holds.
  const dikes = damSpots(state).filter(spot => tiles[spot.y]?.[spot.x] === 'dike');
  const rangeLabel = rangeSpell ? SPELLS[rangeSpell].name + '範圍' : mode === 'item' ? '道具範圍' : mode === 'recruit' ? `${recruitWord}範圍`
    : tactic ? `${tactic.name}範圍` : '原地攻擊範圍';
  const goals = scenario.bonus || [];
  const undoLabel = state.undo === Infinity ? '∞' : state.undo;

  // The folded panel opens by itself while orders are due; the player may fold
  // it again to look at the map until the next step of the order.
  const ordering = ['menu', 'attack', 'spell', 'item', 'recruit'].includes(mode) && !busy && !modal;
  const sheetShown = !docked || (ordering ? !peek : sheetOpen);
  // How exposed the unit giving orders stands: foes that will strike next
  // turn, and sleeping guards that would if woken.
  const danger = useMemo(() => {
    if (!ordering || !selected || selected.side !== 'player') return null;
    // Under the enemy's own banners (scenario.ruse) nobody strikes us first.
    if (selected.buffs?.some(buff => buff.type === 'disguise')) return { disguised: true };
    // Nor one the enemy is under orders to take unharmed (scenario.spare).
    if (selected.buffs?.some(buff => buff.type === 'spared')) return { spared: true };
    const spot = key(selected.x, selected.y);
    const awake = threatMap(state, 'enemy', { assumeAwake: false }).get(spot) || 0;
    const all = threatMap(state).get(spot) || 0;
    return { awake, sleeping: Math.max(0, all - awake), vital: Boolean(scenario.lose?.includes(selected.id)) };
  }, [ordering, selected, state, scenario]);
  useEffect(() => { setPeek(false); }, [mode, sub, aim]);
  const toggleSheet = () => { play('select'); if (ordering) setPeek(value => !value); else setSheetOpen(value => !value); };
  // When the panel opens over part of the map, keep the unit in play in view.
  useLayoutEffect(() => {
    if (docked && sheetShown) focus(aimUnit || selected);
  }, [docked, sheetShown, mode, sub, aim, sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const dockHint = !selected ? '' : state.phase !== 'player' ? '' : mode === 'select' ? '點藍格移動・點自己原地行動'
    : planning ? (selected.side === 'enemy' ? '敵軍' : selected.ally ? '友軍・由電腦指揮' : selected.acted ? '已行動' : '我軍')
      : mode === 'menu' ? '下達指令' : '選擇目標';

  return <div className={`sb-battle phase-${state.phase}`} style={{ '--t': `${tile}px` }}>
    <header className="sb-hud">
      <div className="sb-hud-title"><small>{scenario.chapter}</small><b>{scenario.title}</b></div>
      <div className={`sb-hud-turn${turnsLeft <= LATE ? ' is-late' : ''}`} title={turnsLeft <= LATE ? `還剩 ${turnsLeft} 回合，超過就算敗北` : undefined}>
        <b>第 {state.turn}</b><small>/ {scenario.turnLimit} 回合</small></div>
      {state.fire && <div className={`sb-hud-wind ${state.fire.wind ? 'is-on' : ''}`} title="風向決定火勢往哪裡延燒">
        {state.fire.wind ? <><b aria-hidden="true">{WIND_ARROWS[state.fire.wind]}</b>{WIND_NAMES[state.fire.wind]}</> : '無風'}</div>}
      {state.altars && <div className={`sb-hud-wind is-sorcery ${altarsLeft.length ? 'is-on' : ''}`} title="法壇立著，張寶就有妖術護體，每回合還會變出紙人兵">
        {altarsLeft.length ? <><b aria-hidden="true">壇</b>法壇 {altarsLeft.length}</> : '妖術已破'}</div>}
      {state.flood && <div className={`sb-hud-wind is-flood ${state.flood.open ? 'is-on' : ''}`} title="決堤以後，每回合敵軍行動前水位上漲一格">
        {state.flood.open ? <><b aria-hidden="true">水</b>水位 {state.flood.level}／{state.flood.max}</> : <><b aria-hidden="true">堤</b>堤防未決</>}</div>}
      <div className="sb-hud-actions">
        <button type="button" className={`sb-chip ${zoomed ? 'is-on' : ''}`} aria-pressed={zoomed} onClick={() => setZoomed(value => !value)}>{zoomed ? '全圖' : '放大棋盤'}</button>
        <button type="button" className={`sb-chip ${showThreat ? 'is-on' : ''}`} onClick={() => { play('select'); setShowThreat(value => !value); }} aria-pressed={showThreat}>敵軍範圍</button>
        <button type="button" className="sb-chip" onClick={() => setPanel('goals')}>戰況目標</button>
        <button type="button" className="sb-chip is-undo" onClick={undo} disabled={!canUndo} title="回到上一個行動之前">天命 <b>{undoLabel}</b></button>
        <button type="button" className="sb-chip" onClick={() => setPanel('menu')} aria-label="選單">☰</button>
      </div>
      {computerTurn ? <button type="button" className={`sb-end-turn is-rush ${rushing ? 'is-on' : ''}`} aria-pressed={rushing} onClick={() => { play('select'); setRush(true); }}
        title="這一輪友軍與敵軍的行動加快三倍，並略過戰鬥演出">{rushing ? '快轉中' : '快轉'} <b aria-hidden="true">▶▶</b></button>
        : <button type="button" className={`sb-end-turn ${!idle.length && !busy ? 'is-ready' : ''}`} onClick={() => endTurn(false)} disabled={busy || state.phase !== 'player' || Boolean(state.outcome)}>結束回合</button>}
    </header>

    <div className="sb-field" ref={field}>
      <div className="sb-map-pane">
      <div className={`sb-scroller${zoomed ? ' is-zoomed' : ''}`} ref={scroller}>
        <div className={`sb-board${scenario.night ? ' is-night' : ''}${scenario.gloom && altarsLeft.length ? ' is-gloom' : ''}`} ref={board} style={{ width: state.map.w * tile, height: state.map.h * tile }}
          onPointerUp={onBoardUp} onPointerMove={onBoardMove} onPointerLeave={() => setHover(null)} onContextMenu={event => event.preventDefault()}>
          {tiles.map((row, y) => row.map((terrain, x) => <div key={`t${x},${y}`}
            className={`sb-tile t-${terrain} ${(x + y) % 2 ? 'is-odd' : ''} ${looks[y][x].className}`} style={tileStyle(x, y, looks[y][x].style)}/>))}
          <div className="sb-clouds" aria-hidden="true"/>
          {state.fire?.wind && <div className={`sb-wind is-${state.fire.wind}`} aria-hidden="true"/>}
          {tiles.map((row, y) => row.map((terrain, x) => DECOR.has(terrain) && <img key={`d${x},${y}:${terrain}`} className={`sb-decor d-${terrain} ${(x * 7 + y * 3) % 3 === 0 ? 'is-flip' : ''}`} src={`${IMG}/decor/${terrain}.webp`} alt="" draggable="false" style={tileStyle(x, y, { zIndex: 10 + y * 10 + 1 })}/>))}

          {escortLeft && (scenario.exits || []).map(exit => <div key={`x${exit.x},${exit.y}`} className="sb-mark is-exit" style={tileStyle(exit.x, exit.y)}><span>撤離</span></div>)}
          {runnersLeft && (state.escape || []).map(spot => <div key={`e${spot.x},${spot.y}`} className="sb-mark is-escape" style={tileStyle(spot.x, spot.y)}><span>退路</span></div>)}
          {altarsLeft.map(altar => <div key={`p${altar.x},${altar.y}`} className="sb-mark is-altar" style={tileStyle(altar.x, altar.y)}><span>法壇</span></div>)}
          {ambushPending && scenario.ambush.map(spot => <div key={`a${spot.x},${spot.y}`} className="sb-mark is-ambush" style={tileStyle(spot.x, spot.y)}><span>伏</span></div>)}
          {showTreasure && <div className="sb-mark is-treasure" style={tileStyle(state.treasure.x, state.treasure.y)}><span>寶</span></div>}
          {signals.map(signal => <div key={`s${signal.x},${signal.y}`} className="sb-mark is-signal" style={tileStyle(signal.x, signal.y)}><span>{signal.label}</span></div>)}
          {winches.map(spot => <div key={`w${spot.x},${spot.y}`} className="sb-mark is-signal" style={tileStyle(spot.x, spot.y)}><span>關門</span></div>)}
          {dikes.map(spot => <div key={`k${spot.x},${spot.y}`} className="sb-mark is-dike" style={tileStyle(spot.x, spot.y)}><span>決堤</span></div>)}
          {rising.map(spot => { const [x, y] = spot.split(',').map(Number); return <div key={`r${spot}`} className="sb-ov is-rising" style={tileStyle(x, y)}/>; })}
          {smoke.map(spot => { const [x, y] = spot.split(',').map(Number); return <div key={`f${spot}`} className="sb-ov is-smoke" style={tileStyle(x, y)}/>; })}

          {threat && [...threat.entries()].map(([spot, count]) => { const [x, y] = spot.split(',').map(Number); return <div key={`h${spot}`} className="sb-ov is-threat" style={tileStyle(x, y, { '--n': Math.min(count, 4) })}/>; })}
          {reach && [...reach.values()].filter(node => !node.blocked || (node.x === selected.x && node.y === selected.y)).map(node => <div key={`m${node.x},${node.y}`} className={`sb-ov ${selected.side === 'player' && mode === 'select' ? 'is-move' : 'is-scan'}`} style={tileStyle(node.x, node.y)}/>)}
          {area && [...area].map(spot => { const [x, y] = spot.split(',').map(Number); return <div key={`r${spot}`} className="sb-ov is-reach" style={tileStyle(x, y)}/>; })}
          {targetTiles && targetTiles.map(spot => <div key={`g${spot.x},${spot.y}`} className={`sb-ov ${friendly ? 'is-aid' : 'is-aim'}`} style={tileStyle(spot.x, spot.y)}/>)}
          {targets.map(target => <div key={`k${target.uid}`} className={`sb-ov is-target ${target.side === 'player' ? 'is-ally' : 'is-foe'} ${aimUnit?.uid === target.uid ? 'is-locked' : ''}`} style={tileStyle(target.x, target.y)}/>)}
          {(terrainSpot || hover) && <div className="sb-ov is-cursor" style={tileStyle((terrainSpot || hover).x, (terrainSpot || hover).y)}/>}

          {units.filter(unit => !unit.out && !unit.hidden).map(unit => {
            const m = motion[unit.uid] || {};
            const pct = Math.max(0, Math.round((unit.hp / unit.stats.maxHp) * 100));
            const vital = unit.side === 'player' && scenario.lose?.includes(unit.id);
            const asleep = unit.side === 'enemy' && !shown && !isAwake(state, unit) && CLASSES[unit.cls].trait !== 'surrender';
            const primed = commandable(unit) && tacticReady(unit) && !(unit.acted && state.phase === 'player');
            const classes = ['sb-unit', `side-${unit.side}`, `k-${CLASSES[unit.cls].kind}`, unit.ally ? 'is-ally' : '', primed ? 'is-primed' : '',
              unit.acted && commandable(unit) && state.phase === 'player' ? 'is-acted' : '',
              sel === unit.uid ? 'is-selected' : '', unit.fading ? 'is-fading' : '', unit.arriving ? 'is-arriving' : '',
              m.hurt ? 'is-hurt' : '', m.lunge ? 'is-lunging' : '', m.walk ? 'is-walking' : '', unit.flag ? 'is-flag' : ''].filter(Boolean).join(' ');
            const looking = facing[unit.uid] ?? (unit.side === 'enemy' ? -1 : 1);
            const banner = bannerOf(unit, profile);
            const flagTone = unit.boss ? 'boss' : vital ? 'vital' : unit.ally ? 'ally' : unit.side;
            // Idle breathing starts at a different moment for each unit.
            const idle = `${-((Number(unit.uid.slice(1)) * 0.37) % 2.6).toFixed(2)}s`;
            return <div key={unit.uid} className={classes} style={tileStyle(unit.x, unit.y, { zIndex: 10 + unit.y * 10 + 5, '--lx': m.lunge?.[0] || 0, '--ly': m.lunge?.[1] || 0, '--idle-delay': idle })}>
              <span className="sb-unit-base"/>
              <img src={`${IMG}/units/${spriteOf(unit, profile)}.webp`} alt={unitName(unit, profile)} draggable="false" className={looking < 0 ? 'is-mirrored' : ''}/>
              {banner ? <span className={`sb-unit-flag is-${flagTone}`} title={vital ? '撤退就會敗北' : unit.boss ? '敵軍主帥' : undefined}><i>{banner}</i></span>
                : (unit.boss || unit.general || vital || unit.ally) && <span className={`sb-unit-badge ${unit.boss ? 'is-boss' : vital ? 'is-lord' : unit.ally ? 'is-ally' : ''}`}
                  title={vital ? '撤退就會敗北' : unit.ally ? '友軍：由電腦指揮' : undefined}>{unit.boss ? '帥' : vital ? (unit.trait === 'skybook' ? '師' : '主') : unit.ally ? '友' : '將'}</span>}
              {asleep && <span className="sb-unit-sleep" title="守備中">守</span>}
              <span className="sb-unit-buffs">
                {primed && <span className="sb-unit-buff is-tactic" title={`戰法就緒：${TACTICS[tacticOf(unit)].name}`}>戰</span>}
                {unit.buffs?.some(buff => buff.type === 'rally') && <span className="sb-unit-buff" title="鼓舞">▲</span>}
                {unit.buffs?.some(buff => buff.type === 'shield') && <span className="sb-unit-buff is-shield" title="天書護陣">陣</span>}
                {unit.buffs?.some(buff => buff.type === 'panic') && <span className="sb-unit-buff is-down" title="混亂">亂</span>}
                {unit.buffs?.some(buff => buff.type === 'desperate') && <span className="sb-unit-buff is-desperate" title="死戰">死</span>}
                {unit.buffs?.some(buff => buff.type === 'taunt') && <span className="sb-unit-buff is-taunt" title="被挑釁">怒</span>}
                {unit.buffs?.some(buff => buff.type === 'drunk') && <span className="sb-unit-buff is-drunk" title="醉酒：防禦、移動下降">醉</span>}
                {unit.buffs?.some(buff => buff.type === 'bind') && (unit.buffs.find(buff => buff.type === 'bind').hold === 'root'
                  ? <span className="sb-unit-buff is-bind" title="定身：不能移動">鎖</span>
                  : <span className="sb-unit-buff is-bind" title={`被拖住：移動 −${BIND_SLOW}`}>緩</span>)}
                {warded(state, unit) && <span className="sb-unit-buff is-ward" title="妖術護體">護</span>}
                {unit.buffs?.some(buff => buff.type === 'unhorsed') && <span className="sb-unit-buff is-down" title="失去赤兔馬：移動下降，站在水裡無雙失效">徒</span>}
                {unit.buffs?.some(buff => buff.type === 'disguise') && <span className="sb-unit-buff is-disguise" title="假扮曹軍：敵軍把我們當成自己人，不會攻擊">曹</span>}
                {unit.buffs?.some(buff => buff.type === 'spared') && <span className="sb-unit-buff is-spared" title="曹操有令：誰也不許傷他，敵軍不會攻擊">令</span>}
                {unit.mount && <span className="sb-unit-buff is-mount" title={`騎著${MOUNTS[unit.mount]?.name || '赤兔馬'}：移動力 +${MOUNT_MOV}`}>{MOUNTS[unit.mount]?.short || '赤'}</span>}
                {locked(state, unit) && <span className="sb-unit-buff is-ward" title={`八門金鎖陣：站在陣中，防禦 +${Math.round(LOCK * 100)}%`}>陣</span>}
                {unit.side === 'enemy' && willing(state, unit) && <span className="sb-unit-buff is-turn" title="願意倒戈：讓劉備、簡雍或軍師站到身邊勸降">倒</span>}
              </span>
              <span className="sb-unit-hp"><i style={{ width: `${pct}%` }} className={pct < 35 ? 'is-low' : ''}/></span>
            </div>;
          })}

          {effects.map(effect => <div key={effect.id} className={`sb-burst is-${effect.kind}`} style={tileStyle(effect.x, effect.y, { zIndex: 400 })}/>)}
          {floats.map(item => <div key={item.id} className={`sb-float is-${item.kind}`} style={tileStyle(item.x, item.y, { zIndex: 450 })}>{item.text}</div>)}

        </div>
      </div>
      <MapLegend move={Boolean(reach)} inspect={mode === 'inspect'} attack={Boolean(area?.size)}
        target={targetTiles && rangeLabel} friendly={friendly} enemy={selected?.side === 'enemy'} hasTargets={targets.length > 0} threat={Boolean(threat)}
        smoke={smoke.length > 0} rising={rising.length > 0}/>
      </div>
      <aside className={`sb-side${docked ? ' is-docked' : ''}`} aria-label="部隊與指令">
        {docked && <DockBar units={ours} allies={allies} selected={selected} hint={dockHint}
          terrain={!selected && terrainSpot ? terrainAt(state.map, terrainSpot.x, terrainSpot.y) : null}
          phase={state.phase} busy={busy || modal || state.phase !== 'player'} open={sheetShown} profile={profile}
          toggleLabel={ordering ? '指令' : selected || terrainSpot ? '詳情' : '展開'} onSelect={pickTroop} onToggle={toggleSheet}
          onClose={selected ? (planning && !busy ? clear : null) : terrainSpot ? () => setTerrainSpot(null) : null}/>}
        <div className="sb-side-body" id="sb-side-body" ref={sidebar} hidden={!sheetShown}>
        {selected ? <UnitCard key={selected.uid} unit={selected} state={state} profile={profile} onBack={planning && !busy ? clear : null}>
          {planning && !busy && !modal && <RangePicker unit={selected} view={rangeView} onView={setRangeView}
            reach={effective(state, selected).range} targets={targets} actionable={mode === 'select'}
            onStand={() => doMove(selected, selected.x, selected.y)} onTarget={() => chooseTarget(rangeAction, rangeSpell)}/>}
          {danger && <DangerLine {...danger} name={unitName(selected, profile)}/>}
          {mode === 'menu' && !busy && !modal && <ActionMenu unit={selected} state={state} menu={menu} sub={sub} onPick={pickAction}
            onSpell={id => chooseTarget('spell', id)} onItem={id => { setSub(id); setMode('item'); setAim(null); }} onCancel={back}/>}
          {mode === 'tactic' && !busy && !modal && <TacticPanel unit={selected} state={state} targets={targets} aim={aimUnit} profile={profile}
            onPick={target => { focus(target); actOn(target, 'mouse'); }} onFire={fireTactic} onCancel={back}/>}
          {['attack', 'spell', 'item', 'recruit'].includes(mode) && !busy && !modal && (
            aimUnit && (mode === 'attack' || mode === 'spell') ? <Forecast state={state} unit={selected} target={aimUnit} mode={mode} spellId={spellId} profile={profile}
              onAttack={() => attack(aimUnit)} onDuel={() => startDuel(aimUnit)} onCast={() => castOn(aimUnit)} onCancel={() => setAim(null)}/> :
            <section className="sb-orders"><header><h4>{rangeSpell ? SPELLS[rangeSpell].name : mode === 'item' ? ITEMS[sub].name : mode === 'recruit' ? recruitWord : '攻擊'} · 選擇目標</h4>
              <button type="button" className="sb-order-back" onClick={back}>返回</button></header>
              {rangeSpell && <p className="sb-card-line">{SPELLS[rangeSpell].text} 天書 {SPELLS[rangeSpell].cost} · {rangeText(SPELLS[rangeSpell].range)}</p>}
              {!targets.length && <p className="sb-card-line">範圍內沒有目標。</p>}
              <div className="sb-target-list">{targets.map(target => <button type="button" key={target.uid} onClick={() => { focus(target); actOn(target, 'mouse'); }}>
                <b>{unitName(target, profile)}</b><small>兵力 {target.hp}/{target.stats.maxHp}</small>
              </button>)}</div></section>)}
        </UnitCard> : <>
          {terrainSpot && <TerrainCard state={state} spot={terrainSpot} threat={threat} onClose={() => setTerrainSpot(null)}/>}
          <TroopList units={ours} allies={allies} profile={profile} onSelect={pickTroop}
            busy={busy || modal || state.phase !== 'player'}/>
          {!terrainSpot && hover && <TerrainCard state={state} spot={hover} threat={threat}/>}
        </>}
        {state.phase !== 'player' && <p className={`sb-hint is-${state.phase}`}>{state.phase === 'ally' ? '友軍行動中……' : '敵軍行動中……'}</p>}
        </div>
      </aside>
    </div>

    {banner && <div className={`sb-banner is-${banner.side} ${banner.big ? 'is-big' : ''}`}><div><b>{banner.title}</b>{banner.sub && <small>{banner.sub}</small>}</div></div>}
    {cinematic && <BattleScene key={`${cinematic.left.uid}:${cinematic.right.uid}:${cinematic.beats.length}`} {...cinematic} profile={profile}/>}
    {banding && <TacticCutin key={banding.unit.uid} {...banding} profile={profile}/>}
    {dialog && <Dialog lines={dialog.lines} profile={profile} onDone={() => { const { resolve } = dialog; setDialog(null); resolve(); }}/>}
    {tip && <div className="sb-modal is-soft" onClick={() => { const { resolve } = tip; setTip(null); resolve(); }}>
      <div className={`sb-tip is-${tip.kind}`}><small>{{ treasure: '寶物', loot: '繳獲' }[tip.kind] || '軍師筆記'}</small><p>{tip.text}</p><button type="button" className="sb-btn is-small">知道了</button></div>
    </div>}
    {levelup && <LevelUp data={levelup} profile={profile} onDone={() => { const { resolve } = levelup; setLevelup(null); resolve(); }}/>}
    {prompt && <WordPrompt pool={pool} holder={holder} recent={recent} speak={speak} autoVoice={settings.voice !== false}
      title={`${SPELLS[prompt.spellId].name}・${SPELLS[prompt.spellId].en}`} tier={SPELLS[prompt.spellId].tier || 0}
      hint={prompt.spellId === 'revive' ? `讓 ${unitName(prompt.target, profile)} 回到戰場。唸出天書上的英文單字吧！` : `對 ${unitName(prompt.target, profile)} 施展。唸出天書上的英文單字吧！`}
      onCancel={() => setPrompt(null)}
      onDone={({ power, word }) => {
        const { caster, target, spellId: cast } = prompt;
        setPrompt(null);
        log.current.words.push(word);
        commit(castSpell(stateRef.current, caster.uid, cast, target.uid, power, word));
      }}/>}
    {duel && <Duel hero={duel.hero} foe={duel.foe} title={duel.entry?.title} foeLives={duel.entry?.foeLives}
      party={(duel.entry?.party || []).map(id => state.units.find(unit => unit.id === id && !unit.out)).filter(Boolean)} profile={profile} pool={pool} holder={holder} recent={recent} difficulty={state.difficulty} speak={speak}
      onDone={(won, words) => {
        const { hero, foe, ally } = duel;
        setDuel(null);
        log.current.words.push(...words);
        // An ally's duel happens in the ally phase, which the 天命 cannot take back.
        commit(resolveDuel(stateRef.current, hero.uid, foe.uid, won, words), !ally);
      }}/>}
    {panel === 'goals' && <Goals scenario={scenario} state={state} goals={goals} onClose={() => setPanel(null)}/>}
    {panel === 'help' && <Help onClose={() => setPanel(null)}/>}
    {panel === 'confirm-end' && <div className="sb-modal" onClick={() => setPanel(null)}><div className="sb-sheet is-small" onClick={event => event.stopPropagation()}>
      <h3>結束回合？</h3><p>還有 {idle.length} 名部隊沒有行動：{idle.map(unit => unitName(unit, profile)).join('、')}</p>
      <div className="sb-row"><button type="button" className="sb-btn" onClick={() => setPanel(null)}>再想想</button><button type="button" className="sb-btn is-primary" onClick={() => endTurn(true)}>結束回合</button></div>
    </div></div>}
    {panel === 'menu' && <div className="sb-modal" onClick={() => setPanel(null)}><div className="sb-sheet is-small" onClick={event => event.stopPropagation()}>
      <h3>軍帳</h3>
      <GameSettings settings={settings} onSetting={onSetting}/>
      <div className="sb-col">
        {onSlots && <div className="sb-row sb-save-row">
          <button type="button" className="sb-btn" onClick={() => openSlots('save')}>存檔</button>
          <button type="button" className="sb-btn" onClick={() => openSlots('load')}>讀檔</button>
        </div>}
        <button type="button" className="sb-btn" onClick={() => setPanel('help')}>兵法要略</button>
        <button type="button" className="sb-btn" onClick={() => setPanel(null)}>回到戰場</button>
        <button type="button" className="sb-btn is-ghost" onClick={onQuit}>暫離戰場（進度會保留）</button>
      </div>
    </div></div>}
  </div>;
}

// ─── Pieces ──────────────────────────────────────────────────────────────────

// Where the unit stands, as the enemy will see it next turn.
function DangerLine({ awake, sleeping, vital, name, disguised, spared }) {
  if (disguised) return <p className="sb-danger is-safe" role="status"><b aria-hidden="true">✓</b>假扮曹軍：只要我軍不先動手，敵軍就不會攻擊這裡。</p>;
  if (spared) return <p className="sb-danger is-safe" role="status"><b aria-hidden="true">✓</b>曹操有令：敵軍不會攻擊{name}，只有{name}出手時才會反擊。</p>;
  if (awake) {
    return <p className={`sb-danger ${vital ? 'is-vital' : 'is-warn'}`} role="status">
      <b aria-hidden="true">⚠</b>下回合有 {awake} 隊敵軍打得到這裡{vital ? `，${name}撤退就會敗北！` : '。'}</p>;
  }
  if (sleeping) {
    return <p className="sb-danger is-wary" role="status"><b aria-hidden="true">!</b>{sleeping} 隊守備中的敵軍打得到這裡，驚動了就會攻過來。</p>;
  }
  return <p className="sb-danger is-safe" role="status"><b aria-hidden="true">✓</b>這裡下回合不會被攻擊。</p>;
}

function ActionMenu({ unit, state, menu, sub, onPick, onSpell, onItem, onCancel }) {
  return <section className="sb-orders">
    <header><h4>{sub === 'book' ? '天書策略' : sub === 'item' ? '隨軍道具' : '行動指令'}</h4>
      <button type="button" onClick={onCancel} className="sb-order-back">{sub ? '返回指令' : '重選位置'}</button></header>
    {!sub && <p className="sb-order-hint">點地圖可改走別格，點其他部隊可直接改選。</p>}
    {!sub && <div className="sb-action-grid">{menu.map(entry => <button type="button" key={entry.id} disabled={entry.disabled}
      onClick={() => onPick(entry.id)} className={[entry.hot ? 'is-hot' : '', entry.tactic ? 'is-tactic' : ''].filter(Boolean).join(' ')}>
      {entry.tactic && <small className="sb-tactic-tag">戰法</small>}
      {entry.label}{entry.disabled && entry.note && <small>{entry.note}</small>}</button>)}</div>}
    {sub === 'book' && <div className="sb-order-list">{learnedSpells(unit.lv).map(id => {
      const spell = SPELLS[id], count = spellTargets(state, unit, id).length;
      const costOk = canCast(unit, id);
      return <button type="button" key={id} onClick={() => onSpell(id)}>
        <b>{spell.name}</b><em>天書 {spell.cost}</em>
        <small>{spell.target === 'fallen' ? <>撤退的武將 · {!costOk ? '天書值不足' : count ? `${count} 人可以回天` : '沒有可以回天的武將'}</>
          : <>{spell.target === 'ally' ? '友軍' : '敵軍'} · {rangeText(spell.range)} · {!costOk ? '天書值不足' : count ? `${count} 個目標` : '範圍內沒有目標'}</>}</small>
      </button>;
    })}</div>}
    {sub === 'item' && <div className="sb-order-list">{Object.entries(ITEMS).map(([id, item]) => {
      const count = state.items[id] || 0;
      return <button type="button" key={id} disabled={!count || !itemTargets(state, unit, id).length} onClick={() => onItem(id)}>
        <b>{item.name}</b><em>×{count}</em><small>{item.text}</small></button>;
    })}</div>}
  </section>;
}

// A troop bar for the attack forecast: what is left for certain, what may
// still be lost (striped) and what will surely be lost (blinking).
function HpGauge({ unit, loss: [low, high], floor = 0 }) {
  const max = unit.stats.maxHp;
  const best = Math.max(floor, unit.hp - low);
  const worst = Math.max(floor, unit.hp - high);
  const pct = value => `${value / max * 100}%`;
  const after = best === worst ? `${best}` : `${worst}–${best}`;
  return <span className={`sb-fc-gauge is-${unit.side}`} role="img" aria-label={`兵力 ${unit.hp}，交戰後 ${after}`}>
    <span>
      <i className="is-left" style={{ width: pct(worst) }}/>
      <i className="is-maybe" style={{ left: pct(worst), width: pct(best - worst) }}/>
      <i className="is-lost" style={{ left: pct(best), width: pct(unit.hp - best) }}/>
    </span>
    <small>{unit.hp === best && best === worst ? `兵力 ${unit.hp}` : `${unit.hp} → ${after}`}</small>
  </span>;
}

function Forecast({ state, unit, target, mode, spellId, profile, onAttack, onDuel, onCast, onCancel }) {
  if (mode === 'spell') {
    const spell = SPELLS[spellId];
    const enoughSp = canCast(unit, spellId);
    const value = power => {
      const amount = spellAmount(state, unit, spellId, target, power);
      if (spellId === 'rally') return `+${Math.round(amount * 100)}%`;
      if (spellId === 'heal') return `+${Math.min(amount, target.stats.maxHp - target.hp)}`;
      if (spellId === 'revive') return `兵力 ${amount}`;
      if (spellId === 'bind') return amount.hold === 'root' ? `定身 ${amount.turns} 回合` : `少走 ${BIND_SLOW} 格`;
      return `−${Math.min(amount, target.hp)}`;
    };
    const splash = spellId === 'thunder' ? thunderSplash(state, unit, target) : [];
    const label = { rally: '兩回合內攻擊加成', bind: '下個敵軍回合', revive: '回到戰場時的兵力' }[spellId] || '目標兵力變化';
    return <section className="sb-forecast" aria-label="策略預測">
      <div className="sb-fc-head"><b>{spell.name}</b><span>→ {unitName(target, profile)}</span></div>
      <p>{label} · {enoughSp ? `天書值 ${unit.sp} → ${unit.sp - spell.cost}` : `天書值 ${unit.sp}，需要 ${spell.cost}`}</p>
      <dl className="sb-cast-values">{[['答錯', SPELL_POWER.weak], ['選對', SPELL_POWER.normal], ['拼對', SPELL_POWER.full]].map(([label, power]) =>
        <div key={label}><dt>{label}</dt><dd>{value(power)}</dd></div>)}</dl>
      {spellId === 'fire' && state.fire?.wind && burnable(state.map, target.x, target.y) && <p className="sb-fc-fire">火借風勢：會點燃目標所在的{terrainAt(state.map, target.x, target.y).name}，讓敵人陷入混亂</p>}
      {spellId === 'fire' && warded(state, target) && <WardNote/>}
      {splash.length > 0 && <p className="sb-fc-fire is-thunder">落雷會波及身旁的 {splash.map(foe => unitName(foe, profile)).join('、')}（六成威力）</p>}
      {spellId === 'bind' && target.general && <p className="sb-fc-fire is-thunder">敵方主將比較難定住，效果低一級。</p>}
      {spellId === 'heal' && target.buffs?.some(buff => buff.type === 'drunk') && <p className="sb-fc-fire is-thunder">天書的清光會讓{unitName(target, profile)}立刻醒酒！</p>}
      <div className="sb-row"><button type="button" className="sb-btn is-small" onClick={onCancel}>換目標</button><button type="button" className="sb-btn is-small is-primary" onClick={onCast} disabled={!enoughSp}>{enoughSp ? '翻開天書' : '天書值不足'}</button></div>
    </section>;
  }
  const preview = previewAttack(state, unit, target);
  const entry = duelEntry(state, unit, target);
  const open = entry && duelFor(state, unit, target);
  const adv = preview.adv > 1 ? 'up' : preview.adv < 1 ? 'down' : '';
  const tEffect = effective(state, target);
  return <section className="sb-forecast" aria-label="攻擊預測">
    <div className="sb-fc-vs">
      <div><TroopArt unit={unit} profile={profile}/><span className="sb-fc-who"><b>{unitName(unit, profile)}</b>
        <HpGauge unit={unit} loss={preview.counter ? [preview.kill ? 0 : preview.counter.min, preview.counter.max] : [0, 0]}/></span></div>
      <span>VS</span>
      <div><TroopArt unit={target} profile={profile}/><span className="sb-fc-who"><b>{unitName(target, profile)}</b>
        <HpGauge unit={target} loss={[preview.min, preview.max]} floor={preview.guarded ? 1 : 0}/></span></div>
    </div>
    <p className="sb-fc-dmg">傷害 <b>{preview.min}–{preview.max}</b>{preview.sure ? <em className="is-kill">必定擊退</em> : preview.kill ? <em className="is-kill">可能擊退</em> : <em>敵兵力 {target.hp}</em>}</p>
    <p className="sb-fc-meta">
      {adv && <span className={`is-${adv}`}>{adv === 'up' ? '▲ 兵種有利' : '▼ 兵種不利'}</span>}
      {preview.flank > 0 && <span className="is-up" title="攻擊目標身旁每多一名我方部隊，傷害 +10%">圍攻 +{Math.round(preview.flank * FLANK * 100)}%</span>}
      {tEffect.terrain.def > 0 && <span>地形防禦 {Math.round(tEffect.terrain.def * 100)}%</span>}
      {target.trait === 'peerless' && (bogged(state, target)
        ? <span className="is-up" title="呂布陷在水裡，無雙失效">無雙失效・陷在水裡</span>
        : <span className={peerlessShare(state, target, preview.flank) < 1 ? 'is-down' : 'is-up'} title={target.move === 'hare' ? `呂布騎著赤兔馬：包夾再多人，最多也只能打出 ${Math.round(RED_HARE * 100)}% 傷害` : '呂布無雙：只有一人打他時傷害減半，兩人以上包夾才能正常傷到他'}>{peerlessShare(state, target, preview.flank) < 1 ? `無雙 ×${Math.round(peerlessShare(state, target, preview.flank) * 100)}%` : '無雙已破'}</span>)}
      {preview.shield > 0 && <span className="is-down">護陣 −{Math.round(preview.shield * 100)}%</span>}
      <span>暴擊 {Math.round(preview.crit * 100)}%</span>
      {preview.follow && <span className="is-up">{GEAR[unit.weapon?.item]?.name}・連斬兩次</span>}
      {commandedBy(state, unit) && <span className="is-up" title={`${unitName(commandedBy(state, unit), profile)}的統率：君主身旁 2 格內的部隊攻擊 +10%`}>統率 +{Math.round(COMMAND * 100)}%</span>}
      {target.fury > 0 && <span className="is-down" title="曹操的奸雄：身旁每有一名部下被擊退，攻擊 +10%">奸雄 +{Math.round(target.fury * FURY * 100)}%</span>}
    </p>
    {preview.support?.length > 0 && <p className="sb-fc-support">桃園之義・援護攻擊：{preview.support.map(help => `${unitName(byUid(state, help.uid), profile)} ${help.min}–${help.max}`).join('、')}（不會被反擊）</p>}
    {!preview.support?.length && !preview.sure && BROTHERS[UNITS[unit.id]?.bond]?.some(id => state.units.some(other => other.id === id && !other.out && other.side === unit.side))
      && <p className="sb-fc-hint">桃園之義：讓關羽、張飛站到目標身旁，{unitName(unit, profile)}出手時他們會一起援護攻擊</p>}
    {firesArrows(state, scenarioOf(state), unit) && burnable(state.map, target.x, target.y) && <p className="sb-fc-fire">火箭：會點燃目標所在的{terrainAt(state.map, target.x, target.y).name}，讓敵人陷入混亂</p>}
    {warded(state, target) && <WardNote/>}
    <p className="sb-fc-counter">{preview.counter ? `反擊：${preview.counter.min}–${preview.counter.max}${preview.counter.max >= unit.hp ? '（危險！）' : ''}` : preview.sure ? '' : '對方無法反擊'}</p>
    {entry && !open && entry.locked && <p className="sb-fc-locked">{entry.locked}</p>}
    <div className="sb-row">
      <button type="button" className="sb-btn is-small" onClick={onCancel}>換目標</button>
      {open && <button type="button" className="sb-btn is-small is-duel" onClick={onDuel}>單挑！</button>}
      <button type="button" className="sb-btn is-small is-primary" onClick={onAttack}>攻擊</button>
    </div>
  </section>;
}

const WardNote = () => <p className="sb-fc-fire is-ward">妖術護體：法壇還立著，只能造成約 {Math.round(WARD * 100)}% 的傷害。先去破壞法壇！</p>;

function buffText(buff, state, profile) {
  if (buff.type === 'rally') return `鼓舞・攻擊 +${Math.round(buff.amount * 100)}%`;
  if (buff.type === 'panic') return `混亂・攻擊、防禦 −${Math.round(PANIC * 100)}%`;
  if (buff.type === 'drunk') return `醉酒・攻擊 +${Math.round(DRUNK.atk * 100)}%，防禦 −${Math.round(DRUNK.def * 100)}%，移動 −${DRUNK.mov}（還有 ${buff.turns} 回合，「回春」可以醒酒）`;
  if (buff.type === 'unhorsed') return `失去赤兔馬・移動 −${UNHORSED}；兩人包夾就能破他的無雙，站在水裡時無雙完全失效`;
  if (buff.type === 'disguise') return '假扮曹軍・敵軍把我們當成自己人，不會攻擊；我軍一出手，旗號就會被識破';
  if (buff.type === 'spared') return '曹操有令・「只許活捉，誰也不許傷他」：敵軍不會攻擊他，只有他出手時才會反擊';
  if (buff.type === 'desperate') return `死戰・退路被堵死，攻擊 +${Math.round(DESPERATE * 100)}%`;
  if (buff.type === 'shield') return `天書護陣・受到的傷害 −${Math.round(buff.amount * 100)}%，到下個我方回合`;
  if (buff.type === 'bind') return buff.hold === 'root' ? '定身・被天書鎖鏈纏住，不能移動' : `定身・被天書鎖鏈拖住，移動 −${BIND_SLOW}`;
  if (buff.type === 'taunt') {
    const by = state.units.find(other => other.uid === buff.by);
    return by && !by.out ? `被挑釁・下回合只會攻擊${unitName(by, profile)}` : '被挑釁';
  }
  return '動搖・攻擊 −10%';
}

// What a tactic will do from where the officer stands, and the button that unleashes it.
function TacticPanel({ unit, state, targets, aim, profile, onPick, onFire, onCancel }) {
  const tactic = tacticFor(unit);
  const pick = tactic.kind === 'inspire';
  const ready = targets.length > 0 && (!pick || aim);
  const effect = target => {
    if (tactic.kind === 'sweep') {
      const preview = previewAttack(state, unit, target);
      return `${preview.min}–${preview.max}${preview.sure ? '・必定擊退' : preview.kill ? '・可能擊退' : ''}`;
    }
    if (tactic.kind === 'roar') return tauntedBy(state, target)?.uid === unit.uid ? '已被挑釁' : '混亂＋挑釁';
    if (tactic.kind === 'ward') return target.buffs?.some(buff => buff.type === 'shield') ? '已在護陣中' : `傷害 −${Math.round(tactic.cut * 100)}%`;
    return '再行動一次';
  };
  return <section className="sb-orders sb-tactic-panel">
    <header><h4>戰法・{tacticTitle(tactic)} <small lang="en">{tactic.en}</small></h4><button type="button" className="sb-order-back" onClick={onCancel}>返回</button></header>
    <p className="sb-card-line">{tactic.text}</p>
    {tactic.notes.map(note => <p key={note} className="sb-card-line is-grade">{note}</p>)}
    {!targets.length && <p className="sb-card-line">範圍內沒有目標。</p>}
    {targets.length > 0 && <p className="sb-card-line">{pick ? '選一名已行動的友軍：' : `會影響 ${targets.length} 隊：`}</p>}
    <div className="sb-target-list">{targets.map(target => <button type="button" key={target.uid} aria-pressed={pick ? aim?.uid === target.uid : undefined}
      className={pick && aim?.uid === target.uid ? 'is-picked' : ''} onClick={() => onPick(target)}>
      <b>{unitName(target, profile)}</b><small>{effect(target)}</small>
    </button>)}</div>
    <button type="button" className="sb-order-primary sb-tactic-fire" disabled={!ready} onClick={onFire}>
      {ready ? `發動「${tactic.name}」` : pick && targets.length ? '先選一名友軍' : '無法發動'}</button>
  </section>;
}

function UnitCard({ unit, state, profile, onBack, children }) {
  const cls = CLASSES[unit.cls];
  const own = commandable(unit) ? tacticFor(unit) : null;
  const e = effective(state, unit);
  const trait = unit.trait && TRAITS[unit.trait];
  const classTrait = cls.trait && TRAITS[cls.trait] && cls.trait !== unit.trait ? TRAITS[cls.trait] : null;
  const bond = TRAITS[UNITS[unit.id]?.bond] || null;
  const lord = commandedBy(state, unit);
  const seer = foresightOf(state, unit);
  const beats = ADVANTAGE[cls.kind], fears = Object.keys(ADVANTAGE).find(kind => ADVANTAGE[kind] === cls.kind);
  const asleep = unit.side === 'enemy' && !isAwake(state, unit) && cls.trait !== 'surrender';
  const job = career(unit.cls, unit.lv, unit.heroStage, unit.id).name;
  return <div className={`sb-card side-${unit.side}${unit.ally ? ' is-ally' : ''}`}>
    <div className="sb-card-head">
      <TroopArt unit={unit} profile={profile}/>
      <div>
        <b>{unitName(unit, profile)}</b>
        <small>{unit.title && unit.title !== cls.name ? `${fill(unit.title, profile)} ・ ` : ''}<span className={`sb-kind k-${cls.kind}`}>{KIND[cls.kind]}</span> {job}{hasOwnLine(unit.id) && job !== cls.name && <em className="sb-own-line">專屬</em>}</small>
        <small>Lv {unit.lv} · {unit.ally ? '友軍' : unit.side === 'player' ? (unit.acted ? '已行動' : '我軍') : (asleep ? '敵軍・守備中' : '敵軍')}{commandable(unit) && cls.kind !== 'civ' ? `　EXP ${unit.exp}/${LEVEL_EXP}` : ''}</small>
      </div>
      {onBack && <button type="button" className="sb-order-back" onClick={onBack}>部隊一覽</button>}
    </div>
    <div className="sb-bar is-hp"><span>兵力</span><i><em style={{ width: `${(unit.hp / unit.stats.maxHp) * 100}%` }}/></i><b>{unit.hp}/{unit.stats.maxHp}</b></div>
    {unit.stats.maxSp > 0 && <div className="sb-bar is-sp"><span>天書</span><i><em style={{ width: `${(unit.sp / unit.stats.maxSp) * 100}%` }}/></i><b>{unit.sp}/{unit.stats.maxSp}</b></div>}
    {unit.maxCharms > 0 && <div className="sb-bar is-charm"><span>符咒</span><i><em style={{ width: `${(unit.charms / unit.maxCharms) * 100}%` }}/></i><b>{unit.charms}/{unit.maxCharms}</b></div>}
    {own && unit.momentum != null && <div className={`sb-bar is-momentum ${tacticReady(unit) ? 'is-full' : ''}`} title="打仗、施法、挨打都會累積氣勢，滿了就能發動戰法">
      <span>氣勢</span><i><em style={{ width: `${(unit.momentum / MOMENTUM_MAX) * 100}%` }}/></i><b>{tacticReady(unit) ? '戰法就緒' : `${unit.momentum}/${MOMENTUM_MAX}`}</b></div>}
    {own && <p className="sb-card-line is-tactic"><b>【戰法・{tacticTitle(own)}】</b>{own.text}{own.notes.length > 0 && <span className="sb-grade-notes">{own.notes.join('；')}</span>}</p>}
    {unit.side === 'player' && state.outcome == null && scenarioOf(state).lose?.includes(unit.id) && <p className="sb-card-line is-vital">撤退就會敗北{unit.trait === 'skybook' ? `・天書護主${unit.guardUsed ? '本戰已用過' : '可擋下一次致命傷'}` : ''}</p>}
    {unit.ally && state.outcome == null && <p className="sb-card-line is-ally">友軍：聽自己將領的號令，在「友軍行動」時由電腦指揮，不能下令。{escorted(state, unit) ? '會自己往發光的「撤離」處走，替他打通道路、擋住追兵吧！' : ''}</p>}
    {!unit.ally && cls.kind !== 'civ' && state.outcome == null && escorted(state, unit) && <p className="sb-card-line is-vital">護送中：走到發光的「撤離」處，選「撤離」就能平安脫身</p>}
    {warded(state, unit) && <p className="sb-card-line is-buff">妖術護體：法壇還立著，受到的傷害只剩約 {Math.round(WARD * 100)}%</p>}
    {unit.trait === 'paper' && <p className="sb-card-line is-buff">紙人：召喚它的法壇一破，就會變回廢紙</p>}
    {unit.trait === 'peerless' && <p className="sb-card-line is-buff">無雙：單打獨鬥只能打出一半傷害；兩名以上我軍貼身包夾，才能正常傷到他{bogged(state, unit) && unit.buffs?.some(buff => buff.type === 'unhorsed') ? '（現在陷在水裡，無雙失效！）' : ''}</p>}
    {unit.mount && <p className="sb-card-line is-buff">騎著{MOUNTS[unit.mount]?.name || '赤兔馬'}：移動力 +{MOUNT_MOV}，{MOUNTS[unit.mount]?.text || '渡過洪水如走平地'}</p>}
    {locked(state, unit) && <p className="sb-card-line is-buff">八門金鎖陣：站在陣中，防禦 +{Math.round(LOCK * 100)}%。從對的陣門殺進殺出，陣就破了</p>}
    {unit.move === 'hare' && unit.trait === 'peerless' && <p className="sb-card-line is-buff">赤兔馬：渡過洪水如走平地；包夾再多人，最多也只能打出 {Math.round(RED_HARE * 100)}% 傷害</p>}
    {turncoatOf(state, unit) && <p className="sb-card-line is-buff">{willing(state, unit) ? '願意倒戈：讓劉備、簡雍或軍師站到他身邊，選「勸降」' : turncoatOf(state, unit).hint || '對主公心懷不滿，時機到了就會倒戈'}</p>}
    {unit.side === 'enemy' && unit.ai?.type === 'flee' && !asleep && <p className="sb-card-line is-buff">{unit.cornered ? '退路被堵死，只能拚命了' : '正往發紅光的「退路」逃走，走到那裡就會離開戰場'}</p>}
    {['weapon', 'armor'].map(slot => <GearCardLine key={slot} unit={unit} slot={slot}/>)}
    {children}
    {beats && <p className="sb-card-line">剋制 <b>{KIND_NAME[beats]}</b>・受制於 <b>{KIND_NAME[fears]}</b></p>}
    {cls.kind === 'bow' && e.terrain.high && <p className="sb-card-line">佔據高地 · 最遠射程 +1 格</p>}
    {cls.kind !== 'civ' && <dl className="sb-stats">
      <div><dt>攻擊</dt><dd>{Math.round(e.atk)}</dd></div><div><dt>防禦</dt><dd>{Math.round(e.def)}</dd></div>
      <div><dt>策略力</dt><dd>{Math.round(e.int)}</dd></div><div><dt>移動</dt><dd>{e.mov}</dd></div>
      <div><dt>射程</dt><dd>{e.range[0] === e.range[1] ? e.range[0] : `${e.range[0]}–${e.range[1]}`}</dd></div>
      <div><dt>地形</dt><dd>{e.terrain.name}{e.terrain.def ? ` ${e.terrain.def > 0 ? '+' : ''}${Math.round(e.terrain.def * 100)}%` : ''}</dd></div>
    </dl>}
    {unit.buffs?.map(buff => <p key={buff.type} className="sb-card-line is-buff">{buffText(buff, state, profile)}</p>)}
    {lord && <p className="sb-card-line is-buff">受{unitName(lord, profile)}統率：攻擊 +{Math.round(COMMAND * 100)}%</p>}
    {seer && <p className="sb-card-line is-buff">{seer.uid === unit.uid ? '料敵機先' : `受${unitName(seer, profile)}料敵機先`}：防禦 +{Math.round(INSIGHT * 100)}%</p>}
    {unit.fury > 0 && <p className="sb-card-line is-buff">奸雄：攻擊 +{Math.round(unit.fury * FURY * 100)}%（部下每倒一人再 +10%，最多 +30%）</p>}
    <details className="sb-unit-details"><summary>兵種特性與養成</summary>
    <UnitAbilities id={unit.id} lv={unit.lv} heroStage={unit.heroStage}/>
    {[trait, classTrait, bond].filter(Boolean).map(item => <p key={item.name} className="sb-card-line"><b>【{item.name}】</b>{item.text}</p>)}
    {unit.equip && <p className="sb-card-line"><b>【{EQUIPS[unit.equip].name}】</b>{EQUIPS[unit.equip].text}</p>}
    {cls.kind === 'civ' && <p className="sb-card-line">{cls.blurb}</p>}
    </details>
  </div>;
}

// A unit's weapon or armour on its card. Named gear tells its story; a rebel
// officer's prize gear says it can be seized.
function GearCardLine({ unit, slot }) {
  const gear = unit[slot];
  const item = GEAR[gear?.item];
  if (!item) return null;
  const ours = commandable(unit);
  return <p className={`sb-card-line is-gear ${item.basic ? '' : 'is-weapon'}`}>
    <b>【{SLOT_NAME[slot]}】{gearLabel(gear)}</b>　{gearStats(gear)}
    {ours && (gear.lv >= MAX_GEAR_LEVEL ? '・最高級' : `・經驗 ${gear.exp || 0}/${gearNeed(gear.lv)}`)}
    {!item.basic && <span className="sb-gear-story">{item.owner ? '專屬・' : ''}{item.text}{unit.side === 'enemy' && item.from ? '擊倒他就能繳獲。' : ''}</span>}
  </p>;
}

function TerrainCard({ state, spot, threat, onClose }) {
  const t = terrainAt(state.map, spot.x, spot.y);
  return <div className="sb-card is-terrain">
    <header><b>{t.name} <small lang="en">{t.en}</small></b>{onClose && <button type="button" className="sb-order-back" onClick={onClose}>收起地形</button>}</header>
    <p>移動消耗 · 步兵 {t.cost.foot ?? '無法通行'}・騎兵 {t.cost.horse ?? '無法通行'}{t.cost.climb != null && t.cost.foot == null ? `・先登 ${t.cost.climb}` : ''}</p>
    <p>防禦 {t.def ? `${t.def > 0 ? '+' : ''}${Math.round(t.def * 100)}%` : '—'}{t.heal ? `・每回合恢復 ${Math.round(t.heal * 100)}%` : ''}{t.high ? '・弓兵射程 +1' : ''}</p>
    {t.fire !== 1 && <p>烈火威力 ×{t.fire}</p>}
    {state.fire && t.burn && <p>乾燥易燃・起風後火勢會延燒過來</p>}
    {terrainKey(state.map, spot.x, spot.y) === 'blaze' && <p>大火燃燒中，無法通行；困在火裡的部隊每次延燒都會受傷</p>}
    {state.fire?.wind && fireDanger(state).has(key(spot.x, spot.y)) && <p className="is-warn">冒煙中：下次延燒就會起火！</p>}
    {terrainKey(state.map, spot.x, spot.y) === 'altar' && <p className="is-warn">張寶的法壇：每回合變出紙人兵。我軍在這裡結束行動，就能潑血破壇！</p>}
    {terrainKey(state.map, spot.x, spot.y) === 'brokenaltar' && <p>被狗血潑過的法壇，妖術已經失效了</p>}
    {terrainKey(state.map, spot.x, spot.y) === 'shut' && <p className="is-warn">{scenarioOf(state)?.bar ? '城門關上了，城外的敵軍進不來。' : '城門緊閉，誰都過不去。要有人從城頭上把它打開。'}</p>}
    {openWinches(state).some(spot2 => spot2.x === spot.x && spot2.y === spot.y) && <p className="is-warn">城門絞盤：我軍在這裡結束行動（門洞裡沒有人），就能把城門關上！</p>}
    {damSpots(state).some(spot2 => spot2.x === spot.x && spot2.y === spot.y) && <p className="is-warn">河堤：我軍武將在這裡結束行動，就會決堤，大水灌進城裡！</p>}
    {t.cost.hare != null && <p>赤兔馬渡水如走平地（移動消耗 {t.cost.hare}）</p>}
    {t.wet && <p className="is-warn">泡在水裡：每回合敵軍行動前損失 {Math.round(FLOOD.soak * 100)}% 兵力（最多降到一半）；百姓會被沖走！</p>}
    {terrainKey(state.map, spot.x, spot.y) === 'roof' && <p>大水淹到屋簷，屋頂上還是乾的：百姓可以在這裡躲水</p>}
    {state.flood?.open && floodDanger(state).has(key(spot.x, spot.y)) && <p className="is-warn">水位上漲時，這裡會被淹沒！</p>}
    {terrainKey(state.map, spot.x, spot.y) === 'wall' && t.cost.climb != null && <p>只有具備「先登」的部隊能攀上城牆，站在城頭上弓兵射程 +1</p>}
    {state.escape?.some(exit => exit.x === spot.x && exit.y === spot.y) && <p className="is-warn">退路：逃跑的敵軍走到這裡，就會離開戰場</p>}
    {threat && <p>可威脅此格的敵軍 · {threat.get(key(spot.x, spot.y)) || 0} 隊</p>}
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
    const onKey = event => { if (!event.target?.closest?.('button') && (event.key === ' ' || event.key === 'Enter')) { event.preventDefault(); next(); } };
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
  const names = { maxHp: '兵力', atk: '攻擊', def: '防禦', int: '策略力', maxSp: '天書值' };
  return <div className="sb-modal is-soft" onClick={onDone}>
    <div className="sb-levelup">
      <Portrait id={portraitOf(data.unit, profile)}/>
      <div>
        <small>LEVEL UP</small>
        <h3>{unitName(data.unit, profile)} <b>Lv {data.unit.lv}</b></h3>
        {data.promotion && <p className="sb-learned">兵種進階・{data.promotion}</p>}
        {data.tactic && <p className="sb-learned is-tactic">戰法升級・{data.tacticName}：{data.tactic}</p>}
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
