import { useLayoutEffect, useRef, useState } from 'react';
import InkCanvas from '../handwriting/InkCanvas.jsx';
import { Icon } from '../handwriting/Icons.jsx';
import { PAPER_HEIGHT } from './pageImage.js';

export function blankPage(level) {
  return {
    ink: [], paper: level === 'elementary' ? 'four' : 'ruled',
    width: window.innerWidth < 600 ? 520 : 960,
  };
}

function Guidelines({ paper, width }) {
  if (paper === 'plain') return null;
  return <svg className="essay-lines" viewBox={'0 0 ' + width + ' ' + PAPER_HEIGHT} aria-hidden="true">
    {Array.from({ length: 5 }, (_, i) => <g key={i} transform={'translate(0 ' + (24 + i * 108) + ')'}>
      {paper === 'four' && <>
        <path stroke="#b9d2e9" d={'M0 0H' + width + ' M0 84H' + width}/>
        <path stroke="#91bae3" strokeDasharray="8 7" d={'M0 30H' + width}/>
      </>}
      <path stroke={paper === 'four' ? '#e2968f' : '#adc5db'} strokeWidth="1.6" d={'M0 60H' + width}/>
    </g>)}
  </svg>;
}

export default function ManuscriptPad({ page, change, locked, index }) {
  const frame = useRef(null);
  const [layout, setLayout] = useState({});
  const [penOnly, setPenOnly] = useState(false);
  const [weight, setWeight] = useState(4);
  const [erase, setErase] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const { width, ink, redo = [] } = page;
  useLayoutEffect(() => { setBlocked(false); setErase(false); }, [index]);
  useLayoutEffect(() => {
    const measure = () => {
      const rect = frame.current.getBoundingClientRect();
      setLayout({ width: rect.width, height: rect.height, scale: rect.width / width, top: 0, left: 0 });
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(frame.current);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [width]);

  function draw(nextInk, nextRedo) {
    setBlocked(false);
    change({ ...page, ink: nextInk, redo: nextRedo, stale: Boolean(page.result) });
  }
  return <>
    <div className="manuscript-tools">
      <label>紙張
        <select aria-label="書寫紙張" value={page.paper} disabled={locked} onChange={e => change({ ...page, paper: e.target.value })}>
          <option value="four">四線格</option><option value="ruled">英文橫線</option><option value="plain">空白紙</option>
        </select>
      </label>
      <div className="manuscript-pens" role="group" aria-label="畫筆">
        <button type="button" aria-pressed={!erase} onClick={() => setErase(false)}><Icon name="pen"/>筆</button>
        <button type="button" aria-pressed={erase} onClick={() => setErase(true)}><Icon name="erase"/>橡皮擦</button>
        <select aria-label="筆畫粗細" value={weight} onChange={e => { setWeight(Number(e.target.value)); setErase(false); }}>
          <option value="2.6">細筆</option><option value="4">中筆</option><option value="6">粗筆</option>
        </select>
      </div>
      <div className="manuscript-history">
        <button type="button" aria-label="復原上一筆" title="復原上一筆" disabled={locked || !ink.length}
          onClick={() => draw(ink.slice(0, -1), [...redo, ink.at(-1)])}><Icon name="undo"/></button>
        <button type="button" aria-label="重做上一筆" title="重做上一筆" disabled={locked || !redo.length}
          onClick={() => draw([...ink, redo.at(-1)], redo.slice(0, -1))}><Icon name="redo"/></button>
        <button type="button" aria-pressed={penOnly} onClick={() => { setPenOnly(!penOnly); setBlocked(false); }}>只用觸控筆</button>
      </div>
    </div>
    <div className="manuscript-sheet" style={{ aspectRatio: width + ' / ' + PAPER_HEIGHT }} ref={frame}>
      <Guidelines paper={page.paper} width={width}/>
      <InkCanvas key={index} layout={layout} ink={ink} erase={erase} color="#153765" weight={erase ? 30 : weight}
        onStroke={stroke => draw([...ink, stroke], [])} label="英文作文手寫板" locked={locked}
        penOnly={penOnly} onBlocked={() => setBlocked(true)}/>
    </div>
    <p className="manuscript-helper" role={blocked ? 'status' : undefined}>
      {blocked ? '已開啟「只用觸控筆」，關閉後可以用手指書寫。' :
        '可以寫正楷或連筆草寫。寫滿後新增下一頁，每頁分開辨識。'}
    </p>
  </>;
}
