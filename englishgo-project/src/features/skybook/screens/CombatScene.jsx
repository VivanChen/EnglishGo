import { useEffect, useState } from 'react';
import { CLASSES } from '../data/classes.js';
import { WEAPONS } from '../data/weapons.js';
import { play } from '../sound.js';
import { IMG, spriteOf, unitName } from './common.jsx';

const MOVES = { horse: '突騎衝鋒', bow: '引弓放矢', mage: '符光破陣', foot: '近身交鋒' };

export default function CombatScene({ attacker, defender, fx, duration, onDone, profile, background }) {
  const [impact, setImpact] = useState(false);
  const style = CLASSES[attacker.cls].kind;
  const weapon = WEAPONS[attacker.weapon];
  const move = weapon ? (fx.follow ? `${weapon.name}・第二劍` : weapon.move) : MOVES[style] || MOVES.foot;
  const after = Math.max(0, defender.hp - fx.dmg);
  useEffect(() => {
    const hit = setTimeout(() => { setImpact(true); play(fx.crit || fx.duel ? 'crit' : 'hit'); }, duration * 0.51);
    const end = setTimeout(onDone, duration);
    const skip = event => { if (event.key === 'Escape') onDone(); };
    window.addEventListener('keydown', skip);
    return () => { clearTimeout(hit); clearTimeout(end); window.removeEventListener('keydown', skip); };
  }, [duration, fx, onDone]);
  const plate = (unit, hp) => <div className={`sb-exchange-plate side-${unit.side}`}>
    <b>{unitName(unit, profile)}</b><small>兵力 {hp} / {unit.stats.maxHp}</small>
    <i><span style={{ width: `${hp / unit.stats.maxHp * 100}%` }}/></i>
  </div>;
  return <div className="sb-exchange" role="dialog" aria-label={fx.counter ? '反擊特寫' : '攻擊特寫'} style={{
    '--duration': `${duration}ms`, '--scene': `url(${IMG}/scenes/${background}.webp)`,
  }}>
    <header><div><small>{fx.counter ? '反擊' : fx.duel ? '單挑' : fx.follow ? '連斬' : '攻擊'}</small><strong className={weapon ? 'is-named' : ''}>{move}</strong></div>
      <button type="button" className="sb-chip" autoFocus onClick={onDone}>略過特寫</button></header>
    <div className={`sb-exchange-field k-${style} ${attacker.side === 'enemy' ? 'from-right' : ''}`} aria-hidden="true">
      <div className="sb-combatant strikes"><img src={`${IMG}/units/${spriteOf(attacker, profile)}.webp`} alt=""/></div>
      <div className="sb-combatant receives"><img src={`${IMG}/units/${spriteOf(defender, profile)}.webp`} alt=""/></div>
      <i className="sb-strike-trail"/><i className="sb-strike-impact"/>
    </div>
    {impact && <span className={`sb-exchange-damage ${defender.side === 'player' ? 'to-left' : ''}`}>{fx.crit && <small>暴擊</small>}−{fx.dmg}</span>}
    <footer>{plate(attacker, attacker.hp)}{plate(defender, impact ? after : defender.hp)}</footer>
  </div>;
}
