import { useState } from 'react';
import { COVER_ART, CPU_LEVELS, FIGHTER_IDS, FIGHTERS } from '../data/fighters.js';
import { play } from '../sound.js';
import { Choice, ELEMENT_ZH, FighterArt, Toggle } from './parts.jsx';

export function TitleScreen({ meta, onMode, onBack, onSetting }) {
  const settings = meta.settings;
  return <section className="wc-title" aria-labelledby="wc-title-name">
    <button type="button" className="wc-back" onClick={onBack}>← 遊戲島</button>
    <div className="wc-title-banner">
      <img src={COVER_ART} alt="" draggable="false"/>
      <div className="wc-title-copy">
        <span className="wc-kicker" lang="en">WORD FIGHTING GAME</span>
        <h1 id="wc-title-name">單字對決</h1>
        <em lang="en">Word Clash</em>
        <p>答對單字，你的角色就出招！答得越快、連擊越多，打得越痛。</p>
      </div>
    </div>
    <div className="wc-mode-grid">
      <button type="button" className="wc-mode is-1p" onClick={() => onMode('1p')}>
        <small lang="en">1 PLAYER</small><b>挑戰電腦</b><span>選一位角色，對上新手、好手或冠軍電腦。</span>
      </button>
      <button type="button" className="wc-mode is-2p" onClick={() => onMode('2p')}>
        <small lang="en">2 PLAYERS</small><b>雙人對戰</b><span>兩個人同一個螢幕，各答各的題，搶先把對手打倒！</span>
      </button>
    </div>
    <ol className="wc-howto">
      <li><b>① 答對就出招</b><span>看英文選中文（或看中文選英文），答對了角色就攻擊對手。</span></li>
      <li><b>② 快攻＋連擊</b><span>快速答對是「快攻」，連續答對有連擊加成。答錯會暈一下！</span></li>
      <li><b>③ 必殺技</b><span>答對會累積能量，滿了就放出角色專屬的必殺技。</span></li>
    </ol>
    <div className="wc-records" aria-label="紀錄">
      <span><small>對戰</small><b>{meta.matches} 場</b></span>
      <span><small>打贏冠軍電腦</small><b>{meta.cpuWins.hard} 次</b></span>
      <span><small>最高連擊</small><b>{meta.bestCombo}</b></span>
    </div>
    <div className="wc-settings">
      <Toggle label="音效" hint="出拳、必殺技和倒數的聲音" checked={settings.sfx} onChange={value => onSetting('sfx', value)}/>
      <Toggle label="唸出單字" hint="挑戰電腦時，答對會唸出英文單字" checked={settings.voice} onChange={value => onSetting('voice', value)}/>
    </div>
  </section>;
}

function FighterCard({ id, side }) {
  if (id === 'random') {
    return <div className="wc-pick-card is-random" style={{ '--fc': '#8b93b8' }}>
      <span className="wc-random-mark" aria-hidden="true">?</span>
      <div><b lang="en">Random</b><span>隨機對手</span><small>開戰時才揭曉電腦用哪一位角色。</small></div>
    </div>;
  }
  const def = FIGHTERS[id];
  return <div className="wc-pick-card" style={{ '--fc': def.color, '--fg': def.glow }}>
    <FighterArt id={id} size={150} className={side === 1 ? 'is-mirrored' : ''}/>
    <div>
      <b lang="en">{def.en}</b><span>{def.zh}<i>{ELEMENT_ZH[def.element]}</i></span>
      <small>{def.passive}</small>
      <small className="wc-special-note"><b>必殺技 · {def.special.zh}</b> <span lang="en">{def.special.en}</span>：{def.special.text}</small>
    </div>
  </div>;
}

