import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FeatureHeader from '../../components/FeatureHeader.jsx';
import { HOORAY_WORDS } from '../../data/hanlinHoorayWords.js';
import { practiceText, maxLength, splitText } from './practice.js';
import { Icon, Pencil, ScriptExample } from './Icons.jsx';
import PracticePad from './PracticePad.jsx';
import './handwriting.css';

const alphabet = [...'abcdefghijklmnopqrstuvwxyz'];
const categories = { lower: '小寫', upper: '大寫', words: '單字', custom: '自訂' };
const warmups = {
  elementary: [HOORAY_WORDS[1], HOORAY_WORDS[0], ...HOORAY_WORDS.slice(2)],
  junior: [
    { w: 'hello', m: '你好' }, { w: 'smile', m: '微笑' }, { w: 'little', m: '小的' },
    { w: 'always', m: '總是' }, { w: 'friend', m: '朋友' }, { w: 'future', m: '未來' },
  ],
  senior: [
    { w: 'dream', m: '夢想' }, { w: 'focus', m: '專注' }, { w: 'believe', m: '相信' },
    { w: 'inspire', m: '啟發' }, { w: 'creative', m: '有創意的' }, { w: 'journey', m: '旅程' },
  ],
};

function practiceLists(lv, words, card, custom) {
  const items = [...warmups[lv], ...words];
  const fromCard = practiceText(card?.word);
  if (fromCard) {
    const art = items.find(entry => entry.w === fromCard && entry.m === card.meaning)?.img;
    items.unshift({ w: fromCard, m: card.meaning, img: art });
  }
  const unique = new Map();
  for (const entry of items) {
    const w = practiceText(entry.w);
    if (w && !unique.has(w)) unique.set(w, { ...entry, w });
  }
  return {
    lower: alphabet.map(w => ({ w, m: '小寫字母' })),
    upper: alphabet.map(w => ({ w: w.toUpperCase(), m: '大寫字母' })),
    words: [...unique.values()],
    custom: [{ w: custom, m: '自訂內容' }],
  };
}

function WordTitle({ item, speak, parts, section, toggleSplit }) {
  let offset = 0;
  for (let i = 0; i < section; i++) offset = item.w.indexOf(parts[i], offset) + parts[i].length;
  const start = item.w.indexOf(parts[section], offset);
  return <div className="hw-target">
    <div className="hw-picture">
      {item.img?.startsWith('/images/') ? <img src={item.img} alt="" /> : <Pencil />}
    </div>
    <div className="hw-word">
      <h3 lang="en">{parts.length > 1 ? <>{item.w.slice(0, start)}<span className="hw-current">{parts[section]}</span>{item.w.slice(start + parts[section].length)}</> : item.w}</h3>
      <span>{item.m}{parts.length > 1 && ` · 第 ${section + 1} / ${parts.length} 段`}</span>
    </div>
    <button type="button" className="hw-sound" aria-label={`播放 ${item.w} 發音`} onClick={() => speak(item.w)}>
      <Icon name="sound" />
    </button>
    {item.w.length > 6 && <button type="button" className="hw-split" onClick={toggleSplit}>
      <Icon name="zoom" size={17}/>{parts.length > 1 ? '完整寫' : '分段寫'}
    </button>}
  </div>;
}

