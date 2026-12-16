import { useEffect, useRef, useState } from 'react';
import { LearningIcon } from '../../components/LearningExperience.jsx';
import { aiReady } from '../../lib/aiClient.js';
import { serviceErrorMessage } from '../../lib/serviceErrors.js';
import { courses, topicsFor, writingStats, loadDraft, reviewEssay } from './essay.js';
import { cachedReview, keepVersion, downloadDraft, MAX_LENGTH } from './revisions.js';
import { RevisionReview, Versions } from './EssayRevision.jsx';
import useManuscripts from './useManuscripts.js';
import CaptureDesk from './CaptureDesk.jsx';
import WritingGuide from './WritingGuide.jsx';
import { ContentCheck, WritingSteps } from './WritingSteps.jsx';
import EssayListening from './EssayListening.jsx';
import PortfolioDialog from './PortfolioDialog.jsx';
import { makeWork } from './portfolioShare.js';
import './essay.css';

// Native textarea selection does not always reveal offscreen text after the
// feedback column changes the wrap width. Measure only on an explicit jump.
function revealQuote(field, at, length) {
  field.focus({ preventScroll: true });
  field.setSelectionRange(at, at + length);
  if (field.scrollHeight > field.clientHeight) {
    const style = getComputedStyle(field);
    const lines = document.createElement('div');
    lines.setAttribute('aria-hidden', 'true');
    Object.assign(lines.style, {
      position: 'fixed', left: '0', top: '0', visibility: 'hidden',
      boxSizing: 'border-box', width: field.clientWidth + 'px', padding: style.padding,
      font: style.font, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing,
      whiteSpace: 'pre-wrap', overflowWrap: 'break-word', tabSize: style.tabSize,
    });
    const marker = document.createElement('span');
    marker.textContent = field.value.slice(at) || '\u200b';
    lines.append(field.value.slice(0, at), marker);
    document.body.appendChild(lines);
    field.scrollTop = marker.offsetTop - field.clientHeight / 3;
    lines.remove();
  }
  const bounds = field.getBoundingClientRect();
  if (bounds.top < 90 || bounds.bottom > (window.visualViewport?.height || window.innerHeight)) {
    field.scrollIntoView({ block: 'center' });
  }
}

function PaperPlane() {
  return <svg viewBox="0 0 214 114" className="essay-plane" aria-hidden="true">
    <path d="M1 85c37 26 69 11 64-6-5-18-28 9-9 19s47-1 64-31" fill="none" stroke="#429e87" strokeWidth="2.6" strokeDasharray="4 7" strokeLinecap="round"/>
    <path d="M54 49a12 12 0 0 1 12-12 16 16 0 0 1 31 6 10 10 0 0 1 1 20H56a7 7 0 1 1-2-14Z" fill="white" opacity=".75"/>
    <circle cx="159" cy="51" r="43" fill="#ffd980"/>
    <g stroke="#23585b" strokeWidth="2.6" strokeLinejoin="round">
      <path d="M93 45 203 13 148 86l-14-26Z" fill="#fffdf6"/>
      <path d="m134 60 69-47-54 56-3 24Z" fill="#80d9bf"/>
      <path d="m149 69 54-56-21 79Z" fill="white"/>
      <path d="m146 93 3-24 12 8Z" fill="#51ac98"/>
    </g>
  </svg>;
}

export default function EssayStudio({ lv, c, Hdr, onBack, ...ai }) {
  const course = courses[lv];
  const topics = topicsFor(lv);
  const prefix = 'eg_essay_' + lv;
  const [selected, setSelected] = useState(() => {
    try { return localStorage.getItem(prefix); } catch { return null; }
  });
  const topic = topics.find(item => item.id === selected) || topics[0];
  const [saved, setSaved] = useState(true);
  function changeTopic(id) {
    setSelected(id);
    try { localStorage.setItem(prefix, id); } catch { /* The current topic still works offline. */ }
  }
  return <div className="essay-studio">
    <Hdr t="英文作文練習" cl={c.cl} onBack={onBack}/>
    <section className="essay-brief">
      <div>
        <div className="essay-kicker">{course.grade} · {course.type}</div>
        <h2 lang="en">{topic.title}</h2>
        <p>{topic.subtitle}</p>
      </div>
      <PaperPlane/>
      <label className="essay-picker">練習題目
        <select aria-label="練習題目" disabled={!saved} value={topic.id} onChange={event => changeTopic(event.target.value)}>
          {topics.map(item => <option key={item.id} value={item.id}>{item.subtitle}</option>)}
        </select>
      </label>
    </section>
    <WritingDesk key={topic.id} storageKey={prefix + '_' + topic.id} topic={topic} course={course}
      level={lv} saved={saved} setSaved={setSaved} {...ai}/>
  </div>;
}

