import { CLASSES } from '../data/classes.js';
import { GEAR, MAX_GEAR_LEVEL, SLOT_NAME, gearLabel, gearNeed, gearStats, slotOf } from '../data/gear.js';
import { EQUIPS } from '../data/spells.js';
import { UNITS } from '../data/units.js';
import { useState } from 'react';
import { SLOTS, bearerLevel, gearBearers, gearChoices, holderOf, idleGear, kindName, kitOf, smeltExp, smeltTargets } from '../engine/gear.js';
import { ownedTreasures } from '../engine/treasures.js';
import { play } from '../sound.js';
import { KIND } from './Help.jsx';
import { Portrait, fill, heroArt } from './common.jsx';

const nameOf = (save, id) => (id === 'hero' ? save.profile?.name || '軍師' : fill(UNITS[id].name, save.profile));

// The gear line under a slot: what it adds, how far it is to the next level
// and, for named gear, its story.
export function GearLine({ gear, growing = true }) {
  const item = GEAR[gear?.item];
  if (!item) return null;
  const tag = item.owner ? '專屬' : item.basic ? '制式' : '';
  return <small className={`sb-gear-line ${item.basic ? '' : 'is-named'}`}>
    {tag && <em>{tag}</em>}{gearStats(gear)}
    {growing && (gear.lv >= MAX_GEAR_LEVEL ? '・已練到最高級' : `・經驗 ${gear.exp || 0}/${gearNeed(gear.lv)}`)}
    {!item.basic && <span>{item.text}</span>}
  </small>;
}

// One idle piece of seized gear, and whose gear its iron could go into.
function SmeltRow({ save, gear, onSmelt }) {
  const [target, setTarget] = useState('');
  const slot = slotOf(gear.item);
  const targets = smeltTargets(save, gear.uid);
  const label = `熔鑄${GEAR[gear.item].name}`;
  return <div className="sb-smelt-row">
    <b>{gearLabel(gear)}</b><small>{kindName(gear.item)}・{gearStats(gear)}</small>
    <select aria-label={`${label}給誰`} value={target} disabled={!targets.length} onChange={event => { play('select'); setTarget(event.target.value); }}>
      <option value="">熔給……</option>
      {targets.map(id => <option key={id} value={id}>{nameOf(save, id)}的{gearLabel(kitOf(save, id)[slot])}（經驗 +{smeltExp(gear)}）</option>)}
    </select>
    <button type="button" className="sb-btn" disabled={!target} onClick={() => { play('levelup'); onSmelt(gear.uid, target); setTarget(''); }}>{label}</button>
  </div>;
}

// Weapons, armour and treasures for each of our troops: the 部隊整備 panel.
export default function Armory({ save, onArm, onEquip, onSmelt, open = false }) {
  const bearers = gearBearers(save);
  const treasures = ownedTreasures(save);
  const idle = onSmelt ? idleGear(save) : [];
  if (!bearers.length) return null;
  return <details className="sb-armory" open={open}>
    <summary>部隊整備　武器・防具・寶物</summary>
    <p className="sb-armory-note">每人可以帶一件武器、一件防具和一件寶物。武器每出手一次、防具每挨打一次都會累積經驗，最高練到 Lv{MAX_GEAR_LEVEL}。專屬裝備只有主人能用；擊倒黃巾將領，就能繳獲他身上的裝備。</p>
    <div className="sb-kits">{bearers.map(id => {
      const kit = kitOf(save, id);
      const cls = CLASSES[UNITS[id].cls];
      const held = save.roster?.[id]?.equip || '';
      return <article key={id} className="sb-kit">
        <header>
          <Portrait id={id === 'hero' ? heroArt(save.profile) : UNITS[id].portrait}/>
          <div><b>{nameOf(save, id)}</b><small><span className={`sb-kind k-${cls.kind}`}>{KIND[cls.kind]}</span> {cls.name}・Lv {bearerLevel(save, id)}</small></div>
        </header>
        {SLOTS.map(slot => {
          const choices = gearChoices(save, id, slot);
          const current = kit[slot];
          return <div key={slot} className="sb-kit-slot">
            <label><span>{SLOT_NAME[slot]}</span>
              <select aria-label={`${nameOf(save, id)}的${SLOT_NAME[slot]}`} value={current?.uid || ''} disabled={choices.length < 2}
                onChange={event => { play('select'); onArm(id, slot, event.target.value); }}>
                {choices.map(gear => {
                  const holder = gear.uid === current?.uid ? null : holderOf(save, gear.uid, slot);
                  return <option key={gear.uid} value={gear.uid}>{gearLabel(gear)}（{kindName(gear.item)}・{gearStats(gear)}）{holder ? `・${nameOf(save, holder)}使用中` : ''}</option>;
                })}
              </select>
            </label>
            <GearLine gear={current}/>
          </div>;
        })}
        <div className="sb-kit-slot">
          <label><span>寶物</span>
            <select aria-label={`${nameOf(save, id)}的寶物`} value={held} disabled={!treasures.length}
              onChange={event => { play('select'); onEquip(event.target.value || held, event.target.value ? id : ''); }}>
              <option value="">（不帶）</option>
              {treasures.map(item => {
                const holder = item === held ? null : Object.keys(save.roster || {}).find(other => save.roster[other]?.equip === item);
                return <option key={item} value={item}>{EQUIPS[item].name}{holder ? `・${nameOf(save, holder)}攜帶中` : ''}</option>;
              })}
            </select>
          </label>
          {held && <small className="sb-gear-line">{EQUIPS[held].text}</small>}
        </div>
      </article>;
    })}</div>
    {idle.length > 0 && <section className="sb-smelt">
      <h4>熔鑄</h4>
      <p className="sb-armory-note">用不上的繳獲裝備可以熔掉，鐵料化成某人武器或防具的經驗：武器熔進武器，防具熔進防具。熔掉就沒有了，想清楚再動手。</p>
      {idle.map(gear => <SmeltRow key={gear.uid} save={save} gear={gear} onSmelt={onSmelt}/>)}
    </section>}
  </details>;
}
