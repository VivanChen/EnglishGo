import { useState } from 'react';
import { SCENARIOS } from '../data/scenarios.js';
import { CAMPAIGN } from '../data/story.js';
import { AWAKENINGS, career, heroStageAt } from '../data/progression.js';
import { DIFFICULTY } from '../engine/combat.js';
import { play } from '../sound.js';
import Help from './Help.jsx';
import { SealsPage } from './Story.jsx';
import Treasury from './Treasury.jsx';
import { DEFAULT_PROFILE, IMG, Portrait, SPEED_LABEL, UnitAbilities } from './common.jsx';

const STEP_LABEL = {
  story: id => ({ opening: '序章・夢回漢末', oath: '序章・桃園之誓', march: '第一章・出征', aftermath: '第一章・戰後' }[id] || '劇情'),
  battle: id => `${SCENARIOS[id]?.chapter || ''}・${SCENARIOS[id]?.title || ''}`,
  camp: () => '序章・營中夜談',
  briefing: id => `${SCENARIOS[id]?.chapter || ''}・出陣準備`,
  end: () => '第一章・待續',
};
export const stepLabel = step => {
  const entry = CAMPAIGN[step];
  return entry ? STEP_LABEL[entry.type]?.(entry.id) || '' : '';
};

export function TitleScreen({ save, onContinue, onNew, onBack, settings, onSetting }) {
  const [panel, setPanel] = useState(null);
  const started = save && (save.step > 0 || save.suspended);
  return <div className="sb-title" style={{ backgroundImage: `url(${IMG}/scenes/title.webp)` }}>
    <div className="sb-title-shade"/>
    <div className="sb-title-copy">
      <small>EnglishGo 戰棋 RPG</small>
      <h1>天書三國</h1>
      <p lang="en">SKYBOOK TACTICS</p>
      <em>穿越到東漢末年，翻開無字天書，用英文改寫劉備的遺憾。</em>
    </div>
    <div className="sb-title-menu">
      {started && <button type="button" className="sb-btn is-primary is-wide" onClick={() => { play('pick'); onContinue(); }}>
        <span>繼續征途</span><small>{stepLabel(save.step)}{save.suspended ? '（戰鬥中）' : ''}・{DIFFICULTY[save.difficulty]?.name}</small>
      </button>}
      <button type="button" className={`sb-btn is-wide ${started ? '' : 'is-primary'}`} onClick={() => { play('pick'); onNew(); }}><span>{started ? '重新開始' : '開始新的征途'}</span><small>序章＋第一章 黃巾之亂</small></button>
      <div className="sb-row">
        <button type="button" className="sb-btn" onClick={() => setPanel('help')}>兵法要略</button>
        <button type="button" className="sb-btn" onClick={() => setPanel('settings')}>設定</button>
        {onBack && <button type="button" className="sb-btn is-ghost" onClick={onBack}>離開</button>}
      </div>
    </div>
    {panel === 'help' && <Help onClose={() => setPanel(null)}/>}
    {panel === 'settings' && <div className="sb-modal" onClick={() => setPanel(null)}><div className="sb-sheet is-small" onClick={event => event.stopPropagation()}>
      <h3>設定</h3>
      <div className="sb-setting"><span>動畫速度</span><div className="sb-seg">{[1, 2, 3].map(value => <button type="button" key={value} className={(settings.speed || 1) === value ? 'is-on' : ''} onClick={() => onSetting('speed', value)}>{SPEED_LABEL[value]}</button>)}</div></div>
      <div className="sb-setting"><span>音效</span><div className="sb-seg">{[true, false].map(value => <button type="button" key={String(value)} className={settings.sfx === value ? 'is-on' : ''} onClick={() => onSetting('sfx', value)}>{value ? '開' : '關'}</button>)}</div></div>
      <div className="sb-setting"><span>答題後唸出單字</span><div className="sb-seg">{[true, false].map(value => <button type="button" key={String(value)} className={(settings.voice !== false) === value ? 'is-on' : ''} onClick={() => onSetting('voice', value)}>{value ? '開' : '關'}</button>)}</div></div>
      <button type="button" className="sb-btn" onClick={() => setPanel(null)}>完成</button>
    </div></div>}
  </div>;
}

const DIFF_TEXT = {
  easy: ['第一次玩戰棋', '敵人較弱、行動較隨性。「天命」悔棋不限次數。'],
  normal: ['推薦', '要好好運用兵種相剋與地形。可以悔棋 3 次。'],
  hard: ['給戰棋老手', '敵軍更強，而且會集中攻擊劉備與軍師。不能悔棋。'],
};

