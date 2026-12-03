import { useState } from 'react';
import { FIGHTERS, fighterArt } from '../data/fighters.js';

export const ELEMENT_ZH = { fire: '火', ice: '冰', thunder: '雷', leaf: '森', wind: '風', shadow: '影' };

// A fighter picture; a coloured initial stands in if the image can't load.
export function FighterArt({ id, size = 96, className = '' }) {
  const [failed, setFailed] = useState(false);
  const def = FIGHTERS[id];
  if (failed || !def) return <span className={`wc-art is-fallback ${className}`} style={{ width: size, height: size, '--fc': def?.color }} aria-hidden="true">{def?.en?.[0] || '?'}</span>;
  return <img className={`wc-art ${className}`} src={fighterArt(id)} alt="" width={size} height={size} draggable="false" onError={() => setFailed(true)}/>;
}

export function Toggle({ label, hint, checked, onChange }) {
  return <label className="wc-toggle">
    <span><b>{label}</b><small>{hint}</small></span>
    <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)}/>
    <i aria-hidden="true"/>
  </label>;
}

export function Modal({ title, kicker, children, onClose }) {
  return <div className="wc-modal-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) onClose?.(); }}>
    <div className="wc-modal" role="dialog" aria-modal="true" aria-label={title}>
      {kicker && <span className="wc-kicker" lang="en">{kicker}</span>}
      <h2>{title}</h2>
      {children}
    </div>
  </div>;
}

// A row of radio-style buttons for a small setting.
export function Choice({ label, value, options, onChange }) {
  return <div className="wc-choice" role="radiogroup" aria-label={label}>
    <span>{label}</span>
    <div>{options.map(([id, text]) => <button type="button" role="radio" aria-checked={value === id} key={id} className={value === id ? 'is-picked' : ''} onClick={() => onChange(id)}>{text}</button>)}</div>
  </div>;
}

export function SpeakButton({ word, speak, label }) {
  return <button type="button" className="wc-speak" aria-label={label || `唸出 ${word}`} onClick={() => speak?.(word, 'en-US', 0.85)}>
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" fill="currentColor"/></svg>
  </button>;
}
