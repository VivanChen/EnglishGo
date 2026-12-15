import { useEffect } from 'react';
import { battleRank, namedRetreats, scenarioOf } from '../engine/battle.js';
import { play } from '../sound.js';
import { EQUIPS } from '../data/spells.js';
import { GEAR, gearStats } from '../data/gear.js';
import { battleGifts } from '../engine/gear.js';
import { CAMPAIGN } from '../data/story.js';
import { IMG, Portrait, portraitOf, unitName } from './common.jsx';

const DEFEAT_TIPS = [
  '打開右上角的「敵軍範圍」，紅色格子是敵人下回合打得到的地方。讓劉備和軍師站在外面。',
  '兵種相剋很重要：騎兵打步兵、步兵打弓兵、弓兵打騎兵。攻擊前看預測框的 ▲▼。',
  '站在樹林、山丘、村莊裡防禦比較高；村莊和營寨每回合還能療傷。',
  '軍師的「回春」可以補血，「全力詠唱」拼字成功時效果 ×1.4。',
  '走錯一步？右上角的「天命」可以悔棋，回到上一個行動之前。',
];

// Advice for the way this battle was lost, or a general hint for a scripted loss.
export function defeatTip(state) {
  const reason = state.reason || '';
  if (reason.endsWith('撤退了')) return `${reason.slice(0, -3)}撤退就會敗北。下指令時看一下面板上的提醒：紅色的「下回合有幾隊敵軍打得到這裡」就是危險位置，讓他站到後排、樹林或村莊裡。`;
  if (reason.endsWith('逃走了')) return `${reason.slice(0, -3)}會朝發光的「退路」逃跑。早一點派騎兵擋在他和退路之間，或集中火力，在他跑到之前擊倒他。`;
  const limit = scenarioOf(state).turnLimit;
  if (limit && reason === `超過 ${limit} 回合`) return `這一戰只有 ${limit} 回合。別在小兵身上花太多時間，直接朝目標前進；回合數變紅時就要加快腳步。`;
  return DEFEAT_TIPS[(state.turn + state.stats.defeated) % DEFEAT_TIPS.length];
}

