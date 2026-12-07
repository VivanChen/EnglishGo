import { CLASSES } from '../data/classes.js';
import { career } from '../data/progression.js';
import { SPELLS, learnedSpells } from '../data/spells.js';
import { IMG, rangeText, spriteOf, unitName } from './common.jsx';

export function TroopArt({ unit, profile }) {
  return <img className="sb-troop-art" src={`${IMG}/units/${spriteOf(unit, profile)}.webp`} alt="" draggable="false"/>;
}

export function TroopList({ units, profile, onSelect, busy }) {
  const ready = units.filter(unit => !unit.acted).length;
  return <section className="sb-troops">
    <header><h3>我軍部隊</h3><span>{ready} 隊可行動</span></header>
    <div className="sb-troop-list">{units.map(unit => <button type="button" key={unit.uid} disabled={busy}
      className={unit.acted ? 'is-spent' : ''} onClick={() => onSelect(unit)}>
      <TroopArt unit={unit} profile={profile}/>
      <span><b>{unitName(unit, profile)}</b><small>{career(unit.cls, unit.lv, unit.heroStage, unit.id).name}</small></span>
      {unit.acted && <em>已行動</em>}
    </button>)}</div>
  </section>;
}

export function RangePicker({ unit, view, onView, reach, targets, actionable, onStand, onTarget }) {
  const spell = SPELLS[view];
  const choices = [{ id: 'move', label: '移動' }];
  if (CLASSES[unit.cls].range[1] > 0) choices.push({ id: 'attack', label: '原地攻擊' });
  if (unit.trait === 'skybook') for (const id of learnedSpells(unit.lv)) choices.push({ id, label: SPELLS[id].name });
  const insufficient = spell && unit.sp < spell.cost;
  return <section className="sb-range-picker">
    <h4>查看範圍</h4>
    <div className="sb-range-tabs" role="group" aria-label="查看範圍">{choices.map(choice =>
      <button type="button" key={choice.id} aria-pressed={view === choice.id} onClick={() => onView(choice.id)}>{choice.label}</button>)}</div>
    {view === 'move' && actionable && <p>點藍格移動，再下達指令。</p>}
    {spell && <div className="sb-order-info"><b>{spell.name} · {rangeText(spell.range)} · 天書 {spell.cost}</b><p>{spell.text}</p></div>}
    {view === 'attack' && <p>從目前位置攻擊 · 射程 {rangeText(reach)}</p>}
    {actionable && (view === 'move'
      ? <button type="button" className="sb-order-primary" onClick={onStand}>原地行動</button>
      : <button type="button" className="sb-order-primary" disabled={insufficient || !targets.length} onClick={onTarget}>
        {insufficient ? `天書值不足（現有 ${unit.sp}）` : targets.length ? `選擇目標（${targets.length}）` : '範圍內沒有目標'}
      </button>)}
  </section>;
}

export function MapLegend({ move, inspect, attack, target, friendly, enemy, hasTargets, threat, smoke }) {
  const labels = [];
  if (move) labels.push([inspect ? 'scan' : 'move', '可移動']);
  if (attack) labels.push(['reach', '移動後可攻擊']);
  if (target) labels.push([friendly ? 'aid' : 'aim', target]);
  if (hasTargets) {
    const ally = friendly || enemy;
    labels.push([ally ? 'ally' : 'foe', (inspect ? '範圍內' : '可選') + (ally ? '友軍' : '敵軍')]);
  }
  if (threat) labels.push(['danger', '敵軍威脅']);
  if (smoke) labels.push(['smoke', '即將起火']);
  if (!labels.length) return null;
  return <div className="sb-map-legend" aria-label="地圖圖例">{labels.map(([kind, text]) =>
    <span key={kind}><i className={`is-${kind}`} aria-hidden="true"/>{text}</span>)}</div>;
}
