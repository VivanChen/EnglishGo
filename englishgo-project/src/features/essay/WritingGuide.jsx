import { useRef, useState } from 'react';
import { LearningIcon } from '../../components/LearningExperience.jsx';
import { IDEA_LIMIT } from './essay.js';

export default function WritingGuide({ topic, open, onToggle, onInsert, ideas, onIdeas, saved, busy, level }) {
  const count = ideas.filter(idea => idea.trim()).length;
  const [planning, setPlanning] = useState(() => count > 0);
  const { steps, genre, structure, example } = topic;
  const toggle = useRef(null);

  function resume() {
    onToggle();
    toggle.current.focus({ preventScroll: true });
    requestAnimationFrame(() => toggle.current?.scrollIntoView({ block: 'start' }));
  }
  function changeIdea(index, value) {
    onIdeas(steps.map((_, i) => i === index ? value : ideas[i] || ''));
  }
  return <aside className={'essay-plan' + (open ? ' is-open' : '')} aria-label="寫作指南">
    <button ref={toggle} type="button" className="essay-show-plan" aria-expanded={open}
      aria-label={open ? '收起寫作指南' : undefined} aria-controls="essay-prompts" onClick={onToggle}>
      <LearningIcon name="learn" size={20}/>
      <span><b>{open ? '文章結構' : '寫作指南'} · {genre}</b>
        {!open && <small>{count ? '已記下 ' + count + ' 個想法' : '看文章結構、句型和例句'}</small>}
      </span>
      <span aria-hidden="true">{open ? '−' : '＋'}</span>
    </button>
    <div id="essay-prompts" className="essay-prompts">
      <div className="essay-row essay-guide-heading">
        <h3><LearningIcon name="learn" size={21}/>文章結構</h3>
        <span className="essay-genre">{genre}</span>
      </div>
      <p>{structure}</p>
      <div className="essay-row essay-plan-options">
        <small>{onInsert ? '點句型加入草稿' : '試著用自己的話寫'}</small>
        <button type="button" aria-pressed={planning} onClick={() => setPlanning(!planning)}>
          <LearningIcon name="pencil" size={16}/>{planning ? '收起筆記' : count ? '我的筆記' : '記下想法'}
          {count > 0 && ' ' + count + '/' + steps.length}
        </button>
      </div>
      {planning && <p className="essay-idea-help">{saved ? '可以先寫中英文關鍵字。筆記只存在此裝置，不會送給 AI。' : '筆記尚未儲存，請先備份。'}</p>}
      <ol>
        {steps.map(({ position, name, question, starter }, index) => <li key={name}>
          <span className="essay-step-number" aria-hidden="true">{index + 1}</span>
          <div>
            <strong><span>{position}</span>{name}</strong>
            <p>{question}</p>
            {onInsert ? <button className="essay-starter" type="button" onClick={() => onInsert(starter, { starter: true, step: index })}
              aria-label={'加入句型 ' + starter}><span lang="en">{starter} …</span><span aria-hidden="true">＋</span></button> :
              <span className="essay-starter" lang="en">{starter} …</span>}
            {planning && <input aria-label={name + '的構思筆記'} type="text" autoComplete="off" disabled={busy}
              maxLength={IDEA_LIMIT} value={ideas[index] || ''} onChange={event => changeIdea(index, event.target.value)}
              placeholder={level === 'elementary' ? '寫下你想到的詞' : '先記下幾個關鍵字'}/>}
          </div>
        </li>)}
      </ol>
      <section className="essay-example">
        <h4>{level === 'elementary' ? '怎麼寫更生動？' : '敘述建議'}</h4>
        <p>{example.advice}</p>
        <details>
          <summary>比較兩種寫法</summary>
          <div><small>簡單說</small><p lang="en">{example.before}</p></div>
          <div><small>加上細節</small><p lang="en">{example.after}</p></div>
        </details>
      </section>
      <button className="essay-resume" type="button" onClick={resume}>收起指南，回到寫作區</button>
    </div>
  </aside>;
}
