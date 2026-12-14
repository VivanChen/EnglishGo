import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { makeSeed } from '../doodle-brawl/engine/rng.js';
import { buildRunePool } from '../echo-archive/chant.js';
import { SCENARIOS } from './data/scenarios.js';
import { CAMPAIGN } from './data/story.js';
import { heroStageAt, heroStageForBattle } from './data/progression.js';
import { WEAPONS, weaponsAt, weaponsForBattle } from './data/weapons.js';
import { MOMENTUM, tacticOf } from './data/tactics.js';
import { CLASSES } from './data/classes.js';
import { UNITS } from './data/units.js';
import { battleRank, charmsFor, createBattle, rosterAfter } from './engine/battle.js';
import { DIFFICULTY, battleStats } from './engine/combat.js';
import { assignTreasure, collectTreasures, ownedTreasures } from './engine/treasures.js';
import { armoryAfter, equipGear, issuedKit, kitFor, smeltGear } from './engine/gear.js';
import { play, setSoundEnabled } from './sound.js';
import Battle from './screens/Battle.jsx';
import Briefing from './screens/Briefing.jsx';
import Camp from './screens/Camp.jsx';
import { EndScreen, NewGameScreen, SaveSlots, TitleScreen } from './screens/Menus.jsx';
import Result from './screens/Result.jsx';
import Story from './screens/Story.jsx';
import { DEFAULT_PROFILE } from './screens/common.jsx';
import { NarrationProvider, useQuietMode, useScore } from './screens/GameAudio.jsx';
import './skybook.css';

const SAVE_KEY = 'eg_skybook_save';
const SLOTS_KEY = 'eg_skybook_slots';
const noop = () => {};
export const DEFAULT_SAVE = {
  v: 1, profile: DEFAULT_PROFILE, difficulty: 'normal', step: 0,
  roster: {}, items: { herb: 2, tonic: 1 }, treasures: [], armory: {}, records: {}, flags: {}, missed: [], briefing: {}, suspended: null,
  settings: { sfx: true, speed: 1, voice: true, narration: true, music: true, cinema: true, autoStory: false },
};

// Saves from before Jian Yong joined: the village archer's progress and gear
// pass to him, the village spearman leaves, and the government troops Liu Bei
// once commanded go back to their own officers.
const RENAMED = { militia_archer: 'jianyong' };
const DISMISSED = ['militia', 'han_archer', 'han_rider'];
const renameUid = uid => {
  const [owner, ...rest] = String(uid).split(':');
  return RENAMED[owner] && rest.length ? [RENAMED[owner], ...rest].join(':') : uid;
};

function migrateRoster(roster = {}) {
  const next = {};
  for (const [id, entry] of Object.entries(roster)) {
    if (DISMISSED.includes(id)) continue;
    const to = RENAMED[id] || id;
    if (RENAMED[id] && roster[to]) continue;
    next[to] = {
      ...entry,
      ...(entry.weapon ? { weapon: renameUid(entry.weapon) } : {}),
      ...(entry.armor ? { armor: renameUid(entry.armor) } : {}),
    };
  }
  return next;
}

function migrateArmory(armory = {}) {
  const dismissed = uid => DISMISSED.includes(String(uid).split(':')[0]);
  return Object.fromEntries(Object.entries(armory).filter(([uid]) => !dismissed(uid)).map(([uid, gear]) => [renameUid(uid), gear]));
}

function migrateBattle(state) {
  if (!state?.units) return state;
  const ours = unit => unit.side === 'player' && !unit.ally;
  const units = state.units.filter(unit => !(ours(unit) && unit.id === 'militia')).map(unit => {
    if (!ours(unit) || !RENAMED[unit.id]) return unit;
    const id = RENAMED[unit.id];
    const gear = slot => (unit[slot]?.uid ? { [slot]: { ...unit[slot], uid: renameUid(unit[slot].uid) } } : {});
    return { ...unit, id, tag: unit.tag === unit.id ? id : unit.tag, name: UNITS[id].name, title: UNITS[id].title || CLASSES[UNITS[id].cls].name, trait: UNITS[id].trait || null, ...gear('weapon'), ...gear('armor') };
  });
  const retreated = (state.stats?.retreated || []).filter(id => id !== 'militia').map(id => RENAMED[id] || id);
  return { ...state, units, ...(state.stats ? { stats: { ...state.stats, retreated } } : {}) };
}

