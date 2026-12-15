import { useEffect, useMemo, useRef, useState } from 'react';
import { choiceQuestion, rememberWord } from '../engine/words.js';
import { play } from '../sound.js';
import { IMG, Portrait, portraitOf, unitName } from './common.jsx';

const RULES = {
  easy: { lives: 4, time: 14000 },
  normal: { lives: 3, time: 10000 },
  hard: { lives: 3, time: 7000 },
};

// Single combat: each right answer is a blow landed, each miss (or a
// timeout) is a blow taken. Three blows decide it, unless the scenario's duel
// gives the foe more (`foeLives`: Lü Bu takes five). `party` stands beside
// the hero (Guan Yu and Zhang Fei with Liu Bei), and `title` names the fight.
export default function Duel({ hero, foe, party = [], title = null, foeLives = 3, profile, pool, holder, recent, difficulty = 'normal', speak, onDone }) {
  const rule = RULES[difficulty] || RULES.normal;
  const [lives, setLives] = useState({ hero: rule.lives, foe: foeLives });
  const [round, setRound] = useState(1);
  const [picked, setPicked] = useState(null);
  const [blow, setBlow] = useState(null);
  const [left, setLeft] = useState(rule.time);
  const words = useRef([]);
  const over = lives.hero <= 0 || lives.foe <= 0;
  const won = lives.foe <= 0;

  const question = useMemo(() => choiceQuestion(holder.current, pool, recent.current), [round]); // eslint-disable-line react-hooks/exhaustive-deps
  // Kept out of the memo, which React may run twice.
  useEffect(() => { recent.current = rememberWord(recent.current, question.w); }, [question]); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = index => {
    if (picked !== null || over) return;
    const ok = index === question.answer;
    setPicked(index);
    words.current.push({ w: question.w, m: question.meaning, ok });
    setBlow(ok ? 'hero' : 'foe');
    play(ok ? 'clash' : 'hit');
    if (ok) speak?.(question.w);
    setLives(previous => ok ? { ...previous, foe: previous.foe - 1 } : { ...previous, hero: previous.hero - 1 });
  };

  // The clock runs only while a question is open, and stops while the game is
  // out of sight (another app, a notification, a locked phone): time the
  // player cannot see is not counted against them.
  useEffect(() => {
    if (picked !== null || over) return undefined;
    let spent = 0, last = Date.now();
    setLeft(rule.time);
    const timer = setInterval(() => {
      const now = Date.now();
      if (!document.hidden) spent += now - last;
      last = now;
      const remaining = rule.time - spent;
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) { clearInterval(timer); answer(-1); }
    }, 100);
    return () => clearInterval(timer);
  }, [round, picked, over]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (picked === null || over) return undefined;
    const timer = setTimeout(() => { setPicked(null); setBlow(null); setRound(r => r + 1); }, 1300);
    return () => clearTimeout(timer);
  }, [picked, over]);

  useEffect(() => { if (over) play(won ? 'win' : 'lose'); }, [over, won]);

  const pips = (count, total) => Array.from({ length: total }, (_, i) => <i key={i} className={i < count ? 'is-on' : ''}/>);
  return <div className="sb-modal sb-duel" role="dialog" aria-label="單挑" style={{ '--duel-bg': `url(${IMG}/scenes/daxing.webp)` }}>
    <div className="sb-duel-stage">
      <div className={`sb-duel-title ${title ? 'is-named' : ''}`}><small>{title ? '合　戰' : '一騎討'}</small><h3>{title || '單　挑'}</h3><span>第 {Math.min(round, 9)} 合</span></div>
      <div className={`sb-duel-fighter is-hero ${blow === 'hero' ? 'is-striking' : ''} ${blow === 'foe' ? 'is-struck' : ''} ${over && !won ? 'is-down' : ''}`}>
        {party.length > 0 && <div className="sb-duel-party" aria-hidden="true">{party.map(unit => <Portrait key={unit.uid} id={portraitOf(unit, profile)}/>)}</div>}
        <Portrait id={portraitOf(hero, profile)}/>
        <div className="sb-duel-plate"><b>{[hero, ...party].map(unit => unitName(unit, profile)).join('・')}</b><span className="sb-pips">{pips(lives.hero, rule.lives)}</span></div>
      </div>
      <div className={`sb-duel-fighter is-foe ${blow === 'foe' ? 'is-striking' : ''} ${blow === 'hero' ? 'is-struck' : ''} ${over && won ? 'is-down' : ''}`}>
        <Portrait id={portraitOf(foe, profile)} mirrored/>
        <div className="sb-duel-plate"><b>{unitName(foe, profile)}</b><span className="sb-pips">{pips(lives.foe, foeLives)}</span></div>
      </div>
      {blow && !over && <div className={`sb-duel-flash is-${blow}`}>{blow === 'hero' ? '命中！' : picked === -1 ? '太慢了！' : '被擊中！'}</div>}

      {!over && <div className="sb-duel-quiz">
        <div className="sb-duel-timer"><i style={{ width: `${(left / rule.time) * 100}%` }}/></div>
        <p className="sb-word-ask">{question.dir === 'en' ? '答對就出招！這個字是什麼意思？' : '答對就出招！哪個英文單字是這個意思？'}</p>
        <div className={`sb-word-prompt ${question.dir === 'en' ? 'is-en' : ''}`} lang={question.dir === 'en' ? 'en' : 'zh-Hant'}>{question.prompt}</div>
        <div className="sb-word-options">{question.options.map((option, index) => {
          const state = picked === null ? '' : index === question.answer ? 'is-right' : index === picked ? 'is-wrong' : 'is-dim';
          return <button type="button" key={option.w} className={`sb-option ${state}`} disabled={picked !== null} onClick={() => answer(index)}><i>{'甲乙丙丁'[index]}</i>{option.label}</button>;
        })}</div>
      </div>}

      {over && <div className={`sb-duel-end ${won ? 'is-won' : 'is-lost'}`}>
        <h4>{won ? `${unitName(hero, profile)} 勝！` : `${unitName(hero, profile)} 敗下陣來……`}</h4>
        <p>{won ? '敵將被擊退，敵兵的士氣大減（攻擊 −10%）。' : '兵力減少 30%。下次再找機會吧！'}</p>
        <button type="button" className="sb-btn is-primary" onClick={() => onDone(won, words.current)}>繼續</button>
      </div>}
    </div>
  </div>;
}
