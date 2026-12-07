import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { SPEED_LABEL } from './common.jsx';
import { Score } from '../music.js';

const ChineseAudio = createContext({});
export const NarrationProvider = ChineseAudio.Provider;
// `speaking` is true while a narrated line plays; `spoken` counts the lines
// that have started, so a page can tell its own line from an earlier one.
export const useNarration = () => useContext(ChineseAudio);

// Delay until the page settles so a skipped line never starts a pending voice request.
export function ReadLine({ text, automatic = true }) {
  const { narrate, stop, autoRead, quiet } = useContext(ChineseAudio);
  const timer = useRef(null);
  useEffect(() => {
    if (!text || !narrate) return undefined;
    if (automatic && autoRead && !quiet) timer.current = setTimeout(() => narrate(text), 90);
    return () => { clearTimeout(timer.current); stop?.(); };
  }, [text, automatic, quiet, autoRead, narrate, stop]);
  if (!text || !narrate) return null;
  return <button type="button" className="sb-read-line" disabled={quiet} onClick={event => {
    event.stopPropagation(); clearTimeout(timer.current); narrate(text);
  }}>朗讀中文</button>;
}

export function useQuietMode() {
  const read = () => document.documentElement.dataset.egQuiet === 'true';
  const [quiet, setQuiet] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setQuiet(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-eg-quiet'] });
    setQuiet(read());
    return () => observer.disconnect();
  }, []);
  return quiet;
}

// Each track's own volume, set so both sit well under the sound effects and
// narration. The battle march is mastered louder than the camp piece, and its
// drums want a shorter overlap at the loop point.
const TRACKS = {
  lanterns: { level: 0.09, crossfade: 4 },
  march: { level: 0.075, crossfade: 2.5 },
};

export function useScore(track, enabled) {
  const score = useRef(null);
  const ducked = useRef(false);
  useEffect(() => {
    if (!enabled || !track) return undefined;
    const current = new Score(`/audio/skybook/${track}.mp3`, TRACKS[track]);
    score.current = current;
    if (ducked.current) current.duck(true);
    current.start();
    const resume = () => current.resume();
    const visibility = () => { if (document.hidden) current.pause(); else current.resume(); };
    // Browsers hold a score until the first gesture on the page.
    window.addEventListener('pointerdown', resume, true);
    window.addEventListener('keydown', resume, true);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('pointerdown', resume, true);
      window.removeEventListener('keydown', resume, true);
      document.removeEventListener('visibilitychange', visibility);
      current.stop();
      if (score.current === current) score.current = null;
    };
  }, [track, enabled]);
  // Dips the score under a spoken line.
  return useCallback(active => { ducked.current = active; score.current?.duck(active); }, []);
}

export function GameSettings({ settings, onSetting }) {
  return <>
    <div className="sb-setting"><span>動畫速度</span><div className="sb-seg" role="group" aria-label="動畫速度">{[1, 2, 3].map(value =>
      <button type="button" key={value} aria-pressed={(settings.speed || 1) === value} className={(settings.speed || 1) === value ? 'is-on' : ''} onClick={() => onSetting('speed', value)}>{SPEED_LABEL[value]}</button>)}</div></div>
    {[['music', '背景音樂'], ['sfx', '戰場音效'], ['narration', '自動朗讀中文'], ['voice', '答題後唸出單字'], ['cinema', '攻防特寫']].map(([key, label]) =>
      <div className="sb-setting" key={key}><span>{label}</span><div className="sb-seg" role="group" aria-label={label}>
        {[true, false].map(value => <button type="button" key={String(value)} aria-pressed={(settings[key] !== false) === value}
          className={(settings[key] !== false) === value ? 'is-on' : ''} onClick={() => onSetting(key, value)}>{value ? '開' : '關'}</button>)}
      </div></div>)}
  </>;
}