export default function Result({ result, profile, speak, onContinue, onRetry, onEasier = null, easierName = '', onTitle }) {
  const { state, log } = result;
  const scenario = scenarioOf(state);
  const won = state.outcome === 'victory';
  const rank = won ? battleRank(state) : null;
  const battlePrize = CAMPAIGN.find(entry => entry.type === 'battle' && entry.id === state.id)?.treasure;
  useEffect(() => { play(won ? 'win' : 'lose'); }, [won]);

  const mvpId = Object.entries(state.stats.mvp).sort((a, b) => b[1] - a[1])[0]?.[0];
  const mvp = mvpId ? state.units.find(unit => unit.id === mvpId) : null;
  const grown = {};
  for (const up of log.levelups) grown[up.id] = { ...(grown[up.id] || { from: up.lv - 1 }), to: up.lv, uid: up.uid };
  // Gear that levelled up, from its first level here to its last.
  const honed = {};
  for (const up of log.gearups || []) honed[`${up.id}:${up.item}`] = { ...(honed[`${up.id}:${up.item}`] || { from: up.lv - 1 }), ...up };
  const spoils = [...(state.loot || []), ...battleGifts(state.id)];
  const words = [];
  for (const word of log.words) if (!words.some(item => item.w === word.w)) words.push(word);

  return <div className={`sb-result ${won ? 'is-won' : 'is-lost'}`} style={{ backgroundImage: `url(${IMG}/scenes/${scenario.bg || 'daxing'}.webp)` }}>
    <div className="sb-title-shade"/>
    <div className="sb-sheet sb-result-sheet">
      <header><small>{scenario.chapter}・{scenario.title}</small><h3>{won ? '勝　利' : '敗　北'}</h3><p>{state.reason}</p></header>
      {won && battlePrize && <p className="sb-reward">獲得{EQUIPS[battlePrize].name}。{EQUIPS[battlePrize].text}</p>}
      {won && state.treasure?.found && <p className="sb-reward">戰場寶物・{EQUIPS[state.treasure.item]?.name || state.treasure.item}</p>}
      {won && spoils.length > 0 && <div className="sb-result-spoils"><h4>戰利品</h4><ul>{spoils.map(gear => <li key={gear.uid}>
        <b>{GEAR[gear.item].name}</b><small>{gearStats(gear)}</small><span>{GEAR[gear.item].text}</span>
      </li>)}</ul><small className="sb-muted">到「部隊整備」就能裝備。</small></div>}

      {won && <div className="sb-result-top">
        <div className={`sb-rank-big r-${rank}`}><small>評價</small><b>{rank}</b><em>{state.turn} 回合</em></div>
        <ul className="sb-result-goals">{state.bonus.map(goal => <li key={goal.id} className={goal.done ? 'is-ok' : 'is-off'}><i>{goal.done ? '✓' : '✗'}</i>{goal.text}</li>)}
          {namedRetreats(state).length > 0 && <li className="is-off"><i>!</i>撤退的武將：{namedRetreats(state).length} 名（評價 −）</li>}
          {state.stats.retreated.length > namedRetreats(state).length && <li className="is-note"><i>·</i>撤退的士兵：{state.stats.retreated.length - namedRetreats(state).length} 名（不影響評價）</li>}
        </ul>
      </div>}

      {won && mvp && <div className="sb-mvp"><Portrait id={portraitOf(mvp, profile)}/><div><small>本戰首功</small><b>{unitName(mvp, profile)}</b></div></div>}

      {Object.keys(grown).length > 0 && <div className="sb-result-growth"><h4>成長</h4>
        <p>{Object.entries(grown).map(([id, g]) => { const unit = state.units.find(other => other.id === id); return `${unit ? unitName(unit, profile) : id} Lv ${g.from} → ${g.to}`; }).join('　')}</p>
        {!won && <small className="sb-muted">敗北時的成長不會保留。</small>}
      </div>}

      {Object.keys(honed).length > 0 && <div className="sb-result-growth"><h4>裝備成長</h4>
        <p>{Object.values(honed).map(up => { const unit = state.units.find(other => other.id === up.id); return `${unit ? unitName(unit, profile) : up.id}的${GEAR[up.item]?.name} Lv ${up.from} → ${up.lv}`; }).join('　')}</p>
        {!won && <small className="sb-muted">敗北時的成長不會保留。</small>}
      </div>}

      {!won && <div className="sb-defeat-tip"><h4>軍師的反省</h4><p>{defeatTip(state)}</p>
        {onEasier && <small className="sb-muted">打不過也沒關係：改用「{easierName}」難度，之後的戰鬥都會照這個難度，在標題畫面的「設定」裡可以隨時調回來。</small>}
      </div>}

      {words.length > 0 && <div className="sb-result-words"><h4>這一戰唸過的單字</h4>
        <ul>{words.map(word => <li key={word.w} className={word.ok ? 'is-ok' : 'is-bad'}>
          <button type="button" onClick={() => speak?.(word.w)} aria-label={`朗讀 ${word.w}`}>🔊</button>
          <b lang="en">{word.w}</b><span>{word.m}</span><i>{word.ok ? '✓' : '再練習'}</i>
        </li>)}</ul>
      </div>}

      <div className="sb-row is-end">
        <button type="button" className="sb-btn is-ghost" onClick={onTitle}>回到標題</button>
        {won ? <>
          <button type="button" className="sb-btn" onClick={onRetry}>重打一次</button>
          <button type="button" className="sb-btn is-primary" onClick={onContinue}>繼續劇情</button>
        </> : <>
          {onEasier && <button type="button" className="sb-btn" onClick={onEasier}>改用「{easierName}」再挑戰</button>}
          <button type="button" className="sb-btn is-primary" onClick={onRetry}>重新挑戰</button>
        </>}
      </div>
    </div>
  </div>;
}
