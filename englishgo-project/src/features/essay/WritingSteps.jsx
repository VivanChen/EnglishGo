import { useRef } from 'react';
import { LearningIcon } from '../../components/LearningExperience.jsx';
import './writingSteps.css';

export function WritingSteps({ steps, active, onSelect, ideas, onInsert, panelRef }) {
  const step = steps[active];
  return <div className="essay-steps" ref={panelRef}>
    <div className="essay-steps-bar" role="group" aria-label="逐步寫作提示">
      {steps.map(({ name }, index) => <button type="button" key={name}
        aria-label={'看提示 ' + (index + 1) + ' ' + name} aria-expanded={index === active}
        aria-controls="essay-step-hint" onClick={() => onSelect(active === index ? null : index)}>
        <span>{index + 1}</span>{name}
      </button>)}
    </div>
    <div id="essay-step-hint" hidden={!step} className="essay-step-hint">
      {step && <>
        <p><strong>{step.position}</strong>{step.question}</p>
        {ideas[active]?.trim() && <p className="essay-step-idea"><LearningIcon name="pencil" size={16}/>
          <span>我的想法　{ideas[active]}</span></p>}
        <div className="essay-step-stem">
          {onInsert ? <button type="button" aria-label={'插入開頭 ' + step.starter}
            onClick={() => onInsert(step.starter, { starter: true })}><span lang="en">{step.starter} …</span> ＋</button>
            : <strong lang="en">{step.starter} …</strong>}
          <small>{onInsert ? '點英文加到游標處' : '參考詞語'}</small>
        </div>
        <div className={step.words.some(([en]) => en.length > 16) ? 'essay-word-pair long-phrases' : 'essay-word-pair'}>
          {step.words.map(([en, zh]) => {
            const word = <><b lang="en">{en}</b><small>{zh}</small></>;
            return onInsert ? <button key={en} type="button" aria-label={'加入詞語 ' + en + ' ' + zh}
              onClick={() => onInsert(en)}>{word}</button> : <div key={en}>{word}</div>;
          })}
        </div>
      </>}
    </div>
  </div>;
}

export function ContentCheck({ steps, checks, onChange, onRevisit, busy }) {
  const panel = useRef(null);
  const done = checks.length === steps.length;
  return <details className="essay-content-check" ref={panel}>
    <summary>寫完讀一遍<span>{done ? '✓ 已自評' : '內容自評'} {checks.length} / {steps.length}</span></summary>
    <p>讀過自己的文章，做到的就打勾。修改題目或內文後，可以重新自評。</p>
    {steps.map(({ name, check }, i) => <div className="essay-check-item" key={name}>
      <label><input type="checkbox" disabled={busy} checked={checks.includes(i)}
        onChange={e => onChange(e.target.checked ? [...checks, i] : checks.filter(value => value !== i))}/>
        <span>{check}</span>
      </label>
      <button type="button" aria-label={'回看提示 ' + name} onClick={() => {
        panel.current.open = false;
        onRevisit(i);
      }}>提示</button>
    </div>)}
    {done && <p role="status">三項都檢查過了。最後唸一次，聽聽哪裡讀起來不順。</p>}
  </details>;
}