export function NewGameScreen({ onStart, onBack, hadSave }) {
  const [gender, setGender] = useState('m');
  const [name, setName] = useState(DEFAULT_PROFILE.name);
  const [difficulty, setDifficulty] = useState('normal');
  const [confirm, setConfirm] = useState(false);
  const pickGender = value => {
    play('select');
    setGender(value);
    if (name === '沈衡' || name === '沈蘅') setName(value === 'f' ? '沈蘅' : '沈衡');
  };
  const start = () => {
    if (hadSave && !confirm) { setConfirm(true); return; }
    play('pick');
    onStart({ profile: { gender, name: name.trim() || (gender === 'f' ? '沈蘅' : '沈衡'), zi: '知遠' }, difficulty });
  };
  return <div className="sb-newgame" style={{ backgroundImage: `url(${IMG}/scenes/study.webp)` }}>
    <div className="sb-title-shade"/>
    <div className="sb-sheet sb-new-sheet">
      <header><small>新的征途</small><h3>你是誰？</h3></header>
      <p className="sb-muted">二〇二六年，一個準備會考的國中生。翻開爺爺留下的無字天書之後……</p>
      <div className="sb-hero-pick">{['m', 'f'].map(value => <button type="button" key={value} className={gender === value ? 'is-on' : ''} onClick={() => pickGender(value)}>
        <Portrait id={value === 'f' ? 'hero_f' : 'hero_m'}/><span>{value === 'f' ? '女主角' : '男主角'}</span>
      </button>)}</div>
      <label className="sb-field-label">名字（最多 4 個字）<input value={name} maxLength={4} onChange={event => setName(event.target.value)}/></label>
      <div className="sb-diffs">{Object.entries(DIFFICULTY).map(([id, diff]) => <button type="button" key={id} className={difficulty === id ? 'is-on' : ''} onClick={() => { play('select'); setDifficulty(id); }}>
        <b>{diff.name}</b><small>{DIFF_TEXT[id][0]}</small><span>{DIFF_TEXT[id][1]}</span>
      </button>)}</div>
      {confirm && <p className="sb-warn">重新開始會覆蓋目前的進度，確定嗎？</p>}
      <div className="sb-row">
        <button type="button" className="sb-btn is-ghost" onClick={onBack}>返回</button>
        <button type="button" className="sb-btn is-primary" onClick={start}>{confirm ? '確定，重新開始' : '翻開天書'}</button>
      </div>
    </div>
  </div>;
}

export function EndScreen({ save, onEquip, onTitle }) {
  const records = save.records || {};
  const heroStage = heroStageAt(save.step);
  const heroLevel = save.roster?.hero?.lv || 1;
  return <div className="sb-end" style={{ backgroundImage: `url(${IMG}/scenes/daxing.webp)` }}>
    <div className="sb-title-shade"/>
    <div className="sb-sheet sb-end-sheet">
      <header><small>第一章　蒼天已死，漢祚未絕</small><h3>待　續</h3></header>
      <p>黃巾大將程遠志敗走，但張角仍據守廣宗。那張寫著 <b lang="en">FATE</b> 的符紙，究竟是誰寫的？</p>
      <div className="sb-end-records">{['zhuo', 'daxing'].map(id => <div key={id}><small>{SCENARIOS[id].chapter}</small><b>{SCENARIOS[id].title}</b><span className={`sb-rank r-${records[id]?.rank || 'none'}`}>{records[id]?.rank || '—'}</span><em>{records[id] ? `${records[id].turns} 回合` : ''}</em></div>)}</div>
      <section className="sb-hero-record">
        <h4>{save.profile.name}・{career('sage', heroLevel, heroStage).name}</h4>
        <p>{AWAKENINGS.slice(0, heroStage).map(reward => `${reward.event}　${reward.label} +${reward.gain}`).join('　／　')}</p>
        <UnitAbilities id="hero" lv={heroLevel} heroStage={heroStage}/>
      </section>
      <Treasury save={save} onEquip={onEquip}/>
      <SealsPage/>
      <p className="sb-muted">逆命印記 0／6。第二章「廣宗之戰」製作中——想重打拿 S 評價，可以重新開始並選擇更高的難度！</p>
      <button type="button" className="sb-btn is-primary" onClick={onTitle}>回到標題</button>
    </div>
  </div>;
}
