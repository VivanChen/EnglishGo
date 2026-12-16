import { composeText } from './letters.js';

const icons = {
  expand: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  shrink: 'M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5',
  steps: 'M3 18h5v-5h6V8h6M3 6l2 2 4-5',
  pen: 'm15 4 5 5M4 20l2-6L17 3q1-1 2 0l2 2q1 1 0 2L10 18ZM13 21h8',
  play: 'M6 4.5 Q6 3 7.5 4 L20 11.3 Q21 12 20 12.7 L7.5 20 Q6 21 6 19.5Z',
  pause: 'M6 4H9V20H6Z M15 4H18V20H15Z',
  replay: 'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
  sound: 'M11 4 5 9H2v6h3l6 5ZM15 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14',
  undo: 'M9 4 3 10 9 16M4 10h9q8 0 8 10',
  redo: 'm15 4 6 6-6 6m5-6h-9q-8 0-8 10',
  erase: 'm3 13 10-10q1-1 2 0l6 6q1 1 0 2L11 21H8l-5-5q-1.5-1.5 0-3ZM8 8l8 8m-6 5h11',
  left: 'm14.5 5-7 7 7 7',
  right: 'm9.5 5 7 7-7 7',
  down: 'm6 9 6 6 6-6',
  check: 'm4 13 5 5L20 6',
  edit: 'm4 15-1 6 6-1L21 8q1-1 0-2l-3-3q-1-1-2 0ZM13 6l5 5',
  eye: 'M2 12Q12-3 22 12Q12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden: 'm3 3 18 18M6 7q-2 1-4 5 5 8 13 7M10 5q7-1 12 7-1 2-3 4',
  zoom: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6M7 10h6M10 7v6',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
};

export function Icon({ name, size = 20 }) {
  return <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24"
    fill={['play','pause'].includes(name) ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>;
}

const examples = [composeText('Aa', false), composeText('Aa', true)];
export function ScriptExample({ joined }) {
  return <svg width="34" height="25" viewBox="-7 -8 178 120" fill="none" aria-hidden="true"
    stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
    {examples[Number(joined)].strokes.map((d,i) => <path key={i} d={d} />)}
  </svg>;
}

export function Pencil() {
  return <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="#e1f2e9"/>
    <path d="M13 51c18 6 20-9 38-4" stroke="#72a199" strokeWidth="2.4" strokeDasharray="3 4" strokeLinecap="round"/>
    <g transform="rotate(38 32 32)" stroke="#344d51" strokeWidth="2.1" strokeLinejoin="round">
      <path d="M24 14h16v30l-8 13-8-13Z" fill="#ffe3af"/>
      <path d="M24 13h16v31q-4-4-8 0-4-4-8 0Z" fill="#ffca5e"/>
      <path d="M32 19v22" stroke="#e09839"/>
      <path d="M24 15v-5q0-5 5-5h6q5 0 5 5v5Z" fill="#ff9585"/>
      <path d="M24 14h16v5H24Z" fill="#fff"/>
      <path d="m29 52 3 5 3-5Z" fill="#344d51"/>
    </g>
    <path d="M15 12v10m-5-5h10m30 14v8m-4-4h8" stroke="#399681" strokeWidth="3" strokeLinecap="round"/>
  </svg>;
}
