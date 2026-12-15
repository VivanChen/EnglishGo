import { CLASSES } from '../data/classes.js';
import { career } from '../data/progression.js';
import { SPELLS, learnedSpells } from '../data/spells.js';
import { MOMENTUM_MAX } from '../data/tactics.js';
import { tacticReady } from '../engine/battle.js';
import { IMG, rangeText, spriteOf, unitName } from './common.jsx';

export function TroopArt({ unit, profile }) {
  return <img className="sb-troop-art" src={`${IMG}/units/${spriteOf(unit, profile)}.webp`} alt="" draggable="false"/>;
}

// Our own troops, then any allies (who act on their own and only show their details).
export function TroopList({ units, allies = [], profile, onSelect, busy }) {
  const ready = units.filter(unit => !unit.acted).length;
  return <section className="sb-troops">
    <header><h3>我軍部隊</h3><span>{ready} 隊可行動</span></header>
    <div className="sb-troop-list">{units.map(unit => <button type="button" key={unit.uid} disabled={busy}
      className={unit.acted ? 'is-spent' : ''} onClick={() => onSelect(unit)}>
      <TroopArt unit={unit} profile={profile}/>
      <span><b>{unitName(unit, profile)}</b><small>{career(unit.cls, unit.lv, unit.heroStage, unit.id).name}</small></span>
      {unit.acted ? <em>已行動</em> : tacticReady(unit) && <em className="is-tactic">戰法就緒</em>}
      {unit.momentum != null && <i className={`sb-troop-momentum ${tacticReady(unit) ? 'is-full' : ''}`} aria-hidden="true">
        <span style={{ width: `${(unit.momentum / MOMENTUM_MAX) * 100}%` }}/></i>}
    </button>)}</div>
    {allies.length > 0 && <>
      <header className="is-ally"><h3>友軍</h3><span>由電腦指揮</span></header>
      <div className="sb-troop-list is-ally">{allies.map(unit => <button type="button" key={unit.uid} disabled={busy} onClick={() => onSelect(unit)}>
        <TroopArt unit={unit} profile={profile}/>
        <span><b>{unitName(unit, profile)}</b><small>{career(unit.cls, unit.lv, unit.heroStage, unit.id).name}</small></span>
      </button>)}</div>
    </>}
  </section>;
}

// On a phone held upright the orders panel folds into this bar under the map.
// Folded, it still names the selected unit or tile, or lets the player pick a
// troop by portrait; the button opens the full panel above it.
export function DockBar({ units, allies = [], selected, hint, terrain, phase, busy, open, toggleLabel, profile, onSelect, onClose, onToggle }) {
  const ready = units.filter(unit => !unit.acted).length;
  let body;
  if (phase === 'enemy') body = <p className="sb-dock-label is-enemy">敵軍行動中……</p>;
  else if (phase === 'ally') body = <p className="sb-dock-label is-ally">友軍行動中……</p>;
  else if (selected) {
    const pct = Math.max(0, Math.round((selected.hp / selected.stats.maxHp) * 100));
    body = <div className={`sb-dock-unit side-${selected.side}${selected.ally ? ' is-ally' : ''}`}>
      <TroopArt unit={selected} profile={profile}/>
      <span>
        <b>{unitName(selected, profile)}<small>Lv {selected.lv}</small></b>
        <i className="sb-dock-hp" aria-label={`兵力 ${selected.hp}/${selected.stats.maxHp}`}><em style={{ width: `${pct}%` }} className={pct < 35 ? 'is-low' : ''}/></i>
        <small>{hint}</small>
      </span>
    </div>;
  } else if (terrain) {
    body = <p className="sb-dock-label"><b>{terrain.name}</b><small>{terrain.def ? `防禦 ${terrain.def > 0 ? '+' : ''}${Math.round(terrain.def * 100)}%` : '防禦 —'}{terrain.heal ? '・可恢復' : ''}{terrain.high ? '・高地' : ''}</small></p>;
  } else if (open) body = <p className="sb-dock-label"><b>我軍部隊</b><small>{ready} 隊可行動</small></p>;
  else {
    body = <div className="sb-dock-troops" role="group" aria-label={`我軍部隊，${ready} 隊可行動`}>
      <small className="sb-dock-count"><b>{ready}</b>/{units.length}</small>
      {units.map(unit => <button type="button" key={unit.uid} disabled={busy} className={unit.acted ? 'is-spent' : ''}
        aria-label={`${unitName(unit, profile)}${unit.acted ? '（已行動）' : ''}`} onClick={() => onSelect(unit)}>
        <TroopArt unit={unit} profile={profile}/>
      </button>)}
      {allies.length > 0 && <small className="sb-dock-count is-ally">友軍</small>}
      {allies.map(unit => <button type="button" key={unit.uid} disabled={busy} className="is-ally"
        aria-label={`${unitName(unit, profile)}（友軍）`} onClick={() => onSelect(unit)}>
        <TroopArt unit={unit} profile={profile}/>
      </button>)}
    </div>;
  }
  return <div className="sb-dock">
    {body}
    {onClose && <button type="button" className="sb-dock-close" onClick={onClose} aria-label={selected ? '取消選取' : '收起地形'}>✕</button>}
    <button type="button" className={`sb-dock-toggle${open ? ' is-open' : ''}`} aria-expanded={open} aria-controls="sb-side-body" onClick={onToggle}>
      {open ? '收合' : toggleLabel}<i aria-hidden="true">{open ? '▾' : '▴'}</i>
    </button>
  </div>;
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

export function MapLegend({ move, inspect, attack, target, friendly, enemy, hasTargets, threat, smoke, rising }) {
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
  if (rising) labels.push(['rising', '水位上漲時淹沒']);
  // The strip keeps its place with nothing selected, so picking a unit never
  // resizes the map under the player's finger.
  if (!labels.length) return <div className="sb-map-legend is-hint">點我軍選擇部隊・點其他部隊可隨時改選</div>;
  return <div className="sb-map-legend" aria-label="地圖圖例">{labels.map(([kind, text]) =>
    <span key={kind}><i className={`is-${kind}`} aria-hidden="true"/>{text}</span>)}</div>;
}
