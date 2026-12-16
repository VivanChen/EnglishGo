import { useEffect, useRef, useState } from 'react';
import { aiReady } from '../../lib/aiClient.js';
import { serviceErrorMessage } from '../../lib/serviceErrors.js';
import { Icon } from '../handwriting/Icons.jsx';
import { redraw } from '../handwriting/InkCanvas.jsx';
import { MAX_LENGTH } from './revisions.js';
import ManuscriptPad, { blankPage } from './ManuscriptPad.jsx';
import PhotoPage, { usePhotoUrl } from './PhotoPage.jsx';
import { handwritingImage, PAPER_HEIGHT } from './pageImage.js';
import { transcribe } from './transcribe.js';
import { ReadAloud } from './EssayListening.jsx';
import './capture.css';

const MAX_PAGES = 10;

// Keep the writing surface separate from this read-only, scrollable copy.
// Checking a word with a finger must never add a mark to the original.
function ReferencePage({ page }) {
  const [zoom, setZoom] = useState(false);
  const canvas = useRef(null);
  const photo = usePhotoUrl(page.photo);
  useEffect(() => {
    if (!canvas.current) return;
    const ctx = canvas.current.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    redraw(ctx, page.ink);
  }, [page.ink]);
  return <div className="manuscript-reference">
    <div className="essay-row">
      <strong>原稿對照</strong>
      <button type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? '符合寬度' : '放大原稿'}</button>
    </div>
    <div className={'manuscript-viewer' + (zoom ? ' is-zoomed' : '')} tabIndex={0} role="region" aria-label="原稿對照">
      {page.ink ? <canvas ref={canvas} width={page.width * 2} height={PAPER_HEIGHT * 2} aria-label="手寫原稿"/>
        : photo && <img alt="照片原稿" src={photo}/>}
    </div>
  </div>;
}

function Transcript({ page, change, draft, onImport, locked, readEssay }) {
  const [replace, setReplace] = useState(false);
  const { text, original, tip, provider } = page.result;
  const cleaned = text.trim();
  const same = draft.trim() === cleaned;
  const alreadyAdded = cleaned && (same || (page.inserted === cleaned && draft.includes(cleaned)));
  const append = draft.trim() ? draft.trimEnd() + '\n\n' + cleaned : cleaned;
  const uncertain = text.split('[?]').length - 1;
  const canAdd = cleaned.length > 0 && !locked && !alreadyAdded;
  function correct(value) {
    setReplace(false);
    change({ ...page, result: { ...page.result, text: value } });
  }
  function finish(replaceAll) {
    change({ ...page, inserted: cleaned });
    onImport(replaceAll ? cleaned : append);
  }
  return <section className="manuscript-result" aria-label="核對辨識結果">
    <div className="essay-row"><h3>核對辨識文字</h3><small>{provider === 'openai' ? 'OpenAI' : 'Google Gemini'}</small></div>
    {page.stale && <p role="status">原稿已變動，以下是上一次的辨識結果。需要時可重新辨識。</p>}
    <p>請對照原稿，保留自己原本的拼字和文法。{uncertain > 0 && <strong>有 {uncertain} 處 [?] 需要確認。</strong>}</p>
    <div className={page.stale ? '' : 'manuscript-compare'}>
      {!page.stale && <ReferencePage page={page}/>}
      <div>
        <div className="essay-row">
          <small>{cleaned.length} 個字元</small>
          {text !== original && <button type="button" disabled={locked} onClick={() => correct(original)}>復原辨識文字</button>}
        </div>
        <textarea aria-label="辨識文字" lang="en" value={text} disabled={locked}
          onChange={e => correct(e.target.value)} spellCheck={false}/>
        <ReadAloud readEssay={readEssay} text={text} label="朗讀辨識文字"/>
      </div>
    </div>
    {tip && <p className="manuscript-tip"><strong>書寫小提醒　</strong>{tip}</p>}
    {alreadyAdded ? <p role="status">這段文字已加入草稿。可以切回鍵盤繼續寫，或新增下一頁。</p> :
      append.length > MAX_LENGTH && <p role="alert">加入後會超過 {MAX_LENGTH} 個字元，請縮短內容或另存原稿後再取代。</p>}
    {!replace ? <div className="manuscript-group">
      <button type="button" className="essay-ask" disabled={!canAdd || append.length > MAX_LENGTH}
        onClick={() => finish(false)}>{draft.trim() ? '附加到草稿末尾' : '確認加入草稿'}</button>
      {draft.trim() && !alreadyAdded && <button type="button" disabled={!canAdd || cleaned.length > MAX_LENGTH} onClick={() => setReplace(true)}>取代整篇</button>}
    </div> : <div className="essay-confirm">
      <p>確定要用這段文字取代整篇草稿嗎？目前的內容會先存到版本紀錄。</p>
      <div className="manuscript-group">
        <button type="button" onClick={() => setReplace(false)}>取消</button>
        <button type="button" disabled={!canAdd} onClick={() => finish(true)}>確認取代整篇</button>
      </div>
    </div>}
  </section>;
}