const MODES = [
  ['keyboard', '鍵盤輸入', 'M2 5h20v14H2zM5 9h.5m3.5 0h.5m3.5 0h.5m3.5 0h.5M5 12h.5m3.5 0h.5m3.5 0h.5m3.5 0h.5M8 15h8'],
  ['ink', '手寫辨識', 'M4 15l-1 6 6-1L21 8q1-1 0-2l-3-3q-1-1-2 0ZM13 6l5 5M14 21h7'],
  ['photo', '拍照辨識', 'M3 7h4l2-3h6l2 3h4q1 0 1 1v11q0 1-1 1H3q-1 0-1-1V8q0-1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
];

function WritingDesk({ topic, storageKey, course, level, provider, apiKey, onOpenSettings, saved, setSaved, readEssay }) {
  const [mode, setMode] = useState('keyboard');
  const [pageIndex, setPageIndex] = useState({});
  const pages = useManuscripts(storageKey);
  const [draft, setDraft] = useState(() => loadDraft(storageKey));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(null);
  const [wordTheme, setWordTheme] = useState('');
  const [insertion, setInsertion] = useState(null);
  const stepPanel = useRef(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [work, setWork] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState('');
  const editor = useRef(null);
  const pending = useRef(null);
  const feedback = useRef(null);
  const { text, review, versions, ideas } = draft;
  const hasIdeas = ideas.some(idea => idea.trim());
  const custom = topic.id === 'custom';
  const title = custom ? draft.title : topic.title;
  const stats = writingStats(text, course);
  const cached = cachedReview(draft, title, provider);
  const providerName = provider === 'openai' ? 'OpenAI' : 'Google Gemini';

  useEffect(() => {
    return () => { pending.current?.abort(); pending.current = null; };
  }, [provider, apiKey]);
  useEffect(() => { setBusy(false); setError(''); }, [provider, apiKey]);
  useEffect(() => {
    if (saved) return;
    function warn(event) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saved]);

  function commit(next) {
    // A student's self-check describes exactly one title and draft. Keep it
    // through note edits and feedback, never carry it across revisions.
    if (next.text !== text || next.title !== draft.title) {
      next = { ...next, checks: [] };
      setInsertion(null);
    }
    if (next.title !== draft.title) setWordTheme('');
    setDraft(next);
    setConfirm(false);
    setNote('');
    setError('');
    try {
      if (!next.text && !next.title && !next.review && !next.versions.length && !next.ideas.some(idea => idea.trim())) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, JSON.stringify(next));
      setSaved(true);
    } catch { setSaved(false); }
  }
  function stop() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
  }
  function update(changes) {
    stop();
    if (review && changes.text === review.source && review.applied?.length) {
      changes = { ...changes, review: { ...review, applied: [] } };
    }
    commit({ ...draft, ...changes });
  }
  function locate(at, length) {
    if (editor.current) revealQuote(editor.current, at, length);
  }
  function saveVersion() {
    commit({ ...draft, versions: keepVersion(versions, text, title, review) });
  }
  function restoreVersion(item) {
    const history = keepVersion(versions, text, title, review);
    commit({ text: item.text, title: custom ? item.title : '', review: item.review, versions: history, ideas });
    setVersionsOpen(false);
    requestAnimationFrame(() => locate(0, 0));
  }
  function download() {
    try { downloadDraft(title, text, 'EnglishGo-' + level + '-' + topic.id); }
    catch { setNote('裝置無法下載，請改用複製。'); }
  }
  function showReview(result) {
    commit({ ...draft, review: result, versions: keepVersion(versions, text, title, result) });
    setPlanOpen(false);
    setVersionsOpen(false);
    requestAnimationFrame(() => feedback.current?.focus());
  }
  function applyEdit(row) {
    commit({ ...draft, text: row.revised, review: { ...review, applied: row.applied } });
  }
  function changeMode(next) {
    if (mode === next) return;
    stop();
    setConfirm(false);
    setVersionsOpen(false);
    setPlanOpen(false);
    setMode(next);
  }
  function importTranscript(value) {
    if (!value.trim() || value.length > MAX_LENGTH) return;
    commit({ ...draft, text: value, versions: keepVersion(versions, text, title, review) });
    setNote('辨識文字已加入草稿。確認內容後，再請 AI 給建議。');
    changeMode('keyboard');
    requestAnimationFrame(() => locate(value.length, 0));
  }
  function insertText(value, { starter = false, step } = {}) {
    const input = editor.current;
    // Keep a selection intact. If the caret is inside a word, insert after
    // that word so tapping a suggestion never cuts existing text in half.
    let at = input.selectionEnd;
    if (/[a-z]/i.test(text.charAt(at - 1))) {
      at += text.slice(at).match(/^[a-z'’-]+/i)?.[0].length ?? 0;
    }
    const left = text.slice(0, at);
    const right = text.slice(at);
    const spaceBefore = left && !/[\s(“]$/.test(left);
    const spaceAfter = right ? !/^[\s.,!?:;”)]/.test(right) : starter;
    const addition = (spaceBefore ? ' ' : '') + value + (spaceAfter ? ' ' : '');
    if (text.length + addition.length > MAX_LENGTH) { setError('篇幅已達上限，請先精簡一點。'); return; }
    update({ text: left + addition + right });
    setInsertion({ text, at });
    if (step != null) setActiveStep(step);
    setPlanOpen(false);
    input.focus();
    requestAnimationFrame(() => locate(at + addition.length, 0));
  }
  function undoInsert() {
    update({ text: insertion.text });
    requestAnimationFrame(() => locate(insertion.at, 0));
  }
  function revisit(index) {
    setPlanOpen(false);
    setActiveStep(index);
    requestAnimationFrame(() => {
      const panel = stepPanel.current;
      panel?.querySelector('button[aria-expanded="true"]')?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: 'start' });
    });
  }
  async function copy() {
    try { await navigator.clipboard.writeText(text); setNote('已複製文章'); }
    catch { editor.current.focus(); editor.current.select(); setNote('已選取全文，請使用裝置的複製功能。'); }
  }
  async function ask() {
    if (pending.current) return;
    if (cached) {
      if (cached !== review) showReview(cached);
      else feedback.current?.focus();
      return;
    }
    if (!aiReady(provider, apiKey)) { onOpenSettings(); return; }
    if (!stats.words) { setError('先試著寫一句英文，再請 AI 給你建議。'); editor.current.focus(); return; }
    if (custom && !title.trim()) { setError('先寫下你的作文題目。'); return; }
    if (/[\w.+-]+@[\w.-]+\.[a-z]+|(?:\d[ -]?){8,}|\bsk-[a-z0-9_-]{12,}|AIza[\w-]{20,}/i.test(title + '\n' + text)) {
      setError('題目或文章可能含有聯絡資料或金鑰，請移除後再送出。'); return;
    }
    setError('');
    setNote('');
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const result = await reviewEssay({ provider, apiKey, level, topicId: topic.id, text, title, signal: controller.signal });
      if (pending.current !== controller) return;
      showReview(result);
    } catch (reason) {
      if (pending.current === controller) setError(serviceErrorMessage(reason, '這次沒有收到完整建議，原稿仍在，請再試一次。'));
    } finally {
      if (pending.current === controller) { pending.current = null; setBusy(false); }
    }
  }

  const insert = mode === 'keyboard' ? insertText : null;
  const steps = <>
    <EssayListening topic={topic} level={level} title={title} text={text} onInsert={insert} readEssay={readEssay}
      selected={wordTheme} onSelect={setWordTheme}/>
    <WritingSteps steps={topic.steps} active={activeStep} onSelect={setActiveStep} panelRef={stepPanel}
      ideas={ideas} onInsert={insert}/>
  </>;
  return <>
    <div className="manuscript-modes" role="group" aria-label="作文輸入方式">
      {MODES.map(([id, label, path]) => <button key={id} type="button" aria-pressed={mode === id}
        onClick={() => changeMode(id)}>
        <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
        {label}
        {pages.book[id]?.length > 0 && <span aria-hidden="true">{pages.book[id].length}</span>}
      </button>)}
    </div>
    <div className={'essay-layout' + (mode !== 'keyboard' ? ' with-manuscript' : review ? ' has-review' : ' with-outline')}>
    <WritingGuide topic={topic} level={level} open={planOpen} onToggle={() => setPlanOpen(open => !open)}
      onInsert={mode === 'keyboard' ? insertText : null} busy={busy} saved={saved}
      ideas={ideas} onIdeas={ideas => commit({ ...draft, ideas })}/>
    {mode !== 'keyboard' ? pages.status === 'loading' ? <p role="status">載入這一題的原稿…</p> :
      <CaptureDesk key={mode} mode={mode} level={level} pages={pages.book[mode]} status={pages.status} writingSteps={steps} readEssay={readEssay}
        index={pageIndex[mode] ?? Math.max(0, pages.book[mode].length - 1)}
        setIndex={index => setPageIndex(prev => ({ ...prev, [mode]: index }))}
        savePages={(next, immediate) => pages.write({ ...pages.book, [mode]: next }, immediate)}
        draft={text} onImport={importTranscript} provider={provider} apiKey={apiKey} onOpenSettings={onOpenSettings}/> :
    <>
    <div className="essay-main">
      <section className="essay-pad">
        <div className="essay-row">
          <h3><LearningIcon name="pencil"/>我的草稿</h3>
          <span className="essay-save">{!saved ? '尚未儲存' : (text || (title && custom)) ? '✓ 已存到此裝置' : '自動存到此裝置'}</span>
        </div>
        {!saved && <p role="alert">裝置無法儲存。離開前請先複製文章。<button onClick={() => commit(draft)}>重新儲存</button></p>}
        {custom && <input className="essay-title" aria-label="自訂作文題目" placeholder="輸入作文題目" value={draft.title} maxLength={120} onChange={e => update({ title: e.target.value })}/>}
        {steps}
        <textarea ref={editor} aria-label="英文作文草稿" lang="en" value={text} maxLength={MAX_LENGTH} spellCheck
          onChange={e => update({ text: e.target.value })}
          placeholder={level === 'elementary' ? 'Try your first sentence here…' : 'Write your first draft here…'}/>
        {insertion && <button type="button" className="essay-undo-insert" onClick={undoInsert}>復原剛才的插入</button>}
        <div className="essay-meter"><div style={{ width: stats.progress + '%' }}/></div>
        <div className="essay-row essay-stats">
          <strong>{stats.words} 字 · {stats.sentences} 句</strong>
          <span>建議 {course.min}–{course.max} {course.unit}{stats.count >= course.min && stats.count <= course.max ? ' ✓' : ''}</span>
          <div className="essay-actions">
            <button type="button" aria-expanded={versionsOpen} aria-controls="essay-versions" onClick={() => setVersionsOpen(open => !open)}>
              版本{versions.length ? ' (' + versions.length + ')' : ''}
            </button>
            <button disabled={!text} onClick={copy}>複製</button>
            <button disabled={!text && !review && !draft.title && !versions.length && !pages.hasPages && !hasIdeas} onClick={() => setConfirm(true)}>清空</button>
          </div>
        </div>
        {text.length >= MAX_LENGTH - 100 && <small>已輸入 {text.length} / {MAX_LENGTH} 個字元</small>}
        {confirm && <div role="group" aria-label="清空確認" className="essay-row essay-confirm">
          清空這題的草稿、構思筆記、回饋、手寫原稿、照片和所有版本？清空後無法復原。
          <div className="essay-actions"><button onClick={() => setConfirm(false)}>取消</button>
            <button onClick={() => { stop(); pages.clear(); setPageIndex({}); setActiveStep(null); setWordTheme(''); setVersionsOpen(false); commit({ text: '', title: '', versions: [], ideas: [], checks: [] }); editor.current.focus(); }}>確認清空</button></div>
        </div>}
        {note && <p role="status">{note}</p>}
        {versionsOpen && <Versions draft={draft} title={title} course={course} onSave={saveVersion}
          onRestore={restoreVersion} onDownload={download} busy={busy}/>}
        {stats.tips.length > 0 && <div className="essay-tips essay-check">
          <strong>自己檢查</strong><small>點提示找位置</small>
          {stats.tips.map(tip => <button key={tip.message} type="button" onClick={() => locate(tip.at, tip.length)}>
            {tip.message}<LearningIcon name="arrow" size={16}/>
          </button>)}
        </div>}
        {stats.words > 0 && <ContentCheck steps={topic.steps} checks={draft.checks} busy={busy}
          onRevisit={revisit} onChange={checks => commit({ ...draft, checks })}/>}
        <div className="essay-row essay-submit">
          {busy ? <button onClick={stop}>停止回饋</button> :
            <button className="essay-ask" onClick={ask}><LearningIcon name="star" size={19}/>{cached ? '查看這一稿的回饋' : !aiReady(provider, apiKey) ? '設定 AI 服務' : review ? '再請 AI 看一次' : '請 AI 給建議'}</button>}
          <button type="button" className="portfolio-open" disabled={!text.trim() || busy}
            aria-haspopup="dialog" onClick={() => setWork(makeWork({ title, text, words: stats.words, level, topicId: topic.id }))}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M12 15V3m-5 5 5-5 5 5M7 11H4v10h16V11h-3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>PDF 下載與分享
          </button>
          <button className="essay-provider" onClick={onOpenSettings}>{providerName} · {provider === 'openai' ? '本站免費' : '自備 Key'} <LearningIcon name="tools" size={17}/></button>
        </div>
        <p className="essay-privacy">{cached ? '這一稿已有回饋，直接查看不扣額度。' : '請 AI 給建議時才會將題目和文章送至 ' + providerName + '。請用虛構人物與地點，勿填真名、校名或聯絡方式。'}</p>
        {busy && <p role="status">正在閱讀你的文章… 繼續編輯會停止這次回饋。</p>}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
    {review && <RevisionReview draft={draft} title={title} feedback={feedback} busy={busy}
      onLocate={locate} onChange={applyEdit}/>}
    </>}
    </div>
    {work && <PortfolioDialog work={work} onClose={() => setWork(null)}/>}
  </>;
}
