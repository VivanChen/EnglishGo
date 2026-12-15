import { useEffect, useRef, useState } from 'react';
import { SPEED_LABEL } from './common.jsx';
import { Score } from '../music.js';

// The game speaks only English (the skybook's words and lines); the Chinese
// story text is there to read, never read aloud.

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
// the spoken English. The battle march is mastered louder than the camp
// piece, and its drums want a shorter overlap at the loop point.
const TRACKS = {
  lanterns: { level: 0.09, crossfade: 4 },
  march: { level: 0.075, crossfade: 2.5 },
};

export function useScore(track, enabled) {
  const score = useRef(null);
  useEffect(() => {
    if (!enabled || !track) return undefined;
    const current = new Score(`/audio/skybook/${track}.mp3`, TRACKS[track]);
    score.current = current;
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
}

export function GameSettings({ settings, onSetting }) {
  return <>
    <div className="sb-setting"><span>動畫速度</span><div className="sb-seg" role="group" aria-label="動畫速度">{[1, 2, 3].map(value =>
      <button type="button" key={value} aria-pressed={(settings.speed || 1) === value} className={(settings.speed || 1) === value ? 'is-on' : ''} onClick={() => onSetting('speed', value)}>{SPEED_LABEL[value]}</button>)}</div></div>
    {[['music', '背景音樂'], ['sfx', '戰場音效'], ['voice', '答題後唸出單字'], ['cinema', '攻防特寫']].map(([key, label]) =>
      <div className="sb-setting" key={key}><span>{label}</span><div className="sb-seg" role="group" aria-label={label}>
        {[true, false].map(value => <button type="button" key={String(value)} aria-pressed={(settings[key] !== false) === value}
          className={(settings[key] !== false) === value ? 'is-on' : ''} onClick={() => onSetting(key, value)}>{value ? '開' : '關'}</button>)}
      </div></div>)}
  </>;
}