// Keep the same canvas mounted for native fullscreen and for platforms
// that can only expand to the browser viewport.
function useFullscreen() {
  const host = useRef(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === host.current);
    const escape = event => {
      if (event.key === 'Escape' && !document.fullscreenElement) setExpanded(false);
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  function toggle() {
    setExpanded(!expanded);
    if (expanded && document.fullscreenElement === host.current) {
      document.exitFullscreen().catch(() => setExpanded(document.fullscreenElement === host.current));
    } else if (!expanded && document.fullscreenEnabled) {
      host.current.requestFullscreen?.().catch(() => { /* CSS fallback is already active. */ });
    }
  }
  return { host, expanded, toggle };
}

export default function Handwriting({ lv, words, card, onBack, onXp, speak, stopSpeech }) {
  const [joined, setJoined] = useState(lv !== 'elementary');
  const [category, setCategory] = useState('words');
  const [index, setIndex] = useState(0);
  const [custom, setCustom] = useState('Hello');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  const [split, setSplit] = useState(() => window.innerWidth <= 600);
  const [section, setSection] = useState(0);
  const [pen, setPen] = useState({ color: '#2563db', weight: 5.4 });
  const [speed, setSpeed] = useState(1);
  const [guided, setGuided] = useState(false);
  const [penOnly, setPenOnly] = useState(false);
  const fullscreen = useFullscreen();
  const [attempt, setAttempt] = useState(0);
  const input = useRef(null);
  const awards = useRef(new Set());
  const lists = useMemo(() => practiceLists(lv, words, card, custom), [lv, words, card, custom]);
  const list = lists[category], item = list[index];
  const parts = split ? splitText(item.w) : [item.w];
  const text = parts[section];
  const isCustom = category === 'custom';
  const exercise = JSON.stringify([joined, item.w, parts.length, section]);
  const complete = useCallback(() => {
    if (awards.current.has(exercise)) return false;
    awards.current.add(exercise);
    onXp(10);
    return true;
  }, [exercise, onXp]);

  function select(nextCategory, nextIndex = 0) {
    stopSpeech();
    setCategory(nextCategory);
    setIndex(nextIndex);
    setSection(0);
    setError(false);
  }

  function applyText(event) {
    event.preventDefault();
    const value = practiceText(draft);
    if (!value) { setError(true); input.current.focus(); return; }
    stopSpeech();
    setCustom(value);
    setDraft(value);
    setSection(0);
    setAttempt(n => n + 1);
    input.current.blur();
  }

  const prevPart = section > 0, nextPart = section < parts.length - 1;
  const navigation = <div className="hw-nav">
    {(!isCustom || prevPart) && <button type="button"
      onClick={() => prevPart ? setSection(section - 1) : select(category, (index + list.length - 1) % list.length)}>
      <Icon name="left" size={17} />{prevPart ? '上一段' : '上一題'}
    </button>}
    {isCustom && !nextPart ?
      <button type="button" className="hw-next" onClick={() => setAttempt(n => n + 1)}>
        <Icon name="replay" />再練一次
      </button> :
      <button type="button" className="hw-next" onClick={() => nextPart ? setSection(section + 1) : select(category, (index + 1) % list.length)}>
        {nextPart ? '下一段' : '下一題'}<Icon name="right" size={17} />
      </button>}
  </div>;

  return <div ref={fullscreen.host} className={`hw-studio${fullscreen.expanded ? ' is-expanded' : ''}`}>
    <FeatureHeader title="手寫練習" onBack={onBack}>
      <div className="hw-script" role="group" aria-label="書寫字體">
        {[false, true].map(value => <button key={String(value)} type="button" aria-pressed={joined === value}
          onClick={() => setJoined(value)}>
          <ScriptExample joined={value} />{value ? '草寫' : '正楷'}
        </button>)}
      </div>
    </FeatureHeader>

    <div className="hw-chooser">
      <div className="hw-tabs" role="group" aria-label="練習內容">
        {Object.entries(categories).map(([id, label]) => <button type="button" key={id}
          aria-pressed={category === id} onClick={() => { if (category !== id) select(id); }}>
          {id === 'custom' && <Icon name="edit" size={16} />}{label}
        </button>)}
      </div>
      {!isCustom && <label className="hw-picker">
        <Icon name="grid" size={17} /><span>選題</span> {index + 1} / {list.length} <Icon name="down" size={16} />
        <select aria-label="選題" value={index} onChange={event => select(category, Number(event.target.value))}>
          {list.map(({ w, m }, i) => <option key={w} value={i}>{w}{category === 'words' ? ' · ' + m : ''}</option>)}
        </select>
      </label>}
      {isCustom && <form className="hw-form" onSubmit={applyText}>
        <input ref={input} aria-label="自訂英文" aria-invalid={error} autoComplete="off" autoCapitalize="off" spellCheck="false"
          placeholder={`輸入英文，最多 ${maxLength} 字元`} value={draft}
          onChange={event => { setError(false); setDraft(event.target.value); }} />
        <button type="submit">開始寫</button>
        {error && <small role="alert">請輸入 1 至 {maxLength} 個字元，包含英文字母，可加空格或 . , ! ? ' -</small>}
      </form>}
    </div>

    <PracticePad key={exercise + attempt} text={text} joined={joined} pen={pen} setPen={setPen}
      guided={guided} setGuided={setGuided} penOnly={penOnly} setPenOnly={setPenOnly} fullscreen={fullscreen}
      speed={speed} setSpeed={setSpeed} onComplete={complete} navigation={navigation}
      title={<WordTitle item={item} speak={speak} parts={parts} section={section}
        toggleSplit={() => { setSplit(!split); setSection(0); }} />} />
  </div>;
}
