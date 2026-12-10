import { useEffect, useState } from 'react';
import { CLASSES } from '../data/classes.js';
import { FLANK, weaponOf } from '../engine/combat.js';
import { play } from '../sound.js';
import { IMG, Portrait, portraitOf, spriteOf, unitName } from './common.jsx';

const MOVES = { horse: '突騎衝鋒', bow: '引弓放矢', mage: '符光破陣', foot: '近身交鋒' };
// Share of the scene the portrait cut-in takes before the exchange plays.
const CUTIN = 0.3;

export default function CombatScene({ attacker, defender, fx, duration, onDone, profile, background, cutin = false }) {
  const [impact, setImpact] = useState(false);
  const style = CLASSES[attacker.cls].kind;
  // Only named weapons have a move of their own.
  const weapon = weaponOf(attacker)?.move ? weaponOf(attacker) : null;
  const move = weapon ? (fx.follow ? `${weapon.name}・第二劍` : weapon.move) : MOVES[style] || MOVES.foot;
  const after = Math.max(0, defender.hp - fx.dmg);
  const lead = cutin ? duration * CUTIN : 0;
  const exchange = duration - lead;
  useEffect(() => {
    const hit = setTimeout(() => { setImpact(true); play(fx.crit || fx.duel ? 'crit' : 'hit'); }, lead + exchange * 0.51);
    const end = setTimeout(onDone, duration);
    const skip = event => { if (event.key === 'Escape') onDone(); };
    window.addEventListener('keydown', skip);
    return () => { clearTimeout(hit); clearTimeout(end); window.removeEventListener('keydown', skip); };
  }, [duration, lead, exchange, fx, onDone]);
  const plate = (unit, hp) => <div className={`sb-exchange-plate side-${unit.side}`}>
    <b>{unitName(unit, profile)}</b><small>兵力 {hp} / {unit.stats.maxHp}</small>
    <i><span style={{ width: `${hp / unit.stats.maxHp * 100}%` }}/></i>
  </div>;
  const fromRight = attacker.side === 'enemy';
  // A tap anywhere on the scene skips it, not just on the button.
  return <div className={`sb-exchange ${cutin ? 'has-cutin' : ''} ${fx.crit ? 'is-crit' : ''}`} role="dialog" aria-label={fx.counter ? '反擊特寫' : '攻擊特寫'} onClick={onDone} style={{
    '--duration': `${exchange}ms`, '--lead': `${lead}ms`, '--cutin': `${lead}ms`, '--scene': `url(${IMG}/scenes/${background}.webp)`,
  }}>
    <header><div><small>{fx.counter ? '反擊' : fx.duel ? '單挑' : fx.follow ? '連斬' : '攻擊'}{fx.flank > 0 && <em className="sb-exchange-flank">圍攻 +{Math.round(fx.flank * FLANK * 100)}%</em>}</small><strong className={weapon ? 'is-named' : ''}>{move}</strong></div>
      <button type="button" className="sb-chip" autoFocus onClick={event => { event.stopPropagation(); onDone(); }}>略過特寫</button></header>
    <div className={`sb-exchange-field k-${style} ${fromRight ? 'from-right' : ''}`} aria-hidden="true">
      <div className="sb-combatant strikes"><img src={`${IMG}/units/${spriteOf(attacker, profile)}.webp`} alt=""/></div>
      <div className="sb-combatant receives"><img src={`${IMG}/units/${spriteOf(defender, profile)}.webp`} alt=""/></div>
      <i className="sb-strike-trail"/><i className="sb-strike-impact"/>
    </div>
    {cutin && <div className={`sb-cutin side-${attacker.side} ${fromRight ? 'from-right' : ''}`} aria-hidden="true">
      <Portrait id={portraitOf(attacker, profile)} mirrored={fromRight}/>
      <div className="sb-cutin-words">
        <small>{fx.crit ? '會心一擊' : weapon ? weapon.name : '出陣'}</small>
        <strong>{unitName(attacker, profile)}</strong>
        <b>{move}</b>
      </div>
    </div>}
    {impact && <span className={`sb-exchange-damage ${defender.side === 'player' ? 'to-left' : ''}`}>{fx.crit && <small>暴擊</small>}−{fx.dmg}</span>}
    <footer>{plate(attacker, attacker.hp)}{plate(defender, impact ? after : defender.hp)}</footer>
  </div>;
}
