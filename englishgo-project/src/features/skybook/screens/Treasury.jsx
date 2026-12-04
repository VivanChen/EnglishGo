import { EQUIPS } from '../data/spells.js';
import { UNITS } from '../data/units.js';
import { ownedTreasures, treasureBearers } from '../engine/treasures.js';
import { fill } from './common.jsx';

export default function Treasury({ save, onEquip }) {
  const owned = ownedTreasures(save);
  const bearers = treasureBearers(save);
  return <details className="sb-treasury">
    <summary>寶物庫　{owned.length}／{Object.keys(EQUIPS).length}</summary>
    <p>每人可攜帶一件。換下的寶物會回到庫中。</p>
    <ul>{Object.entries(EQUIPS).map(([id, item]) => {
      const holder = bearers.find(unit => save.roster?.[unit]?.equip === id) || '';
      return <li key={id}>
        <div><b>{item.name}</b><p>{item.text}</p><small>{item.source}</small></div>
        {owned.includes(id) ? <select aria-label={`${item.name}持有人`} value={holder} onChange={event => onEquip(id, event.target.value)}>
          <option value="">留在庫中</option>
          {bearers.map(unit => <option key={unit} value={unit}>{fill(UNITS[unit].name, save.profile)}</option>)}
        </select> : <small>尚未取得</small>}
      </li>;
    })}</ul>
  </details>;
}