export default function CaptureDesk({ mode, level, pages, status, savePages, draft, onImport, provider, apiKey, onOpenSettings, index, setIndex, writingSteps, readEssay }) {
  const hand = mode === 'ink';
  const [blank, setBlank] = useState(() => blankPage(level));
  const [confirm, setConfirm] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [crop, setCrop] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef(null);
  const result = useRef(null);
  const page = pages[index] || (hand ? blank : null);
  const hasContent = hand ? page.ink.length > 0 : Boolean(page?.photo);
  const total = Math.max(index + 1, pages.length);
  const locked = busy || preparing;
  const name = provider === 'openai' ? 'OpenAI' : 'Google Gemini';

  useEffect(() => {
    setBusy(false);
    setError('');
    setConfirm('');
    return () => { request.current?.abort(); request.current = null; };
  }, [provider, apiKey]);

  function change(next, immediate = false) {
    setError('');
    setConfirm('');
    const updated = pages.slice();
    updated[index] = next;
    savePages(updated, immediate);
  }
  function go(to) {
    setIndex(to);
    setCrop(null);
    setConfirm('');
    setError('');
    const fresh = blankPage(level);
    setBlank(hand && to === pages.length ? { ...fresh, paper: page.paper } : fresh);
  }
  function remove() {
    const next = pages.filter((_, i) => i !== index);
    savePages(next, true);
    go(Math.max(0, Math.min(index, next.length - 1)));
  }
  function cancel() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
  }
  async function recognize(force = false) {
    if (locked || request.current || !hasContent || crop) return;
    if (cached && !force) { result.current?.focus(); return; }
    if (!aiReady(provider, apiKey)) { onOpenSettings(); return; }
    if (page.result && !force) {
      setConfirm('again');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    setConfirm('');
    try {
      const image = hand ? await handwritingImage(page, redraw) : page.photo;
      if (controller.signal.aborted) return;
      const read = await transcribe({ image, provider, apiKey, signal: controller.signal });
      if (request.current !== controller) return;
      if (!read) { setError('這頁沒有辨識到英文。請確認字跡清楚、方向正確，再試一次。'); return; }
      change({ ...page, stale: false, result: { ...read, provider } });
      requestAnimationFrame(() => result.current?.focus());
    } catch (reason) {
      if (request.current === controller) setError(serviceErrorMessage(reason,
        reason.message?.startsWith('這一頁') ? reason.message : '沒有收到完整的辨識結果，原稿還在。請確認字跡清楚後再試。'));
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  }

  const cached = page?.result && !page.stale && page.result.provider === provider;
  const deletable = hasContent || page?.result || pages.length > 1 || page?.redo?.length;
  return <section className="essay-layout manuscript-desk" aria-label={hand ? '手寫作文' : '照片作文'}>
    <div className="essay-pad manuscript-card">
      <div className="essay-row manuscript-heading">
        <h3>{hand ? '手寫原稿' : '作文照片'}</h3>
        <div className="manuscript-group">
          <button type="button" aria-label="上一頁原稿" disabled={locked || index === 0} onClick={() => go(index - 1)}><Icon name="left"/></button>
          <strong>第 {index + 1} / {total} 頁</strong>
          <button type="button" aria-label="下一頁原稿" disabled={locked || index >= pages.length - 1} onClick={() => go(index + 1)}><Icon name="right"/></button>
          <button type="button" disabled={locked || !hasContent || pages.length >= MAX_PAGES} onClick={() => go(pages.length)}>
            {hand ? '＋ 新一頁' : '＋ 新照片'}
          </button>
        </div>
      </div>
      {!crop && writingSteps}
      {hand ? <ManuscriptPad index={index} page={page} locked={locked} change={change}/> :
        <PhotoPage key={index} page={page} change={change} locked={locked} crop={crop} setCrop={setCrop} onPreparing={setPreparing}/>}
      <div className="essay-row manuscript-status">
        {preparing ? <span role="status">正在處理照片…</span> :
          status === 'unavailable' ? <span role="alert">瀏覽器無法儲存原稿或更新紀錄，請勿直接離開。</span> :
            !hand && !page?.keep ? <span>照片預設不永久儲存</span> :
              <span>{status === 'saving' ? '儲存中…' : hasContent ? '✓ 原稿已存到此裝置' : '原稿自動存到此裝置'}</span>}
        {deletable && <button type="button" disabled={locked} onClick={() => setConfirm('delete')}>{hand ? '刪除這頁' : '移除照片'}</button>}
      </div>
      {confirm === 'delete' && <div className="essay-confirm">
        <p>刪除本頁原稿和辨識結果？已加入草稿的文字會保留。</p>
        <div className="manuscript-group"><button onClick={() => setConfirm('')}>取消</button><button onClick={remove}>確認刪除</button></div>
      </div>}
      {!crop && (hand || hasContent) && <>
        <div className="essay-row essay-submit">
          {busy ? <button type="button" onClick={cancel}>停止辨識</button> :
            <button type="button" className="essay-ask" disabled={locked || !hasContent || confirm === 'delete'} onClick={() => recognize()}>
              <Icon name="eye"/>{cached ? '查看辨識結果' : !aiReady(provider, apiKey) ? '設定 AI 服務' : page?.result ? '重新辨識' : '辨識這一頁'}
            </button>}
          <button type="button" className="essay-provider" onClick={onOpenSettings}>{name} · {provider === 'openai' ? '本站免費' : '自備 Key'}</button>
        </div>
        {confirm === 'again' && <div className="essay-confirm">
          <p>重新辨識會取代這頁的辨識文字，包含已手動修正的內容。作文草稿會保留。</p>
          <div className="manuscript-group"><button onClick={() => setConfirm('')}>取消</button><button onClick={() => recognize(true)}>確認重新辨識</button></div>
        </div>}
        <p className="essay-privacy">{cached ? '查看已有的結果不會再次送出圖片。' :
          '按下辨識才會將這一頁的圖片送至 ' + name + '。請先移除姓名、校名、人臉和聯絡資料。'}作文批改需另行送出。</p>
        {busy && <p role="status">正在辨識英文和字跡…</p>}
        {error && <p role="alert">{error}</p>}
      </>}
      {page?.result && !crop && <div ref={result} tabIndex={-1} className="manuscript-result-anchor">
        <Transcript key={index} page={page} change={change} draft={draft} onImport={onImport} locked={locked} readEssay={readEssay}/>
      </div>}
    </div>
  </section>;
}
