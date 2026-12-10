import { useEffect } from 'react';
import { TACTICS, tacticFor, tacticTitle } from '../data/tactics.js';
import { Portrait, portraitOf, unitName } from './common.jsx';

// The officer's portrait band and the tactic's name, brushed across the
// battlefield before it takes effect. Tap or Esc to skip.
export default function TacticCutin({ unit, tactic: id, duration, onDone, profile }) {
  const tactic = tacticFor(unit)?.id === id ? tacticFor(unit) : { ...TACTICS[id], grade: 0 };
  useEffect(() => {
    const end = setTimeout(onDone, duration);
    const skip = event => { if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') onDone(); };
    window.addEventListener('keydown', skip);
    return () => { clearTimeout(end); window.removeEventListener('keydown', skip); };
  }, [duration, onDone]);
  return <div className={`sb-tactic-show is-${tactic.kind}`} role="dialog" aria-label={`戰法：${tactic.name}`} onClick={onDone}
    style={{ '--cutin': `${duration}ms` }}>
    <div className="sb-cutin side-player" aria-hidden="true">
      <Portrait id={portraitOf(unit, profile)}/>
      <div className="sb-cutin-words">
        <small>戰法</small>
        <strong>{tacticTitle(tactic)}</strong>
        <b>{unitName(unit, profile)} <i lang="en">{tactic.en}</i></b>
      </div>
    </div>
    <span className="sb-tactic-seal" aria-hidden="true">{tactic.name.slice(0, 1)}</span>
  </div>;
}
