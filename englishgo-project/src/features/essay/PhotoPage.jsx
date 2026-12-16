import { useEffect, useRef, useState } from 'react';
import { Icon } from '../handwriting/Icons.jsx';
import { preparePhoto } from './pageImage.js';

const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

function PhotoCrop({ crop, setCrop }) {
  const frame = useRef(null);
  const drag = useRef(null);
  const { left, right, top, bottom } = crop;
  function adjust(corner, x, y) {
    const patch = {};
    if (corner.includes('l')) patch.left = clamp(x, 0, right - 0.12);
    else patch.right = clamp(x, left + 0.12, 1);
    if (corner.includes('t')) patch.top = clamp(y, 0, bottom - 0.12);
    else patch.bottom = clamp(y, top + 0.12, 1);
    setCrop({ ...crop, ...patch });
  }
  function move(event) {
    if (event.pointerId !== drag.current?.id) return;
    const rect = frame.current.getBoundingClientRect();
    adjust(drag.current.corner, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  }
  const x1 = left * 100 + '%', x2 = right * 100 + '%', y1 = top * 100 + '%', y2 = bottom * 100 + '%';
  const mask = `polygon(evenodd, 0 0,100% 0,100% 100%,0 100%,0 0,${x1} ${y1},${x2} ${y1},${x2} ${y2},${x1} ${y2},${x1} ${y1})`;
  return <div ref={frame} className="manuscript-crop" style={{ '--mask': mask }} onPointerMove={move}
    onLostPointerCapture={() => { drag.current = null; }}>
    <div className="manuscript-crop-box" style={{
      left: left * 100 + '%', top: top * 100 + '%', width: (right - left) * 100 + '%', height: (bottom - top) * 100 + '%',
    }}/>
    {Object.entries({ tl: '左上', tr: '右上', bl: '左下', br: '右下' }).map(([corner, label]) => {
      const x = corner.includes('l') ? left : right, y = corner.includes('t') ? top : bottom;
      return <button key={corner} type="button" aria-label={'裁切' + label + '角'} title="拖曳或用方向鍵調整範圍"
        style={{ left: x * 100 + '%', top: y * 100 + '%' }}
        onPointerDown={event => {
          if (drag.current || event.button !== 0) return;
          drag.current = { id: event.pointerId, corner };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onKeyDown={event => {
          const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
          if (step) { event.preventDefault(); adjust(corner, x + step[0] * 0.02, y + step[1] * 0.02); }
        }}/>;
    })}
  </div>;
}

export function usePhotoUrl(photo) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!photo) { setUrl(''); return; }
    const source = URL.createObjectURL(photo);
    setUrl(source);
    return () => URL.revokeObjectURL(source);
  }, [photo]);
  return url;
}

export default function PhotoPage({ page, change, locked, crop, setCrop, onPreparing }) {
  const [failure, setFailure] = useState('');
  const camera = useRef(null), files = useRef(null);
  const running = useRef(null);
  const photo = page?.photo;
  const url = usePhotoUrl(photo);
  useEffect(() => () => { running.current = null; }, []);

  async function process(file, options) {
    if (!file || running.current || locked) return;
    const task = {};
    running.current = task;
    setFailure('');
    onPreparing(true);
    try {
      const prepared = await preparePhoto(file, options);
      if (running.current !== task) return;
      setCrop(null);
      change({ ...page, photo: prepared, stale: Boolean(page?.result), keep: Boolean(page?.keep) });
    } catch (error) {
      if (running.current === task) setFailure(error.message);
    } finally {
      if (running.current === task) { running.current = null; onPreparing(false); }
    }
  }
  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    process(file);
  }
  return <>
    {!photo ? <div className="manuscript-upload">
      <svg width="84" height="74" viewBox="0 0 84 74" aria-hidden="true" fill="none" stroke="#22675e" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <rect x="17" y="6" width="44" height="56" rx="5" fill="#fff" transform="rotate(-9 39 34)"/>
        <path d="m24 19 22-4m-20 13 24-4"/>
        <path d="M32 32h7l4-6h17l5 6h8q5 0 5 5v24q0 5-5 5H32q-5 0-5-5V37q0-5 5-5Z" fill="#a4e4cd"/>
        <circle cx="52" cy="49" r="11" fill="white"/><path d="M47 48q0-4 5-4m14-5h5"/>
      </svg>
      <h3>拍下你的英文作文</h3>
      <p>把紙張平放在明亮的地方，從正上方拍攝。請避開人臉、姓名、學校和聯絡資料。</p>
      <div className="manuscript-group">
        <button className="essay-ask" disabled={locked} onClick={() => camera.current.click()}>開啟相機</button>
        <button disabled={locked} onClick={() => files.current.click()}>選擇照片</button>
      </div>
      <input type="file" hidden aria-label="拍攝作文" capture="environment" accept="image/*" ref={camera} onChange={choose}/>
      <input type="file" hidden aria-label="選取作文照片" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" ref={files} onChange={choose}/>
      <small>每次一張，最多 20 MB。電腦可使用檔案選擇器。</small>
    </div> : <>
      <div className="manuscript-tools">
        {crop ? <>
          <span>拖曳四角或用方向鍵調整範圍。</span>
          <div className="manuscript-group">
            <button disabled={locked} onClick={() => setCrop(null)}>取消裁切</button>
            <button className="essay-ask" disabled={locked} onClick={() => process(photo, { crop })}>套用裁切</button>
          </div>
        </> : <>
          <div className="manuscript-group">
            <button disabled={locked} onClick={() => process(photo, { rotate: true })}><Icon name="replay"/>旋轉 90°</button>
            <button disabled={locked} onClick={() => setCrop({ left: .05, right: .95, top: .06, bottom: .94 })}>裁切</button>
          </div>
          <label className="manuscript-keep"><input type="checkbox" disabled={locked} checked={!!page.keep}
            onChange={e => change({ ...page, keep: e.target.checked }, true)}/>在此裝置保留這張照片和辨識結果</label>
        </>}
      </div>
      <div className="manuscript-preview">
        {url && <div className="manuscript-photo">
          <img alt="作文照片預覽" src={url} draggable={false}/>
          {crop && <PhotoCrop crop={crop} setCrop={setCrop}/>}
        </div>}
      </div>
      <p className="manuscript-helper">{crop ? '套用後只會保留框內的部分，裝置相簿的原檔不會變動。' :
        page.keep ? '這張照片會存到這個瀏覽器。使用共用裝置時，請於離開前移除。' :
          '照片暫留在這一題。換題或重新整理後會移除，已加入草稿的文字會保留。'}</p>
    </>}
    {failure && <p role="alert">{failure}</p>}
  </>;
}
