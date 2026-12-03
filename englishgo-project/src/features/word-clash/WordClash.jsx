import { useCallback, useEffect, useRef, useState } from 'react';
import { buildRunePool } from '../echo-archive/chant.js';
import { makeSeed } from '../doodle-brawl/engine/rng.js';
import { CPU_LEVELS, FIGHTER_IDS, FIGHTERS, STAGE_IDS } from './data/fighters.js';
import { play, setSoundEnabled } from './sound.js';
import BattleScreen from './screens/BattleScreen.jsx';
import { SetupScreen, TitleScreen } from './screens/Menus.jsx';
import ResultScreen from './screens/ResultScreen.jsx';
import './word-clash.css';

const META_KEY = 'eg_word_clash_meta';
export const DEFAULT_META = {
  matches: 0, versus: 0, cpuWins: { easy: 0, normal: 0, hard: 0 }, bestCombo: 0,
  last: { p1: 'blaze', p2: 'frost', cpu: 'random', cpuLevel: 'easy' },
  settings: { sfx: true, voice: true, rounds: 3, time: 60, direction: 'mix' },
};

function loadMeta() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch { /* a broken save starts fresh */ }
  return {
    ...DEFAULT_META, ...saved,
    cpuWins: { ...DEFAULT_META.cpuWins, ...(saved.cpuWins || {}) },
    last: { ...DEFAULT_META.last, ...(saved.last || {}) },
    settings: { ...DEFAULT_META.settings, ...(saved.settings || {}) },
  };
}

const randomOf = list => list[Math.floor(Math.random() * list.length)];

// Turns the setup choices into a match: a random computer fighter is picked
// here (preferring a different one from the player's), and so is the stage.
export function matchConfig({ mode, p1, p2, cpuLevel, settings }) {
  const rival = mode === '1p' && p2 === 'random' ? randomOf(FIGHTER_IDS.filter(id => id !== p1)) : p2;
  return {
    seed: makeSeed(), mode, fighters: [p1, FIGHTERS[rival] ? rival : 'frost'],
    cpuLevel: CPU_LEVELS[cpuLevel] ? cpuLevel : 'normal',
    rounds: settings.rounds === 1 ? 1 : 3, roundTime: (settings.time || 60) * 1000,
    direction: settings.direction || 'mix', stage: randomOf(STAGE_IDS),
  };
}

export default function WordClash({ lv = 'elementary', onBack, onXp, trackWeak, deps = {} }) {
  const { V, speak = () => {}, stopSpeech = () => {}, loadExtraWords, fetchCloudVocab } = deps;
  const [view, setView] = useState('title');
  const [mode, setMode] = useState('1p');
  const [meta, setMeta] = useState(loadMeta);
  const [pool, setPool] = useState(() => buildRunePool(V?.[lv] || []));
  const [config, setConfig] = useState(null);
  const [result, setResult] = useState(null);
  const [battleKey, setBattleKey] = useState(0);
  const root = useRef(null);
  const settings = meta.settings;

  useEffect(() => { setSoundEnabled(settings.sfx); }, [settings.sfx]);
  useEffect(() => { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* storage full: play on */ } }, [meta]);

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
  useEffect(() => {
    const el = root.current;
    if (!el || /jsdom/i.test(navigator.userAgent)) return;
    const nav = document.querySelector('.eg-app-nav')?.getBoundingClientRect().height || 0;
    el.style.setProperty('--wc-nav', `${nav}px`);
    const top = el.getBoundingClientRect().top + window.scrollY - nav - 8;
    if (Math.abs(window.scrollY - top) > 4) window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  }, [view]);
  // On phones the battle fills the screen and the page must not scroll under a finger.
  useEffect(() => {
    if (view !== 'battle' || typeof window.matchMedia !== 'function' || !window.matchMedia('(max-width: 720px)').matches) return undefined;
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => { html.style.overflow = previous; };
  }, [view]);

  const setSetting = useCallback((key, value) => setMeta(previous => ({ ...previous, settings: { ...previous.settings, [key]: value } })), []);

  const start = choice => {
    setMeta(previous => ({ ...previous, last: { ...previous.last, p1: choice.p1, ...(choice.mode === '1p' ? { cpu: choice.p2, cpuLevel: choice.cpuLevel } : { p2: choice.p2 }) } }));
    setConfig(matchConfig({ ...choice, settings }));
    setBattleKey(key => key + 1);
    setResult(null);
    setView('battle');
  };

  const rematch = () => {
    if (!config) return;
    setConfig(previous => ({ ...previous, seed: makeSeed(), stage: randomOf(STAGE_IDS) }));
    setBattleKey(key => key + 1);
    setResult(null);
    setView('battle');
  };

  const finish = useCallback(match => {
    const [p1] = match.players;
    const solo = match.mode === '1p';
    const won = solo && match.winner === 0;
    setMeta(previous => ({
      ...previous,
      matches: previous.matches + 1,
      versus: previous.versus + (solo ? 0 : 1),
      cpuWins: won ? { ...previous.cpuWins, [match.cpuLevel]: (previous.cpuWins[match.cpuLevel] || 0) + 1 } : previous.cpuWins,
      bestCombo: Math.max(previous.bestCombo, ...match.players.filter((_, side) => !(solo && side === 1)).map(p => p.stats.maxCombo)),
    }));
    // Only the learner's own answers count toward their review list.
    if (solo) Object.values(p1.words).forEach(word => trackWeak?.(word.w, word.wrong ? 1 : -1));
    onXp?.(solo ? (won ? 15 : 5) : 8);
    play(solo && match.winner === 1 ? 'lose' : 'win');
    setResult(match);
    setView('result');
  }, [onXp, trackWeak]);

  const toTitle = () => { stopSpeech(); setView('title'); };

  let screen;
  if (view === 'setup') screen = <SetupScreen mode={mode} meta={meta} onSetting={setSetting} onStart={start} onBack={() => setView('title')}/>;
  else if (view === 'battle' && config) screen = <BattleScreen key={battleKey} config={config} pool={pool} settings={settings} onSetting={setSetting} speak={speak} onFinish={finish} onQuit={toTitle}/>;
  else if (view === 'result' && result) screen = <ResultScreen match={result} speak={speak} onAgain={rematch} onSetup={() => setView('setup')} onTitle={toTitle}/>;
  else screen = <TitleScreen meta={meta} onSetting={setSetting} onBack={onBack} onMode={next => { setMode(next); play('pick'); setView('setup'); }}/>;

  return <div ref={root} className={`wc-root is-${view}`}>{screen}</div>;
}
