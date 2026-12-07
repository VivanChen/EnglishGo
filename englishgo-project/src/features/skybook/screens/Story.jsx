import { useEffect, useMemo, useRef, useState } from 'react';
import { CAMPAIGN, SEALS, STORY, sealsLitBy } from '../data/story.js';
import { EQUIPS } from '../data/spells.js';
import { AWAKENINGS } from '../data/progression.js';
import { UNITS } from '../data/units.js';
import { WEAPONS } from '../data/weapons.js';
import { play } from '../sound.js';
import { ReadLine } from './GameAudio.jsx';
import { IMG, Portrait, fill, speakerOf, useAdvanceKey, useTypewriter } from './common.jsx';

// Which conditional lines a scene keeps, from what happened in battle.
function keep(step, flags) {
  if (!step.if) return true;
  const negate = step.if.startsWith('!');
  const value = Boolean(flags[step.if.replace('!', '')]);
  return negate ? !value : value;
}

// `fresh` marks the seals this very scene lights, so they flare up.
export function SealsPage({ lit = [], fresh = [] }) {
  return <div className="sb-seals">
    <div className="sb-seals-head"><small>無字天書・末頁</small><h3>六道逆命印記</h3><p>天書記著六件遺憾。改寫一件，便點亮一道印記。</p></div>
    <ol>{SEALS.map((seal, i) => <li key={seal.id} className={`${lit.includes(seal.id) ? 'is-lit' : ''}${fresh.includes(seal.id) ? ' is-fresh' : ''}`}>
      <span className="sb-seal-mark" aria-hidden="true">{'壹貳參肆伍陸'[i]}</span>
      <span><b>{seal.name}</b><small>{seal.text}</small></span>
    </li>)}</ol>
  </div>;
}

