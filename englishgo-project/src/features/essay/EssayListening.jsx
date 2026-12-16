import { useEffect, useRef, useState } from 'react';
import { LearningIcon } from '../../components/LearningExperience.jsx';
import { readingParts } from './essay.js';
import { banks, recommendBank } from './topicVocabulary.js';
import './essayListening.css';

function usePlayer(readEssay, source) {
  const current = useRef(null);
  const [playing, setPlaying] = useState(null);
  const [failure, setFailure] = useState('');

  function cancel() {
    const prior = current.current;
    current.current = null;
    prior?.handle?.cancel();
  }

  useEffect(() => {
    setPlaying(null);
    setFailure('');
    return cancel;
  }, [source]);

  function stop() {
    cancel();
    setPlaying(null);
  }
  function play(lines, word = '') {
    if (!lines.length) return;
    stop();
    setFailure('');
    const session = {};
    current.current = session;
    function finish() {
      if (current.current !== session) return;
      current.current = null;
      setPlaying(null);
    }
    function fail() {
      if (current.current !== session) return;
      finish();
      setFailure('無法朗讀，請確認瀏覽器可使用英文語音後再試。');
    }
    try {
      session.handle = readEssay?.(lines, {
        onSentence(index, text) {
          if (current.current === session) setPlaying({ word, text, index, total: lines.length, paused: false });
        },
        onFinish: finish, oncancel: finish, onerror: fail,
      });
      if (!session.handle) fail();
    } catch { fail(); }
  }
  function pauseOrResume() {
    const handle = current.current?.handle;
    if (handle?.[playing.paused ? 'resume' : 'pause']()) {
      setPlaying(value => value && { ...value, paused: !value.paused });
    }
  }
  return { playing, play, stop, pauseOrResume, failure };
}

// On the transcription screen only the corrected text is read out. Playback
// never inserts the OCR result into the essay or sends it for feedback.
export function ReadAloud({ readEssay, text, label = '朗讀文章', children }) {
  const { playing, play, stop, pauseOrResume, failure } = usePlayer(readEssay, text);
  return <>
    <div className="essay-listening-bar">
      {!playing ? <button type="button" className="essay-read" onClick={() => play(readingParts(text))}
        disabled={!/[a-z]/i.test(text)} title="使用瀏覽器英文語音朗讀">
        <LearningIcon name="sound" size={19}/>{label}
      </button> : <>
        <button type="button" className="essay-read" onClick={pauseOrResume}>{playing.paused ? '繼續朗讀' : '暫停朗讀'}</button>
        <button type="button" onClick={stop}>停止朗讀</button>
      </>}
      {children}
    </div>
    {playing && <div className="essay-reading-line">
      <small>{playing.paused ? '已暫停' : '朗讀中'}　{playing.index + 1} / {playing.total}</small>
      <p lang="en">{playing.text}</p>
    </div>}
    {failure && <p role="alert">{failure}</p>}
  </>;
}

function WordList({ name, onSelect, readEssay, onInsert, custom }) {
  const bank = banks[name];
  const { playing, play, stop, failure } = usePlayer(readEssay, name);
  return <div className="essay-wordlist" id="essay-topic-vocab">
    <div className="essay-row">
      <label>主題
        <select aria-label="單字主題" value={name} onChange={event => onSelect(event.target.value)}>
          {Object.entries(banks).map(([id, bank]) => <option value={id} key={id}>{bank.name}</option>)}
        </select>
      </label>
      {custom && <small>依題目關鍵字推薦，可自行切換。</small>}
    </div>
    <p>共 {bank.words.length} 個單字。{onInsert ? '點單字加入草稿，點喇叭聽發音。' : '點喇叭聽發音，看看這個字怎麼用。'}</p>
    {failure && <p role="alert">{failure}</p>}
    <ul key={name} aria-label={bank.name + '單字'}>
      {bank.words.map(([en, zh, phrase]) => {
        const speaking = playing?.word === en;
        const entry = <><b lang="en">{en}</b><span>{zh}</span></>;
        return <li key={en}>
          <div>
            {onInsert ? <button className="essay-word" type="button" aria-label={'加入單字 ' + en + ' ' + zh}
              onClick={() => onInsert(en)}>{entry}</button> : <div className="essay-word">{entry}</div>}
            <button type="button" className="essay-pronounce" aria-label={(speaking ? '停止發音 ' : '聽發音 ') + en}
              onClick={speaking ? stop : () => play([en], en)}>
              {speaking ? <span aria-hidden="true">■</span> : <LearningIcon name="sound" size={18}/>}
            </button>
          </div>
          <span className="essay-phrase" lang="en">{phrase}</span>
        </li>;
      })}
    </ul>
  </div>;
}

export default function EssayListening({ topic, level, title, readEssay, text, onInsert, selected, onSelect }) {
  const [open, setOpen] = useState(false);
  const recommended = recommendBank(level, topic.id, title);
  const name = selected || recommended;
  const toggle = <button type="button" className="essay-word-toggle" aria-expanded={open}
    aria-controls="essay-topic-vocab" onClick={() => setOpen(show => !show)}>
    <LearningIcon name="learn" size={18}/>{open ? '收起單字' : '題目單字'}
    <span aria-hidden="true">{open ? '−' : '＋'}</span>
  </button>;
  return <div className="essay-listening">
    {onInsert ? <ReadAloud readEssay={readEssay} text={text}>{toggle}</ReadAloud> :
      <div className="essay-listening-bar">{toggle}</div>}
    {open && <WordList name={name} onSelect={onSelect} readEssay={readEssay} onInsert={onInsert} custom={topic.id === 'custom'}/>}
  </div>;
}
