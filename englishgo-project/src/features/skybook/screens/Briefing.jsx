import { useState } from 'react';
import { SCENARIOS } from '../data/scenarios.js';
import { UNITS } from '../data/units.js';
import { career } from '../data/progression.js';
import { drillGains } from '../engine/battle.js';
import { play } from '../sound.js';
import { IMG, fill } from './common.jsx';
import Armory from './Armory.jsx';
import Treasury from './Treasury.jsx';
import { ReadLine } from './GameAudio.jsx';

// Splits a sentence into words and the gaps between them, so glossary words
// can be tapped.
const tokens = text => text.split(/(\b[A-Za-z']+\b)/).filter(Boolean);

// Before the battle the Skybook shows a scout report in English. Reading it
// well pays off: each right answer marks something on the battle map.
export default function Briefing({ id, save, onEquip, onArm, onSmelt, speak, onStart, onSave }) {
  const scenario = SCENARIOS[id];
  const report = scenario.report;
  const [zh, setZh] = useState(false);
  const [word, setWord] = useState(null);
  const [answers, setAnswers] = useState({});
  const done = report.questions.every((_, i) => answers[i] != null);
  const drilled = drillGains(scenario, save?.roster);

  const answer = (qi, oi) => {
    if (answers[qi] != null) return;
    const ok = oi === report.questions[qi].answer;
    play(ok ? 'treasure' : 'wrong');
    setAnswers(previous => ({ ...previous, [qi]: oi }));
  };

  const start = () => {
    const marks = {};
    let undo = 0;
    report.questions.forEach((question, i) => {
      if (answers[i] !== question.answer) return;
      marks[question.reward] = true;
      if (question.reward === 'ambush') undo += 1;
    });
    play('phase');
    onStart({ marks, undo });
  };

  return <div className="sb-briefing" style={{ backgroundImage: `url(${IMG}/scenes/tent.webp)` }}>
    <div className="sb-title-shade"/>
    <div className="sb-sheet sb-brief-sheet">
      <header><small>{scenario.chapter}・出陣準備</small><h3>{scenario.title}</h3></header>
      <div className="sb-brief-goals">
        <p><b className="is-win">勝利</b>{scenario.objectives.win}</p>
        <p><b className="is-lose">敗北</b>{scenario.objectives.lose}</p>
        <p className="sb-muted">額外目標：{scenario.bonus.map(goal => goal.text).join('・')}</p>
        {drilled.length > 0 && <p className="sb-brief-drill"><b className="is-win">操練</b>數週苦練，全軍升級：{drilled.map(gain => {
          const name = gain.id === 'hero' ? save?.profile?.name || '軍師' : fill(UNITS[gain.id].name, save?.profile);
          const job = lv => career(UNITS[gain.id].cls, lv, 0, gain.id).name;
          const promoted = gain.id !== 'hero' && job(gain.to) !== job(gain.from) ? `（晉升${job(gain.to)}）` : '';
          return `${name} Lv ${gain.from}→${gain.to}${promoted}`;
        }).join('・')}</p>}
      </div>

      <section className="sb-report">
        <div className="sb-report-head"><small>無字天書浮現的軍情</small><b lang="en">{report.title}</b>
          <button type="button" className={`sb-chip ${zh ? 'is-on' : ''}`} onClick={() => setZh(value => !value)}>{zh ? '隱藏中文' : '看中文'}</button></div>
        <ol>{report.lines.map((line, i) => <li key={i}>
          <p lang="en">{tokens(line.en).map((token, k) => report.glossary[token.toLowerCase()]
            ? <button type="button" key={k} className={`sb-gloss ${word === token.toLowerCase() ? 'is-on' : ''}`} onClick={() => { setWord(token.toLowerCase()); speak?.(token); }}>{token}</button>
            : <span key={k}>{token}</span>)}
            <button type="button" className="sb-say" onClick={() => speak?.(line.en)} aria-label="朗讀這一句">🔊</button></p>
          {zh && <small>{line.zh} <ReadLine text={line.zh} automatic={false}/></small>}
        </li>)}</ol>
        <p className="sb-gloss-note">{word ? <><b lang="en">{word}</b>：{report.glossary[word]}</> : '點畫底線的單字可以看意思、聽發音。'}</p>
      </section>

      <section className="sb-brief-quiz">
        <h4>讀懂軍情，天書會幫你</h4>
        {report.questions.map((question, qi) => {
          const picked = answers[qi];
          return <div key={qi} className="sb-brief-q">
            <p>{question.q}</p>
            <div className="sb-word-options">{question.options.map((option, oi) => {
              const state = picked == null ? '' : oi === question.answer ? 'is-right' : oi === picked ? 'is-wrong' : 'is-dim';
              return <button type="button" key={oi} className={`sb-option ${state}`} disabled={picked != null} onClick={() => answer(qi, oi)}><i>{'甲乙丙丁'[oi]}</i>{option}</button>;
            })}</div>
            {picked != null && <p className={picked === question.answer ? 'sb-reward' : 'sb-warn'}>{picked === question.answer ? question.rewardText : '答錯了，天書沒有反應。再讀一次軍情，記住正確答案吧！'}</p>}
          </div>;
        })}
      </section>

      {onArm && <Armory save={save} onArm={onArm} onEquip={onEquip} onSmelt={onSmelt}/>}
      <Treasury save={save}/>
      <div className="sb-row is-end">
        {!done && <small className="sb-muted">也可以不回答，直接出陣。</small>}
        {onSave && <button type="button" className="sb-btn is-ghost" onClick={() => { play('pick'); onSave(); }}>存檔</button>}
        <button type="button" className="sb-btn is-primary" onClick={start}>出　陣</button>
      </div>
    </div>
  </div>;
}
