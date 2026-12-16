import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { composeText } from './letters.js';
import { measureGuide, traceProgress } from './guide.js';
import { assessStroke, writingReport } from './assessment.js';
import InkCanvas from './InkCanvas.jsx';
import { Icon } from './Icons.jsx';

const colors = [
  ['海洋藍', '#2563db'], ['莓果紅', '#dc3a58'], ['森林綠', '#068663'],
  ['葡萄紫', '#8844cf'], ['墨黑', '#263448'],
];
const widths = [['細', 3], ['中', 5.4], ['粗', 8.5]];

function usePaper(ref, wordWidth) {
  const [layout, setLayout] = useState({ width: 0, height: 0, scale: 1, left: 0, top: 0 });
  useLayoutEffect(() => {
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (!width || !height) return;
      const scale = Math.min((width - 32) / (wordWidth + 50), height / 198);
      setLayout({ width, height, scale, left: (width - wordWidth * scale) / 2, top: (height - 150 * scale) / 2 });
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, wordWidth]);
  return layout;
}

// Only the active path and the tip move. The ink canvas stays interactive
// while playing, and pausing/speed changes preserve the current position.
function Demo({ pathsData, guide, playing, speed, onFinish, radius }) {
  const paths = useRef(null);
  const tip = useRef(null);
  const elapsed = useRef(0);
  useEffect(() => {
    if (!playing || !guide.strokes.length) return;
    const nodes = paths.current.children;
    let frame, previous = performance.now();
    function animate(now) {
      elapsed.current += Math.min(60, now - previous) * speed;
      previous = now;
      if (elapsed.current > guide.duration + 550) {
        onFinish('ended');
        return;
      }
      let index = guide.strokes.findIndex(stroke => stroke.start + stroke.time >= elapsed.current);
      if (index === -1) index = guide.strokes.length;
      for (let i = 0; i < index; i++) {
        if (nodes[i].style.strokeDashoffset !== '0px') nodes[i].style.strokeDashoffset = '0px';
      }
      const current = guide.strokes[index];
      const visible = current && elapsed.current >= current.start;
      tip.current.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) {
        const distance = current.length * (elapsed.current - current.start) / current.time;
        nodes[index].style.strokeDashoffset = current.length - distance;
        const { x, y } = nodes[index].getPointAtLength(distance);
        tip.current.setAttribute('transform', `translate(${x} ${y})`);
      }
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [guide, playing, speed, onFinish]);
  return <>
    <g ref={paths} stroke="#119781" strokeWidth="5.5">
      {pathsData.map((d, i) => <path key={i} d={d} strokeDasharray={guide.strokes[i].length}
        strokeDashoffset={guide.strokes[i].length} />)}
    </g>
    <g ref={tip} visibility="hidden"><Marker radius={radius} /></g>
  </>;
}

function Marker({ x = 0, y = 0, radius, angle }) {
  return <g transform={`translate(${x} ${y})`}>
    <circle r={radius * 1.65} fill="#ffb32f" opacity=".24" />
    <circle r={radius} fill="#fc8626" stroke="#fff" strokeWidth={radius * 0.28} />
    {angle != null && <path d="M-1 -3 2 0-1 3" transform={`rotate(${angle}) scale(${radius / 6})`}
      stroke="#fff" strokeWidth="1.7" />}
  </g>;
}

function PenTools({ pen, setPen }) {
  return <div className="hw-pens">
    <div className="hw-swatches" role="group" aria-label="筆色">
      {colors.map(([label, color]) => <button type="button" key={color} title={label}
        aria-label={label} aria-pressed={pen.color === color} style={{ '--ink': color }}
        onClick={() => setPen({ ...pen, color })}>
        <span>{pen.color === color && <Icon name="check" size={17} />}</span>
      </button>)}
    </div>
    <div className="hw-width" role="group" aria-label="筆畫粗細">
      {widths.map(([label, weight]) => <button type="button" key={label} title={label + '筆'}
        aria-pressed={pen.weight === weight} aria-label={label + '筆'}
        onClick={() => setPen({ ...pen, weight })}>
        <svg width="24" height="20" viewBox="0 0 26 20" aria-hidden="true">
          <path d="M4 14Q13 8 22 6" fill="none" stroke="currentColor" strokeWidth={weight * 0.84} strokeLinecap="round"/>
        </svg>
      </button>)}
    </div>
  </div>;
}

function PracticeStatus({ result, playing, guided, shown, step, total, report, award, hasInk, correction, blocked }) {
  let message;
  if (blocked) message = '點「只用筆」就能改用手指寫。';
  else if (result.complete && shown) message = award ? '寫好了！獲得 10 XP' : '寫好了！可以再練一次。';
  else if (guided) message = correction || (playing ? '看橘點示範，再換你寫。' : '換你了！從橘點寫完這一筆。');
  else if (playing) message = '跟著橘點寫，也可以暫停慢慢練。';
  else if (!shown) message = '自己寫寫看，再打開字帖對照。';
  else if (!hasInk) message = '從橘點起筆，沿著虛線寫。';
  else if (result.outside) message = '試著沿虛線寫，可以復原剛才那一筆。';
  else message = report?.advice || '看看橘點，還有筆畫可以補上。';

  return <div className="hw-status" role="status">
    {guided && !result.complete ? <b className="hw-step">第 {step + 1} / {total} 筆</b> :
      shown && <div className="hw-meter" style={{ '--progress': result.percent + '%' }}
        aria-label={`描寫覆蓋率 ${result.percent}%`}>
        <b>{result.complete ? <Icon name="check" /> : result.percent + '%'}</b>
      </div>}
    <span className={correction ? 'hw-retry' : ''}>{message}</span>
  </div>;
}

function WritingSummary({ report }) {
  return <div className="hw-summary" aria-label="書寫回饋" role="group">
    <div className="hw-scores">
      <span>字形 <b>{report.shape}</b></span>
      <span>位置 <b>{report.position}</b></span>
      <span>符合筆順 <b>{report.matched} / {report.total}</b></span>
    </div>
    <span>{report.advice || '每一筆都跟上了！試試看自己寫。'}</span>
  </div>;
}

const emptyHistory = { ink: [], redo: [] };

export default function PracticePad({ text, joined, pen, setPen, speed, setSpeed, title, navigation, onComplete,
  guided, setGuided, penOnly, setPenOnly, fullscreen }) {
  const paper = useRef(null);
  const paths = useRef(null);
  const model = useMemo(() => composeText(text, joined), [text, joined]);
  const layout = usePaper(paper, model.width);
  const [guide, setGuide] = useState({ strokes: [], duration: 0 });
  const [free, setFree] = useState(emptyHistory);
  const [steps, setSteps] = useState(emptyHistory);
  const { ink, redo } = guided ? steps : free;
  const update = guided ? setSteps : setFree;
  const [visible, setVisible] = useState(true);
  const [demo, setDemo] = useState(guided ? 'playing' : 'idle');
  const [correction, setCorrection] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [award, setAward] = useState(false);
  const completed = useRef(false);
  const playing = demo === 'playing', watching = playing || demo === 'paused';
  const { left, top, scale } = layout;
  const radius = Math.max(6, 6 / scale);
  const shown = guided || visible;
  const total = guide.strokes.length, step = ink.length;
  const target = guide.strokes[step];

  useLayoutEffect(() => {
    if (paths.current.firstChild?.getTotalLength) setGuide(measureGuide([...paths.current.children]));
  }, [model]);

  const playback = useMemo(() => {
    if (!guided || !target) return guide;
    return { strokes: [{ ...target, start: 0 }], duration: target.time };
  }, [guided, target, guide]);
  const result = useMemo(() => {
    if (!guided) return traceProgress(guide.strokes, ink);
    return {
      complete: total > 0 && step === total,
      percent: total ? Math.floor(100 * step / total) : 0,
      hint: target && traceProgress([target], []).hint,
    };
  }, [guide, guided, ink, total, target, step]);
  const report = useMemo(() => writingReport(guide.strokes, ink, joined), [guide, ink, joined]);
  useEffect(() => {
    if (result.complete && !completed.current) setAward(onComplete());
    if (!result.complete) setAward(false);
    completed.current = result.complete;
  }, [result.complete, onComplete]);

  function changeHistory(history) {
    update(history);
    setBlocked(false);
    setCorrection('');
    if (guided) setDemo(history.ink.length < total ? 'playing' : 'idle');
  }
  function commit(stroke) {
    setBlocked(false);
    if (guided) {
      if (!target) return false;
      const { tip } = assessStroke(target, stroke);
      if (tip || !traceProgress([target], [stroke]).complete) {
        setDemo('idle');
        setCorrection(tip || '還差一小段，沿著亮起的整筆再寫一次。');
        return false;
      }
    }
    changeHistory({ ink: [...ink, stroke], redo: [] });
    return true;
  }
  function toggleMode() {
    setBlocked(false);
    setCorrection('');
    setDemo(!guided && steps.ink.length < total ? 'playing' : 'idle');
    setGuided(!guided);
  }
  function play() {
    setBlocked(false);
    if (guided && result.complete) {
      changeHistory(emptyHistory);
      return;
    }
    setCorrection('');
    if (!guided) setVisible(true);
    setDemo(playing ? 'paused' : 'playing');
  }
  const demoLabel = playing ? '暫停' : demo === 'paused' ? '繼續' :
    guided ? result.complete ? '再練一次' : '重看這筆' : demo === 'ended' ? '再看一次' : '筆順示範';
  const expandLabel = fullscreen.expanded ? '退出全螢幕' : '全螢幕書寫';

  return <section className="hw-pad" aria-label="四線格手寫板">
    <div className="hw-top">
      {title}
      <div className="hw-playback">
        <button type="button" className="hw-follow" aria-pressed={guided} onClick={toggleMode}>
          <Icon name="steps" size={18} />逐筆跟寫
        </button>
        <button type="button" className="hw-play" onClick={play}>
          <Icon name={playing ? 'pause' : demo === 'ended' || (guided && !watching) ? 'replay' : 'play'} size={17} />{demoLabel}
        </button>
        <button type="button" className="hw-speed" aria-label={`示範速度 ${speed} 倍，點選切換`}
          title="切換示範速度" onClick={() => setSpeed(speed === 1 ? 0.5 : speed === 0.5 ? 1.5 : 1)}>{speed}×</button>
        <button type="button" className="hw-expand" onClick={fullscreen.toggle} aria-label={expandLabel} title={expandLabel}>
          <Icon name={fullscreen.expanded ? 'shrink' : 'expand'} size={22} />
        </button>
      </div>
    </div>
    <div className="hw-paper" ref={paper}>
      <svg width="100%" height="100%" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {[0, 50, 100, 150].map(y => <line key={y} x1="2%" x2="98%" y1={top + y * scale} y2={top + y * scale}
          stroke={y === 100 ? '#f18d83' : '#a4c8eb'} strokeWidth={y === 100 ? 2 : 1.5}
          strokeDasharray={y === 50 ? '9 8' : undefined} />)}
        <g transform={`translate(${left} ${top}) scale(${scale})`}>
          <g visibility={shown ? 'visible' : 'hidden'}>
            <g opacity={guided && target ? 0.55 : 1}>
              <g ref={paths} stroke="#dce7f1" strokeWidth={joined ? 8 : 10}>
                {model.strokes.map((d, i) => <path key={i} d={d} />)}
              </g>
              <g stroke="#829ab6" strokeWidth={joined ? 1.65 : 1.9} strokeDasharray="4 4">
                {model.strokes.map((d, i) => <path key={i} d={d} />)}
              </g>
            </g>
            {guided && target && <>
              <path d={model.strokes[step]} stroke="#b7ecdf" strokeWidth={joined ? 9 : 11} />
              <path d={model.strokes[step]} stroke="#137765" strokeWidth="2" strokeDasharray="4 4" />
            </>}
          </g>
        </g>
      </svg>
      <InkCanvas layout={layout} ink={ink} {...pen} penOnly={penOnly} locked={guided && result.complete}
        onBlocked={() => setBlocked(true)} onStroke={commit} label={`在四線格練習書寫 ${text}`} />
      <svg className="hw-cues" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g transform={`translate(${left} ${top}) scale(${scale})`}>
          {watching && playback.strokes.length > 0 &&
            <Demo key={guided ? step : 'word'} pathsData={guided ? [model.strokes[step]] : model.strokes}
              guide={playback} playing={playing} speed={speed} onFinish={setDemo} radius={radius} />}
          {shown && !watching && result.hint && <Marker {...result.hint} radius={radius} />}
        </g>
      </svg>
    </div>
    <div className="hw-tools">
      <PenTools pen={pen} setPen={setPen} />
      <div className="hw-edit">
        <button type="button" aria-pressed={penOnly} className="hw-pen-only" onClick={() => { setBlocked(false); setPenOnly(!penOnly); }}
          title="使用觸控筆時忽略手指和手掌">
          <Icon name="pen" size={18} />{penOnly ? '只用筆' : '防誤觸'}
        </button>
        {!guided && <button type="button" className="hw-visibility" aria-pressed={shown}
          onClick={() => { setDemo('idle'); setVisible(!visible); }}>
          <Icon name={shown ? 'eye' : 'hidden'} />{shown ? '隱藏字帖' : '顯示字帖'}
        </button>}
        <button type="button" title="復原" aria-label="復原" disabled={!ink.length}
          onClick={() => changeHistory({ redo: [...redo, ink.at(-1)], ink: ink.slice(0,-1) })}>
          <Icon name="undo" /><span>復原</span>
        </button>
        <button type="button" title="重做" aria-label="重做" disabled={!redo.length}
          onClick={() => changeHistory({ ink: [...ink, redo.at(-1)], redo: redo.slice(0,-1) })}>
          <Icon name="redo" /><span>重做</span>
        </button>
        <button type="button" disabled={!ink.length && !correction} onClick={() => changeHistory(emptyHistory)}>
          <Icon name="erase" />清除
        </button>
      </div>
    </div>
    {shown && result.complete && report && <WritingSummary report={report} />}
    <div className="hw-footer">
      <PracticeStatus {...{result, playing, guided, shown, step, total, report, award, correction, blocked}} hasInk={ink.length > 0} />
      {navigation}
    </div>
  </section>;
}