export default function Story({ id, profile, flags = {}, speak, autoRead, onNarration, onDone }) {
  const steps = useMemo(() => (STORY[id] || []).filter(step => keep(step, flags)), [id, flags]);
  const [index, setIndex] = useState(0);
  const [bg, setBg] = useState(null);
  const [cast, setCast] = useState({ left: null, right: null });
  const [effect, setEffect] = useState(null);
  const step = steps[index];
  const awakening = step?.awakening && AWAKENINGS.find(reward => reward.scene === id);
  const gift = awakening && EQUIPS[CAMPAIGN.find(entry => entry.type === 'story' && entry.id === id)?.treasure];
  const forged = step?.weapons ? Object.values(WEAPONS).filter(weapon => weapon.scene === id) : [];
  const seals = step?.seals === 'light' ? sealsLitBy(id) : { lit: [], fresh: [] };
  const isLine = Boolean(step?.who);
  const speaker = isLine ? speakerOf(step.who, profile) : null;
  const text = isLine ? fill(step.text, profile) : '';
  // A page in English is read aloud in English; a page in Chinese is narrated.
  const english = Boolean(step?.book && /^[A-Za-z][A-Za-z .,'!?-]*$/.test(step.book));
  const narration = text || (step?.book && !english ? step.book : '') ||
    (step?.seals ? (seals.fresh.length ? SEALS.filter(seal => seals.fresh.includes(seal.id)).map(seal => `逆命印記「${seal.name}」點亮了。${seal.text}`).join('。')
      : SEALS.map(seal => seal.name + '。' + seal.text).join('。')) : '') ||
    forged.map(weapon => `${UNITS[weapon.owner].name}的${weapon.name}。${weapon.text}`).join('') ||
    (awakening ? `${awakening.event}。${awakening.name}，${awakening.label}永久增加${awakening.gain}點。` : step?.title && fill(step.title, profile));
  const typer = useTypewriter(text);
  const finished = useRef(false);
  const handlers = useRef({ onDone, speak });
  handlers.current = { onDone, speak };
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    handlers.current.onDone();
  };

  // Backdrops and effects play by themselves; everything else waits for a tap.
  useEffect(() => {
    if (!step) { finish(); return undefined; }
    if (step.bg) { setBg(step.bg); setIndex(i => i + 1); return undefined; }
    if (step.fx) {
      setEffect(step.fx);
      play(step.fx === 'shake' ? 'hit' : 'thunder');
      const timer = setTimeout(() => { setEffect(null); setIndex(i => i + 1); }, step.fx === 'white' ? 1100 : 650);
      return () => clearTimeout(timer);
    }
    if (step.book) play('page');
    if (step.title) play('phase');
    if (step.awakening) play('levelup');
    if (step.weapons || step.seals === 'light') play('treasure');
    if (english) handlers.current.speak?.(/^[A-Z]+$/.test(step.book) ? step.book.toLowerCase() : step.book);
    return undefined;
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!speaker || speaker.narrator || speaker.voice || !speaker.portrait) return;
    setCast(previous => ({ ...previous, [speaker.side]: speaker.portrait }));
  }, [speaker?.portrait, speaker?.side, speaker?.narrator, speaker?.voice]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => {
    if (!step || step.bg || step.fx) return;
    if (isLine && !typer.done) { typer.finish(); return; }
    play('select');
    setIndex(i => i + 1);
  };
  useAdvanceKey(next);

  const skip = () => { play('page'); finish(); };

  const speaking = speaker && !speaker.narrator && !speaker.voice ? speaker.side : null;
  return <div className={`sb-story ${effect ? `fx-${effect}` : ''}`} onClick={next}>
    <div className="sb-story-bg" style={bg ? { backgroundImage: `url(${IMG}/scenes/${bg}.webp)` } : undefined}/>
    <div className="sb-story-vignette"/>
    {['left', 'right'].map(side => cast[side] && <div key={side} className={`sb-story-actor is-${side} ${speaking === side ? 'is-speaking' : ''}`}>
      <Portrait id={cast[side]} mirrored={side === 'right'}/>
    </div>)}

    {step?.title && <div className="sb-chapter-card"><div><h2>{fill(step.title, profile)}</h2>{step.en && <p lang="en">{step.en}</p>}<small>點一下繼續</small></div></div>}
    {step?.book && <div className="sb-book-page"><div className={/^[A-Z]+$/.test(step.book) ? 'is-word' : english ? 'is-english' : ''}><small>無字天書</small><p lang={english ? 'en' : undefined}>{step.book}</p><em>點一下繼續</em></div></div>}
    {step?.seals && <div className="sb-book-page is-seals"><div><SealsPage lit={seals.lit} fresh={seals.fresh}/><em>點一下繼續</em></div></div>}
    {forged.length > 0 && <div className="sb-book-page is-forge"><div>
      <small>神兵鍛成</small>
      <ul className="sb-forge">{forged.map(weapon => <li key={weapon.name}>
        <Portrait id={UNITS[weapon.owner].portrait}/>
        <span><b>{weapon.name}</b><i lang="en">{weapon.en}</i><strong>{UNITS[weapon.owner].name}專屬</strong><span>{weapon.text}</span></span>
      </li>)}</ul>
      <em>點一下繼續</em>
    </div></div>}
    {awakening && <div className="sb-book-page"><div>
      <small>天書覺醒・{awakening.event}</small><p>{awakening.name}</p>
      <strong>{profile.name}的{awakening.label}永久 +{awakening.gain}</strong>
      {gift && <small>獲得{gift.name}</small>}<em>點一下繼續</em>
    </div></div>}

    {isLine && <div className={`sb-story-box ${speaker.narrator ? 'is-narrator' : ''} ${speaker.voice ? 'is-voice' : ''} ${step.think ? 'is-think' : ''} is-${speaker.side}`}>
      {speaker.name && !speaker.narrator && <span className="sb-story-name">{step.think ? `${speaker.name}（心想）` : speaker.name}</span>}
      <p>{step.think ? `（${typer.shown}${typer.done ? '）' : ''}` : typer.shown}{typer.done && <i className="sb-next-mark" aria-hidden="true">▼</i>}</p>
    </div>}

    <div className="sb-story-read"><ReadLine text={narration}/>
      {onNarration && <button type="button" className="sb-read-line" aria-pressed={autoRead} onClick={event => {
        event.stopPropagation(); onNarration(!autoRead);
      }}>自動朗讀{autoRead ? '開' : '關'}</button>}
    </div>
    <button type="button" className="sb-skip" onClick={event => { event.stopPropagation(); skip(); }}>跳過劇情 ≫</button>
  </div>;
}
