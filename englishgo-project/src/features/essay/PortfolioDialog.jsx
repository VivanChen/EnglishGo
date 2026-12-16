import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { canSharePdf, downloadPdf, lineUrl, shareText } from './portfolioShare.js';
import './portfolio.css';

function PaperPreview({ documentData, work, failed, onRetry }) {
  const [page, setPage] = useState(0);
  const [reading, setReading] = useState(false);
  const canvas = useRef(null);
  useLayoutEffect(() => {
    const sheet = canvas.current;
    if (!documentData || !sheet) return;
    const draw = () => documentData.preview(sheet, page);
    if (typeof ResizeObserver === 'undefined') return draw();
    const observer = new ResizeObserver(draw);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [documentData, page, reading]);
  if (failed) return <div className="portfolio-wait" role="alert">
    PDF 暫時無法產生，仍可複製文章。
    <button type="button" onClick={onRetry}>重新製作 PDF</button>
  </div>;
  if (!documentData) return <p className="portfolio-wait" role="status">正在排版…</p>;
  return <>
    {reading ? <article className="portfolio-reading" tabIndex={0} lang="en">
      <h3>{work.title}</h3>
      <p>{work.text}</p>
    </article> : <canvas ref={canvas} role="img" aria-label={work.title + '，作品第 ' + (page + 1) + ' 頁'}/>}
    <div className="portfolio-controls">
      {!reading && documentData.count > 1 && <div className="portfolio-pages">
        <button type="button" onClick={() => setPage(page - 1)} disabled={!page}>上一頁</button>
        <span aria-live="polite">{page + 1} / {documentData.count}</span>
        <button type="button" onClick={() => setPage(page + 1)} disabled={page >= documentData.count - 1}>下一頁</button>
      </div>}
      <button type="button" onClick={() => setReading(!reading)}>{reading ? '回到排版預覽' : '大字閱讀'}</button>
    </div>
  </>;
}

export default function PortfolioDialog({ work, onClose }) {
  const dialog = useRef(null);
  const manual = useRef(null);
  const [style, setStyle] = useState('flight');
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const [showText, setShowText] = useState(false);
  const [sharing, setSharing] = useState(false);
  const direct = lineUrl(work);
  const pdf = result?.style === style ? result.data : null;
  const shareable = canSharePdf(pdf?.file);

  useEffect(() => {
    const node = dialog.current;
    if (node.showModal) node.showModal();
    else node.setAttribute('open', '');
    return () => node.close?.();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setFailed(false);
    setResult(null);
    import('./essayPdf.js').then(module => module.createPortfolio({ ...work, style }, signal))
      .then(data => { if (!signal.aborted) setResult({ style, data }); })
      .catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [work, style, attempt]);

  useEffect(() => {
    if (showText) { manual.current.focus(); manual.current.select(); }
  }, [showText]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareText(work));
      setShowText(false);
      setNotice('已複製題目和全文。請到 LINE 聊天室貼上，再確認送出。');
    } catch {
      setShowText(true);
      manual.current?.select();
      setNotice('請手動複製下方全文，再貼到 LINE。');
    }
  }
  async function shareFile() {
    setSharing(true);
    setNotice('');
    try {
      await navigator.share({ files: [pdf.file] });
    } catch (error) {
      setNotice(error.name === 'AbortError' ? '已取消分享。' : '這台裝置無法分享檔案，請先下載 PDF，再附加到 LINE。');
    } finally { setSharing(false); }
  }

  return <dialog className="portfolio-dialog" ref={dialog} aria-labelledby="portfolio-heading"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="portfolio-header">
      <h2 id="portfolio-heading">我的作文作品</h2>
      <button type="button" onClick={onClose}>回到草稿</button>
    </div>
    <div className="portfolio-content">
      <div className="portfolio-preview">
        <PaperPreview key={style} work={work} documentData={pdf} failed={failed} onRetry={() => setAttempt(n => n + 1)}/>
      </div>
      <div className="portfolio-actions">
        <h3>選擇版面</h3>
        <div className="portfolio-styles" role="group" aria-label="PDF 版面">
          {[['flight', '晴空紙飛機'], ['print', '簡約列印']].map(([id, name]) =>
            <button key={id} type="button" disabled={sharing} aria-pressed={style === id}
              onClick={() => { setNotice(''); setStyle(id); }}>{name}</button>)}
        </div>
        <p className="portfolio-info">A4　·　{work.words} 字{pdf ? '　·　' + pdf.count + ' 頁' : ''}</p>
        <button className="portfolio-download" disabled={!pdf || sharing} type="button" onClick={() => {
          try { downloadPdf(pdf.file); setNotice('若瀏覽器開啟預覽，請選擇儲存檔案。'); }
          catch { setNotice('無法下載 PDF，請允許這個網站下載檔案。'); }
        }}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>下載 PDF
        </button>
        <h3>分享給家人或老師</h3>
        <p>只分享題目和正文。PDF 另含日期與字數。請先移除姓名、校名和聯絡資料。</p>
        {shareable && <button type="button" className="portfolio-file" disabled={sharing} onClick={shareFile}>分享 PDF</button>}
        {direct && <button type="button" className="portfolio-line" onClick={() => {
          window.open(direct, '_blank', 'noopener,noreferrer');
          setNotice('請在 LINE 選擇收件人。若未開啟，請使用複製全文。');
        }}>用 LINE 分享文字</button>}
        <button type="button" className="portfolio-copy" onClick={copy}>{direct ? '複製全文' : '複製全文給 LINE'}</button>
        <p>{direct ? '點 LINE 會將題目與全文帶到 LINE，請自行確認收件人。' : '複製後，請在 LINE 聊天室貼上。'}
          {shareable ? '若系統分享選單有 LINE，也能直接傳 PDF。' : '也可以下載 PDF，再傳送檔案。'}</p>
        {notice && <p className="portfolio-notice" role="status">{notice}</p>}
        {showText && <textarea ref={manual} aria-label="手動複製作品" value={shareText(work)} readOnly/>}
        <small>PDF 在這台裝置製作，不含原始照片、手寫筆跡、構思筆記或 AI 回饋。</small>
      </div>
    </div>
  </dialog>;
}
