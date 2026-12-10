import { useEffect, useMemo, useRef, useState } from 'react';
import { SPELL_POWER } from '../data/spells.js';
import { choiceQuestion, rememberWord, spellingQuestion } from '../engine/words.js';
import { play } from '../sound.js';

const HIGH_TIER = ['', '高階・壹', '高階・貳', '高階・參'];

// The Skybook asks for a word before a strategy goes off. A chosen meaning
// casts at full strength, a spelled word at ×1.4, a wrong answer at half.
// `tier` (SPELLS[id].tier) asks a harder word for a higher strategy.
export default function WordPrompt({ pool, holder, recent, title, hint, tier = 0, modes = ['choice', 'spell'], speak, autoVoice = true, okText, badText, actionLabel = '施放！', onDone, onCancel }) {
  const [mode, setMode] = useState(modes.length === 1 ? modes[0] : null);
  const [result, setResult] = useState(null);
  const question = useMemo(() => {
    if (!mode) return null;
    const make = mode === 'spell' ? spellingQuestion : choiceQuestion;
    return make(holder.current, pool, recent.current, tier);
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  // Remembered outside the memo: React may run a memo twice, and the second
  // run must not see the word the first one picked as already asked.
  useEffect(() => {
    if (question) recent.current = rememberWord(recent.current, question.w);
  }, [question]); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = ok => {
    play(ok ? 'right' : 'wrong');
    if (autoVoice) speak?.(question.w);
    const power = !ok ? SPELL_POWER.weak : mode === 'spell' ? SPELL_POWER.full : SPELL_POWER.normal;
    setResult({ ok, power });
  };

  const sent = useRef(false);
  const finish = () => {
    if (sent.current) return;
    sent.current = true;
    onDone({ power: result.power, word: { w: question.w, m: question.meaning || question.m, ok: result.ok, mode } });
  };

  useEffect(() => {
    if (!result) return undefined;
    const timer = setTimeout(finish, result.ok ? 1500 : 2600);
    return () => clearTimeout(timer);
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="sb-modal sb-word-modal" role="dialog" aria-label="天書詠唱">
    <div className="sb-word-card">
      <div className="sb-word-head"><small>無字天書{tier > 0 && <em className="sb-word-tier">{HIGH_TIER[tier]}</em>}</small><h3>{title}</h3>{hint && <p>{hint}</p>}
        {tier > 0 && !mode && <p className="sb-word-tier-note">高階策略：天書會挑出比較長、比較難的單字。</p>}</div>

      {!mode && <div className="sb-word-modes">
        <button type="button" className="sb-mode-btn" onClick={() => { play('page'); setMode('choice'); }}>
          <b>詠唱</b><span>選出正確的意思</span><em>威力 ×1.0</em>
        </button>
        <button type="button" className="sb-mode-btn is-full" onClick={() => { play('page'); setMode('spell'); }}>
          <b>全力詠唱</b><span>拼出整個英文單字</span><em>威力 ×1.4</em>
        </button>
        <p className="sb-word-note">答錯也會施放，只是威力減半。</p>
        {onCancel && <button type="button" className="sb-link" onClick={onCancel}>先不要</button>}
      </div>}

      {mode === 'choice' && question && <ChoiceStep question={question} result={result} onAnswer={answer}/>}
      {mode === 'spell' && question && <SpellStep question={question} result={result} speak={speak} onAnswer={answer}/>}

      {result && <div className={`sb-word-result ${result.ok ? 'is-ok' : 'is-bad'}`}>
        <b>{result.ok ? (okText || (mode === 'spell' ? '全力詠唱成功！' : '天書回應了！')) : (badText || '唸錯了……天書的光變弱了')}</b>
        <span><strong lang="en">{question.w}</strong>　{question.meaning || question.m}</span>
        <button type="button" className="sb-btn is-small" onClick={finish}>{result.ok ? actionLabel : '繼續'}</button>
      </div>}
    </div>
  </div>;
}

function ChoiceStep({ question, result, onAnswer }) {
  const [picked, setPicked] = useState(null);
  const pick = index => {
    if (result) return;
    setPicked(index);
    onAnswer(index === question.answer);
  };
  return <div className="sb-word-choice">
    <p className="sb-word-ask">{question.dir === 'en' ? '這個字是什麼意思？' : '哪一個英文單字是這個意思？'}</p>
    <div className={`sb-word-prompt ${question.dir === 'en' ? 'is-en' : ''}`} lang={question.dir === 'en' ? 'en' : 'zh-Hant'}>{question.prompt}</div>
    <div className="sb-word-options">{question.options.map((option, index) => {
      const state = result ? (index === question.answer ? 'is-right' : index === picked ? 'is-wrong' : 'is-dim') : '';
      return <button type="button" key={option.w} className={`sb-option ${state}`} lang={question.dir === 'zh' ? 'en' : 'zh-Hant'} onClick={() => pick(index)} disabled={Boolean(result)}>
        <i>{'甲乙丙丁'[index]}</i>{option.label}
      </button>;
    })}</div>
  </div>;
}

function SpellStep({ question, result, speak, onAnswer }) {
  const [typed, setTyped] = useState([]);
  const used = new Set(typed.map(tile => tile.id));
  const add = tile => {
    if (result || used.has(tile.id) || typed.length >= question.w.length) return;
    play('select');
    const next = [...typed, tile];
    setTyped(next);
    if (next.length === question.w.length) onAnswer(next.map(item => item.ch).join('') === question.w);
  };
  const back = () => { if (!result) setTyped(previous => previous.slice(0, -1)); };

  useEffect(() => {
    if (result) return undefined;
    const onKey = event => {
      if (event.key === 'Backspace') { event.preventDefault(); back(); return; }
      const letter = event.key.toLowerCase();
      if (!/^[a-z]$/.test(letter)) return;
      const tile = question.tiles.find(item => item.ch === letter && !used.has(item.id));
      if (tile) add(tile);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return <div className="sb-word-spell">
    <p className="sb-word-ask">拼出這個意思的英文單字</p>
    <div className="sb-word-prompt">{question.meaning || question.m}</div>
    <button type="button" className="sb-listen" onClick={() => speak?.(question.w)}>🔊 聽發音</button>
    <div className={`sb-slots ${result ? (result.ok ? 'is-ok' : 'is-bad') : ''}`} lang="en">
      {[...question.w].map((ch, i) => <span key={i} className={typed[i] ? 'is-filled' : ''}>{typed[i]?.ch || ''}</span>)}
    </div>
    <div className="sb-tiles" lang="en">{question.tiles.map(tile => <button type="button" key={tile.id} disabled={used.has(tile.id) || Boolean(result)} onClick={() => add(tile)}>{tile.ch}</button>)}</div>
    {!result && <div className="sb-spell-tools">
      <button type="button" className="sb-link" onClick={back} disabled={!typed.length}>⌫ 退一格</button>
      <button type="button" className="sb-link" onClick={() => setTyped([])} disabled={!typed.length}>清除</button>
    </div>}
  </div>;
}