function Picker({ side, title, value, onChange, allowRandom }) {
  const ids = allowRandom ? [...FIGHTER_IDS, 'random'] : FIGHTER_IDS;
  return <div className={`wc-picker is-p${side + 1}`}>
    <h3><span lang="en">{side === 0 ? 'P1' : allowRandom ? 'CPU' : 'P2'}</span>{title}</h3>
    <FighterCard id={value} side={side}/>
    <div className="wc-roster" role="radiogroup" aria-label={`${title}的角色`}>
      {ids.map(id => <button type="button" role="radio" aria-checked={value === id} key={id} aria-label={id === 'random' ? '隨機' : `${FIGHTERS[id].en} ${FIGHTERS[id].zh}`} className={value === id ? 'is-picked' : ''} style={{ '--fc': FIGHTERS[id]?.color || '#8b93b8' }} onClick={() => { play('select'); onChange(id); }}>
        {id === 'random' ? <span className="wc-random-mark" aria-hidden="true">?</span> : <FighterArt id={id} size={64}/>}
      </button>)}
    </div>
  </div>;
}

export function SetupScreen({ mode, meta, onSetting, onStart, onBack }) {
  const solo = mode === '1p';
  const [p1, setP1] = useState(FIGHTERS[meta.last.p1] ? meta.last.p1 : 'blaze');
  const [p2, setP2] = useState(() => {
    const saved = solo ? meta.last.cpu : meta.last.p2;
    return FIGHTERS[saved] || (solo && saved === 'random') ? saved : solo ? 'random' : 'frost';
  });
  const [cpuLevel, setCpuLevel] = useState(CPU_LEVELS[meta.last.cpuLevel] ? meta.last.cpuLevel : 'easy');
  const settings = meta.settings;
  return <section className="wc-setup" aria-labelledby="wc-setup-title">
    <button type="button" className="wc-back" onClick={onBack}>← 返回</button>
    <h2 id="wc-setup-title">{solo ? '挑戰電腦' : '雙人對戰'}<small>{solo ? '選你的角色和對手' : '兩位玩家各選一位角色'}</small></h2>
    <div className="wc-pickers">
      <Picker side={0} title={solo ? '你' : '玩家一'} value={p1} onChange={setP1}/>
      <div className="wc-vs-mark" aria-hidden="true">VS</div>
      <Picker side={1} title={solo ? '電腦' : '玩家二'} value={p2} onChange={setP2} allowRandom={solo}/>
    </div>
    {solo && <div className="wc-levels" role="radiogroup" aria-label="電腦強度">
      {Object.entries(CPU_LEVELS).map(([id, level]) => <button type="button" role="radio" aria-checked={cpuLevel === id} key={id} className={cpuLevel === id ? 'is-picked' : ''} onClick={() => { play('select'); setCpuLevel(id); }}>
        <b lang="en">{level.en}</b><span>{level.zh}</span><small>{level.text}</small>
      </button>)}
    </div>}
    <div className="wc-rules">
      <Choice label="局數" value={settings.rounds === 1 ? 1 : 3} options={[[1, '一局決勝'], [3, '三戰兩勝']]} onChange={value => onSetting('rounds', value)}/>
      <Choice label="每局時間" value={settings.time} options={[[45, '45 秒'], [60, '60 秒'], [90, '90 秒']]} onChange={value => onSetting('time', value)}/>
      <Choice label="題目" value={settings.direction} options={[['en', '看英文選中文'], ['zh', '看中文選英文'], ['mix', '混合']]} onChange={value => onSetting('direction', value)}/>
    </div>
    {!solo && <p className="wc-keys-note">鍵盤：玩家一用 <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd> 答題、<kbd>Q</kbd> 必殺技；玩家二用 <kbd>J</kbd><kbd>K</kbd><kbd>L</kbd><kbd>;</kbd> 答題、<kbd>P</kbd> 必殺技。觸控螢幕直接點自己那一邊。</p>}
    <button type="button" className="wc-btn is-primary is-big" onClick={() => { play('pick'); onStart({ mode, p1, p2, cpuLevel }); }}>開戰！</button>
  </section>;
}
