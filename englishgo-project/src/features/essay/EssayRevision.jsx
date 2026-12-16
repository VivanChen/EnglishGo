import { useState } from 'react';
import { LearningIcon } from '../../components/LearningExperience.jsx';
import { VERSION_LIMIT, revisionPlan } from './revisions.js';
import { writingStats } from './essay.js';

const stamp = new Intl.DateTimeFormat('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function Versions({ draft, title, course, onSave, onRestore, onDownload, busy }) {
  const { versions, text } = draft;
  const current = item => item.text === text && item.title === title;
  const exists = versions.some(current);
  return <section className="essay-versions" id="essay-versions" aria-label="版本紀錄">
    <div className="essay-row">
      <strong>版本紀錄</strong>
      <div className="essay-actions">
        <button type="button" onClick={onSave} disabled={busy || exists || !text.trim()}>
          {exists ? '這一稿已保留' : '保留這一稿'}
        </button>
        <button type="button" disabled={!text.trim()} onClick={onDownload}>下載文字檔</button>
      </div>
    </div>
    <p>收到回饋時會自動保留原稿。每題在這台裝置保留最近 {VERSION_LIMIT} 稿，還原前會先保存目前的內容。</p>
    {versions.map((item, index) => {
      const stats = writingStats(item.text, course);
      return <details key={item.at + ':' + index}>
        <summary><span>{item.at ? stamp.format(item.at) : '先前的原稿'} · {stats.words} 字</span>
          {current(item) ? ' · 目前這一稿' : item.review ? ' · 有回饋' : ''}
          <span className="essay-preview" lang="en">{item.title && item.title !== title ? item.title + ' — ' : ''}{item.text}</span>
        </summary>
        <div className="essay-version-text" lang="en">{item.text}</div>
        {!current(item) && <button type="button" disabled={busy} onClick={() => onRestore(item)}>還原這一稿</button>}
      </details>;
    })}
  </section>;
}

// Mark just the differing words. Keep shared context readable on both lines.
function Comparison({ before, after }) {
  const split = text => text.match(/[a-zA-Z0-9'’-]+|\s+|[^a-zA-Z0-9'’\s-]/gu);
  const left = split(before), right = split(after);
  let start = 0, tail = 0;
  const size = Math.min(left.length, right.length);
  while (start < size && left[start] === right[start]) start++;
  while (start + tail < size && left.at(-tail - 1) === right.at(-tail - 1)) tail++;
  function line(parts, Tag) {
    const end = parts.length - tail;
    return <span lang="en">{parts.slice(0, start).join('')}<Tag>{parts.slice(start, end).join('')}</Tag>{parts.slice(end).join('')}</span>;
  }
  return <div className="essay-comparison">
    <div><b>原句</b>{line(left, 'del')}</div>
    <div><b>建議</b>{line(right, 'ins')}</div>
  </div>;
}

function EditCard({ row, onLocate, onChange, busy }) {
  const [counter, setCounter] = useState(0);
  const hits = row.locations.length;
  const cursor = hits ? counter % hits : 0;
  const label = row.active ? '查看改句' : hits > 1 ? '找原句 ' + (cursor + 1) + ' / ' + hits : '找原句';
  return <article className={'essay-edit' + (row.active ? ' is-applied' : '')}>
    <Comparison before={row.before} after={row.after}/>
    <p>{row.why}</p>
    {row.hint && <small>{row.hint}</small>}
    <div className="essay-actions">
      {hits > 0 && <button type="button" onClick={() => {
        onLocate(row.locations[cursor], row.target.length);
        if (hits > 1) setCounter(cursor + 1);
      }}>{label}</button>}
      {row.revised !== undefined && <button type="button" disabled={busy} className="essay-adopt"
        onClick={() => onChange(row)}>{row.active ? '復原這項修改' : '採用建議'}</button>}
      {row.active && <strong role="status">✓ 已採用</strong>}
    </div>
  </article>;
}

export function RevisionReview({ draft, title, feedback, onLocate, onChange, busy }) {
  const { review, text } = draft;
  const rows = revisionPlan(review, text, title);
  const changed = review.source !== text || review.title !== title;
  return <section className="essay-review" ref={feedback} tabIndex={-1} aria-label="作文回饋">
    <div className="essay-row"><h3><LearningIcon name="star"/>寫作回饋</h3>
      <small>{review.provider === 'openai' ? 'OpenAI' : 'Google Gemini'} · 僅供參考</small></div>
    {changed && <p className="essay-tips">文章已修改，以下是上一稿的建議。</p>}
    <p>{review.praise}</p>
    {(review.organization || review.detail) && <div className="essay-review-guidance">
      {review.organization && <p><strong>文章結構</strong>{review.organization}</p>}
      {review.detail && <p><strong>敘述建議</strong>{review.detail}</p>}
    </div>}
    {rows.length > 0 && <h4>試著改一改</h4>}
    {rows.map(row => <EditCard key={row.index + ':' + row.before} row={row} busy={busy} onChange={onChange} onLocate={onLocate}/>)}
    <p><strong>再想一步　</strong>{review.next}</p>
    {changed && <details><summary>對照送出時的原稿</summary>
      <strong>{review.title}</strong><p lang="en">{review.source}</p>
    </details>}
    <button type="button" onClick={() => onLocate(text.length, 0)}>回到草稿修改</button>
  </section>;
}
