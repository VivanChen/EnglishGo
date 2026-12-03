import { FIGHTERS, stageArt } from '../data/fighters.js';
import { playerSummary } from '../engine/battle.js';
import { FighterArt, SpeakButton } from './parts.jsx';

const ROWS = [
  ['correct', '答對', value => `${value} 題`],
  ['accuracy', '正確率', value => `${value}%`],
  ['maxCombo', '最高連擊', value => value],
  ['fastest', '最快一題', value => (value == null ? '—' : `${value} 秒`)],
  ['average', '平均答題', value => (value == null ? '—' : `${value} 秒`)],
  ['damage', '造成傷害', value => value],
  ['specials', '必殺技', value => `${value} 次`],
];

function headline(match) {
  if (match.winner == null) return { kicker: 'DRAW', title: '平手！', text: '勢均力敵，再打一場分出勝負吧！' };
  if (match.mode === '1p') {
    return match.winner === 0
      ? { kicker: 'YOU WIN', title: '你贏了！', text: '單字又快又準，電腦被你打倒了！' }
      : { kicker: 'CPU WINS', title: '電腦獲勝', text: '差一點！看看下面答錯的單字，再挑戰一次。' };
  }
  return { kicker: `PLAYER ${match.winner + 1} WINS`, title: `玩家${match.winner === 0 ? '一' : '二'}獲勝！`, text: '好精彩的對決！' };
}

function WordList({ title, words, speak }) {
  if (!words.length) return null;
  return <div className="wc-words">
    <h4>{title}</h4>
    <ul>{words.map(word => <li key={word.w} className={word.wrong ? 'is-missed' : ''}>
      <SpeakButton word={word.w} speak={speak}/>
      <b lang="en">{word.w}</b><span>{word.meaning}</span>
      {word.wrong > 0 && <small>答錯 {word.wrong} 次</small>}
    </li>)}</ul>
  </div>;
}

export default function ResultScreen({ match, speak, onAgain, onSetup, onTitle }) {
  const info = headline(match);
  const summaries = match.players.map(playerSummary);
  const winner = match.winner == null ? null : match.players[match.winner];
  const humans = match.mode === '1p' ? [0] : [0, 1];
  const label = side => (match.mode === '1p' ? (side === 0 ? '你' : '電腦') : `玩家${side === 0 ? '一' : '二'}`);
  return <section className="wc-result" aria-labelledby="wc-result-title">
    <div className="wc-result-hero" style={{ backgroundImage: `url(${stageArt(match.stage)})` }}>
      <div className="wc-result-fighters">
        {match.players.map((player, side) => <div key={side} className={`wc-result-fighter is-side-${side} ${match.winner === side ? 'is-winner' : match.winner == null ? '' : 'is-loser'}`} style={{ '--fc': FIGHTERS[player.fighter].color }}>
          {/* The wrapper moves; the picture inside only mirrors, so the two transforms don't fight. */}
          <span className="wc-result-art"><FighterArt id={player.fighter} size={220} className={side === 1 ? 'is-mirrored' : ''}/></span>
          <span><b>{label(side)}</b> {FIGHTERS[player.fighter].zh} · {player.wins} 局</span>
        </div>)}
      </div>
      <div className="wc-result-copy">
        <span className="wc-kicker" lang="en">{info.kicker}</span>
        <h2 id="wc-result-title">{info.title}</h2>
        <p>{info.text}</p>
        {winner && <small>{FIGHTERS[winner.fighter].zh}的勝利</small>}
      </div>
    </div>
    <table className="wc-stats">
      <thead><tr><th scope="col">{label(0)}</th><th scope="col"><span className="wc-sr">項目</span></th><th scope="col">{label(1)}</th></tr></thead>
      <tbody>{ROWS.map(([key, name, format]) => {
        const [a, b] = summaries.map(summary => summary[key]);
        const better = key === 'fastest' || key === 'average' ? (a != null && (b == null || a < b) ? 0 : b != null && (a == null || b < a) ? 1 : null) : a > b ? 0 : b > a ? 1 : null;
        return <tr key={key}><td className={better === 0 ? 'is-better' : ''}>{format(a)}</td><th scope="row">{name}</th><td className={better === 1 ? 'is-better' : ''}>{format(b)}</td></tr>;
      })}</tbody>
    </table>
    {humans.map(side => <div key={side} className="wc-review">
      {humans.length > 1 && <h3>{label(side)}的單字</h3>}
      <WordList title="答錯的單字（點喇叭聽發音）" words={summaries[side].missed} speak={speak}/>
      <WordList title="答對的單字" words={summaries[side].learned} speak={speak}/>
      {!summaries[side].missed.length && !summaries[side].learned.length && <p className="wc-muted">這場沒有答到題目。</p>}
    </div>)}
    <div className="wc-result-actions">
      <button type="button" className="wc-btn is-primary is-big" autoFocus onClick={onAgain}>再戰一場</button>
      <button type="button" className="wc-btn" onClick={onSetup}>換角色</button>
      <button type="button" className="wc-btn" onClick={onTitle}>回到標題</button>
    </div>
  </section>;
}
