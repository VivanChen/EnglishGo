import { EQUIPS } from '../data/spells.js';
import { UNITS } from '../data/units.js';
import { ownedTreasures, treasureBearers } from '../engine/treasures.js';
import { fill } from './common.jsx';

// The treasures found so far and who carries them. They are handed out in 部隊整備.
export default function Treasury({ save }) {
  const owned = ownedTreasures(save);
  const bearers = treasureBearers(save);
  return <details className="sb-treasury">
    <summary>寶物庫　{owned.length}／{Object.keys(EQUIPS).length}</summary>
    <p>每人可攜帶一件，在「部隊整備」裡分配。</p>
    <ul>{Object.entries(EQUIPS).map(([id, item]) => {
      const holder = bearers.find(unit => save.roster?.[unit]?.equip === id);
      return <li key={id}>
        <div><b>{item.name}</b><p>{item.text}</p><small>{item.source}</small></div>
        <small className="sb-treasury-holder">{owned.includes(id) ? (holder ? `${holder === 'hero' ? save.profile?.name || '軍師' : fill(UNITS[holder].name, save.profile)}攜帶中` : '留在庫中') : '尚未取得'}</small>
      </li>;
    })}</ul>
  </details>;
}