const needsMigration = save => [...Object.keys(RENAMED), ...DISMISSED].some(id => save.roster?.[id])
  || Object.keys(save.armory || {}).some(uid => [...Object.keys(RENAMED), ...DISMISSED].includes(uid.split(':')[0]))
  || save.suspended?.units?.some(unit => unit.side === 'player' && !unit.ally && (RENAMED[unit.id] || unit.id === 'militia'));

// Fill in what an older or partial save lacks.
export function normalizeSave(saved = {}) {
  const merged = {
    ...DEFAULT_SAVE, ...saved,
    profile: { ...DEFAULT_SAVE.profile, ...(saved.profile || {}) },
    items: { ...DEFAULT_SAVE.items, ...(saved.items || {}) },
    settings: { ...DEFAULT_SAVE.settings, ...(saved.settings || {}) },
  };
  if (needsMigration(merged)) {
    merged.roster = migrateRoster(merged.roster);
    merged.armory = migrateArmory(merged.armory);
    merged.suspended = migrateBattle(merged.suspended);
  }
  if (!CAMPAIGN[merged.step]) merged.step = 0;
  // JSON turns the easy mode's unlimited undo into null.
  if (merged.suspended && merged.suspended.undo == null) merged.suspended = { ...merged.suspended, undo: Infinity };
  if (merged.suspended && !SCENARIOS[merged.suspended.id]) merged.suspended = null;
  return merged;
}

export function loadSave() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { /* a broken save starts fresh */ }
  return normalizeSave(saved);
}

// The manual save slots. Each keeps the whole campaign, and the battle in
// progress if there is one; the settings stay with the device.
export const SLOT_COUNT = 5;
export function loadSlots() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(SLOTS_KEY)) || []; } catch { /* broken slots start empty */ }
  return Array.from({ length: SLOT_COUNT }, (_, i) => (saved[i]?.data && CAMPAIGN[saved[i].data.step] ? saved[i] : null));
}

export function makeSlot(save, battle = null) {
  const data = { ...save };
  delete data.settings;
  return { at: Date.now(), data: { ...data, suspended: battle ? { ...battle, fx: [] } : data.suspended } };
}

const RANK_ORDER = ['C', 'B', 'A', 'S'];
const better = (a, b) => (RANK_ORDER.indexOf(a) >= RANK_ORDER.indexOf(b) ? a : b);

// A fresh battle for the campaign step, or the one the player left mid-fight.
export function battleFor(save, id, { resume = true } = {}) {
  const stage = save.step == null ? heroStageForBattle(id) : heroStageAt(save.step);
  const weapons = save.step == null ? weaponsForBattle(id) : weaponsAt(save.step);
  if (resume && save.suspended?.id === id) {
    const state = save.suspended;
    // Older saves cache class-only stats. Recover the current ratings without
    // disturbing damage taken, spent SP, equipment or the turn in progress.
    const units = state.units.map(unit => {
      const heroStage = unit.id === 'hero' ? stage : 0;
      // Taoists saved before charms existed get a full set.
      const charms = CLASSES[unit.cls].magic && unit.charms == null ? { charms: charmsFor(state.difficulty), maxCharms: charmsFor(state.difficulty) } : {};
      // Battles saved before weapons and armour: hand out what each would carry now.
      const ours = unit.side === 'player' && !unit.ally && !SCENARIOS[id].allies?.[unit.id];
      const kit = unit.armor === undefined ? (ours ? kitFor(unit.id, { entry: save.roster?.[unit.id], armory: save.armory, forged: weapons, lv: unit.lv }) : issuedKit(unit.id, unit.lv, unit.side === 'enemy')) : null;
      const weapon = kit ? { weapon: kit.weapon, armor: kit.armor } : {};
      // Battles saved before allies acted on their own: hand the guests over to the computer.
      const plan = unit.side === 'player' && unit.ally === undefined ? SCENARIOS[id].allies?.[unit.id] : null;
      const ally = plan ? { ally: true, ai: { type: 'charge', ...plan, post: { x: unit.x, y: unit.y } } } : {};
      // Battles saved before tactics existed: start the officers' Momentum now.
      const momentum = ours && tacticOf(unit) && unit.momentum == null ? { momentum: MOMENTUM.start } : {};
      return { ...unit, ...charms, ...weapon, ...ally, ...momentum, heroStage, stats: battleStats(unit.id, unit.lv, unit.side, state.difficulty, heroStage) };
    });
    const collected = state.treasure?.found ? [state.treasure.item] : [];
    const treasures = collectTreasures(ownedTreasures(save), state.treasures, collected, units.map(unit => unit.equip));
    return { ...state, units, treasures, fx: [] };
  }
  const brief = save.briefing?.[id] || {};
  // In the prologue the Skybook has already warned of the ambush in the woods.
  // On easy it always marks where the battle's treasure lies.
  const scout = DIFFICULTY[save.difficulty]?.scout || {};
  const marks = id === 'zhuo' ? { ambush: true, ...scout } : { ...scout, ...(brief.marks || {}) };
  const state = createBattle(SCENARIOS[id], {
    roster: save.roster, difficulty: save.difficulty, items: save.items, treasures: ownedTreasures(save),
    seed: makeSeed(), marks, heroStage: stage, weapons, armory: save.armory, campaign: save.flags || {},
  });
  if (brief.undo && Number.isFinite(state.undo)) state.undo += brief.undo;
  return state;
}

export default function Skybook({ lv = 'junior', onBack, onXp, trackWeak, deps = {} }) {
  const { V, speak = noop, stopSpeech = noop, loadExtraWords, fetchCloudVocab } = deps;
  const [save, setSave] = useState(loadSave);
  const [view, setView] = useState('title');
  const [pool, setPool] = useState(() => buildRunePool(V?.[lv] || []));
  const [battle, setBattle] = useState(null);
  const [screenKey, setScreenKey] = useState(0);
  const [result, setResult] = useState(null);
  const [slots, setSlots] = useState(loadSlots);
  // The open save sheet: { mode: 'save' | 'load', battle, canSave }.
  const [slotSheet, setSlotSheet] = useState(null);
  const root = useRef(null);
  const settings = save.settings;
  const entry = CAMPAIGN[save.step] || CAMPAIGN[0];
  const kind = view === 'play' ? (entry.type === 'battle' && result ? 'result' : entry.type) : view;
  const quiet = useQuietMode();
  const duckMusic = useScore(kind === 'battle' ? 'march' : 'lanterns', settings.music && !quiet);
  const [voice, setVoice] = useState({ speaking: false, spoken: 0 });
  const narrate = useCallback(text => {
    const release = () => { duckMusic(false); setVoice(current => (current.speaking ? { ...current, speaking: false } : current)); };
    const start = () => { duckMusic(true); setVoice(current => ({ speaking: true, spoken: current.spoken + 1 })); };
    speak(text, 'zh-TW', 1, { apiTts: true, onstart: start, onend: release, oncancel: release, onerror: release });
  }, [speak, duckMusic]);
  useEffect(() => () => stopSpeech(), [kind, save.step, stopSpeech]);

  useEffect(() => { setSoundEnabled(settings.sfx); }, [settings.sfx]);
  useEffect(() => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage full: play on */ }
  }, [save]);

  // Words come from the learner's level, plus any extra and cloud lists.
  useEffect(() => {
    let active = true;
    Promise.allSettled([loadExtraWords?.(), fetchCloudVocab?.(lv, 160)]).then(([extra, cloud]) => {
      if (!active) return;
      setPool(buildRunePool([...(V?.[lv] || []), ...(extra.status === 'fulfilled' ? extra.value?.[lv] || [] : []), ...(cloud.status === 'fulfilled' ? cloud.value || [] : [])]));
    });
    return () => { active = false; stopSpeech(); };
  }, [lv, V, loadExtraWords, fetchCloudVocab, stopSpeech]);

  // Keep the game framed under the app's navigation bar.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || /jsdom/i.test(navigator.userAgent)) return;
    const nav = document.querySelector('.eg-app-nav');
    const viewport = window.visualViewport;
    const fit = () => {
      const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      const top = Math.ceil(Math.max(viewport?.offsetTop || 0, nav?.getBoundingClientRect().bottom || 0)) + 4;
      el.style.setProperty('--sb-top', `${top}px`);
      el.style.setProperty('--sb-h', `${Math.max(1, Math.floor(bottom - top - 6))}px`);
    };
    fit();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    if (nav) observer?.observe(nav);
    window.addEventListener('resize', fit);
    window.addEventListener('scroll', fit, { passive: true });
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', fit);
      window.removeEventListener('scroll', fit);
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
    };
  }, [kind]);

  // Enter a battle step with a battle ready.
  useEffect(() => {
    if (view === 'play' && entry.type === 'battle' && !battle && !result) setBattle(battleFor(save, entry.id));
  }, [view, entry, battle, result]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSetting = useCallback((key, value) => setSave(previous => ({ ...previous, settings: { ...previous.settings, [key]: value } })), []);
  const equip = useCallback((item, bearer) => setSave(previous => assignTreasure(previous, item, bearer)), []);
  const arm = useCallback((id, slot, uid) => setSave(previous => equipGear(previous, id, slot, uid)), []);
  const smelt = useCallback((uid, id) => setSave(previous => smeltGear(previous, uid, id)), []);
  const earnTreasure = useCallback(item => setSave(previous => ({
    ...previous, treasures: collectTreasures(ownedTreasures(previous), item),
  })), []);
  // A story scene that forges the brothers' weapons puts them in their hands.
  const advance = useCallback(() => setSave(previous => {
    const scene = CAMPAIGN[previous.step];
    const roster = { ...previous.roster };
    for (const weapon of Object.values(WEAPONS)) {
      if (scene?.type === 'story' && weapon.scene === scene.id && roster[weapon.owner]) roster[weapon.owner] = { ...roster[weapon.owner], weapon: null };
    }
    return { ...previous, roster, step: Math.min(CAMPAIGN.length - 1, previous.step + 1) };
  }), []);
  const suspend = useCallback(state => setSave(previous => ({ ...previous, suspended: state })), []);

  // Write the campaign as it stands, with the battle on the field, to a slot.
  const saveSlot = index => {
    const next = slots.map((slot, i) => (i === index ? makeSlot(save, slotSheet?.battle) : slot));
    try { localStorage.setItem(SLOTS_KEY, JSON.stringify(next)); } catch { return false; }
    setSlots(next);
    return true;
  };
  const loadSlot = index => {
    const slot = slots[index];
    if (!slot) return;
    stopSpeech();
    setSave(previous => ({ ...normalizeSave(slot.data), settings: previous.settings }));
    setBattle(null);
    setResult(null);
    setScreenKey(value => value + 1);
    setSlotSheet(null);
    setView('play');
  };
  const openSlots = useCallback((mode, battleState = null, canSave = true) => setSlotSheet({ mode, battle: battleState, canSave }), []);
  const saveHere = useCallback(() => openSlots('save'), [openSlots]);

  const startNew = ({ profile, difficulty }) => {
    // The supplies the army sets out with depend on the difficulty.
    const items = { ...DEFAULT_SAVE.items, ...(DIFFICULTY[difficulty]?.supplies || {}) };
    setSave(previous => ({ ...DEFAULT_SAVE, settings: previous.settings, profile, difficulty, items }));
    setBattle(null);
    setResult(null);
    setView('play');
  };

  const battleEnded = useCallback((state, log) => {
    const won = state.outcome === 'victory';
    const rank = won ? battleRank(state) : null;
    for (const word of log.words) trackWeak?.(word.w, word.ok ? -1 : 1);
    onXp?.(won ? 20 + ({ S: 10, A: 6, B: 3 }[rank] || 0) : 5);
    setSave(previous => ({
      ...previous,
      suspended: null,
      records: won ? { ...previous.records, [state.id]: { rank: previous.records[state.id] ? better(rank, previous.records[state.id].rank) : rank, turns: Math.min(state.turn, previous.records[state.id]?.turns || 99) } } : previous.records,
    }));
    setResult({ state, log });
  }, [onXp, trackWeak]);

  // Carry the winners' growth, items and choices into the story.
  const keepVictory = () => {
    const { state, log } = result;
    const missed = [];
    for (const word of log.words) if (!word.ok && !missed.some(item => item.w === word.w)) missed.push({ w: word.w, m: word.m });
    setSave(previous => ({
      ...previous,
      roster: rosterAfter(state, previous.roster),
      armory: armoryAfter(state, previous.armory),
      items: { ...state.items },
      treasures: collectTreasures(ownedTreasures(previous), state.treasures),
      // A scenario may note how its battle went for the story that follows (SCENARIOS[id].flags).
      flags: { ...previous.flags, recruited: previous.flags.recruited || state.stats.recruited > 0, [`won_${state.id}`]: true, ...(SCENARIOS[state.id]?.flags?.(state) || {}) },
      missed: missed.slice(0, 10),
      step: Math.min(CAMPAIGN.length - 1, previous.step + 1),
    }));
    setResult(null);
    setBattle(null);
  };

  const retry = () => {
    setResult(null);
    setBattle(battleFor(save, entry.id, { resume: false }));
    setScreenKey(value => value + 1);
  };

  const toTitle = () => {
    stopSpeech();
    if (result?.state.outcome === 'victory') keepVictory();
    else if (result) { setResult(null); setBattle(null); }
    setBattle(null);
    setView('title');
  };

  const leaveBattle = () => { setBattle(null); setView('title'); };

  let screen;
  if (view === 'new') screen = <NewGameScreen hadSave={save.step > 0 || Boolean(save.suspended)} onStart={startNew} onBack={() => setView('title')}/>;
  else if (view === 'play') {
    if (entry.type === 'story') screen = <Story key={`story-${save.step}-${screenKey}`} id={entry.id} profile={save.profile} flags={save.flags} speak={speak}
      autoRead={settings.narration} onNarration={value => setSetting('narration', value)}
      autoPlay={Boolean(settings.autoStory)} onAutoPlay={value => setSetting('autoStory', value)} onDone={advance}
      paused={Boolean(slotSheet)} onSave={saveHere}/>;
    else if (entry.type === 'camp') screen = <Camp key={`camp-${save.step}-${screenKey}`} save={save} onEquip={equip} onArm={arm} onSmelt={smelt} onSave={saveHere} onEarnTreasure={earnTreasure} profile={save.profile} pool={pool} speak={speak} onDone={({ herbs, words }) => {
      for (const word of words) trackWeak?.(word.w, word.ok ? -1 : 1);
      setSave(previous => ({
        ...previous, items: { ...previous.items, herb: (previous.items.herb || 0) + herbs },
        missed: [], step: previous.step + 1,
      }));
    }}/>;
    else if (entry.type === 'briefing') screen = <Briefing key={`brief-${save.step}-${screenKey}`} id={entry.id} save={save} onEquip={equip} onArm={arm} onSmelt={smelt} onSave={saveHere} speak={speak} onStart={({ marks, undo }) => {
      setSave(previous => ({ ...previous, briefing: { ...previous.briefing, [entry.id]: { marks, undo } }, step: previous.step + 1 }));
    }}/>;
    else if (entry.type === 'battle') {
      if (result) screen = <Result result={result} profile={save.profile} speak={speak} onContinue={() => { play('pick'); keepVictory(); }} onRetry={retry} onTitle={toTitle}/>;
      else if (battle) screen = <Battle key={`battle-${screenKey}-${save.step}`} initial={battle} profile={save.profile} pool={pool} settings={settings} onSetting={setSetting} speak={speak} onSuspend={suspend} onEnd={battleEnded} onQuit={leaveBattle} onSlots={openSlots}/>;
      else screen = <div className="sb-loading">佈陣中……</div>;
    } else screen = <EndScreen save={save} onEquip={equip} onArm={arm} onSmelt={smelt} onTitle={() => setView('title')}/>;
  } else screen = <TitleScreen save={save} settings={settings} onSetting={setSetting} onBack={onBack} onNew={() => setView('new')} onContinue={() => { setBattle(null); setView('play'); }}
    onLoad={() => openSlots('load')}/>;

  return <NarrationProvider value={{ narrate, stop: stopSpeech, autoRead: settings.narration, quiet, speaking: voice.speaking, spoken: voice.spoken }}>
    <div ref={root} className={`sb-root is-${kind}`}>{screen}
      {slotSheet && <SaveSlots mode={slotSheet.mode} slots={slots} canSave={slotSheet.canSave}
        onMode={view === 'play' ? mode => setSlotSheet(sheet => ({ ...sheet, mode })) : null}
        onSave={saveSlot} onLoad={loadSlot} onClose={() => setSlotSheet(null)}/>}
    </div>
  </NarrationProvider>;
}
