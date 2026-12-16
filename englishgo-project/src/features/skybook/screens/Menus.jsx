import { useEffect, useState } from 'react';
import { SCENARIOS } from '../data/scenarios.js';
import { CAMPAIGN, SEALS, sealsLitAt } from '../data/story.js';
import { AWAKENINGS, career, heroStageAt } from '../data/progression.js';
import { DIFFICULTY } from '../engine/combat.js';
import { play } from '../sound.js';
import { GameSettings } from './GameAudio.jsx';
import Help from './Help.jsx';
import { SealsPage } from './Story.jsx';
import Armory from './Armory.jsx';
import Treasury from './Treasury.jsx';
import { DEFAULT_PROFILE, IMG, Portrait, UnitAbilities } from './common.jsx';

const STEP_LABEL = {
  story: id => ({
    opening: '序章・夢回漢末', oath: '序章・桃園之誓', march: '第一章・出征', aftermath: '第一章・戰後', plea: '第一章・青州告急',
    relief: '第一章・解圍之後', guangzong: '第二章・廣宗大營', afterfire: '第二章・火攻之後',
    pursuit: '第二章・天公將軍', snub: '第二章・救駕之後', yangcheng: '第二章・黃巾敗亡',
    wancheng: '第三章・圍城之策', retaken: '第三章・宛城復失', pacified: '第三章・黃巾平定',
    anxi: '第四章・安喜縣尉', whip: '第四章・怒鞭督郵', youzhou: '第四章・投奔幽州', pingyuan: '第四章・平原縣令',
    coalition: '第五章・十八路諸侯', warmwine: '第五章・溫酒斬華雄', luoyang: '第五章・火燒洛陽',
    panhe: '第六章・磐河對峙', zilong: '第六章・常山趙子龍', farewell: '第六章・界橋之後',
    beihai: '第七章・太史慈求救', kongrong: '第七章・徐州告急', xiaopei: '第七章・一讓徐州',
    sanrang: '第八章・三讓徐州', wine: '第八章・張飛醉酒', dawn: '第八章・徐州不落',
    yuanmen: '第九章・轅門射戟', floodplan: '第九章・水淹之計', baimen: '第九章・白門樓',
    xudu: '第十章・許田打圍', heroes: '第十章・煮酒論英雄', honey: '第十章・袁術之死', regain: '第十章・重回徐州',
    liudai: '第十一章・劉岱王忠', scatter: '第十一章・兄弟失散', lure: '第十一章・調虎離山', terms: '第十一章・土山約三事',
    redhare: '第十二章・秉燭達旦', whitehorse: '第十二章・白馬之後', warbanner: '第十二章・漢壽亭侯的大旗',
    sealgold: '第十三章・掛印封金', ferry: '第十三章・黃河渡口',
    wolong: '第十四章・臥牛山', drums: '第十四章・古城聚義',
    runan: '第十五章・兵發汝南', trapped: '第十五章・前後受敵', jingzhou: '第十五章・投奔荊州',
    zhangwu: '第十六章・江夏叛亂', dilu: '第十六章・的盧與新野', shuijing: '第十六章・水鏡先生',
    danfu: '第十七章・單福', jianzhuge: '第十七章・走馬薦諸葛',
  }[id] || '劇情'),
  battle: id => `${SCENARIOS[id]?.chapter || ''}・${SCENARIOS[id]?.title || ''}`,
  camp: () => '序章・營中夜談',
  briefing: id => `${SCENARIOS[id]?.chapter || ''}・出陣準備`,
  end: () => '第十七章・完',
};
// Every battle so far, in campaign order, for the records on the end screen.
const BATTLES = CAMPAIGN.filter(entry => entry.type === 'battle').map(entry => entry.id);
export const stepLabel = step => {
  const entry = CAMPAIGN[step];
  return entry ? STEP_LABEL[entry.type]?.(entry.id) || '' : '';
};

export function TitleScreen({ save, onContinue, onNew, onLoad, onBack, settings, onSetting, onDifficulty }) {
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
      <button type="button" className={`sb-btn is-wide ${started ? '' : 'is-primary'}`} onClick={() => { play('pick'); onNew(); }}><span>{started ? '重新開始' : '開始新的征途'}</span><small>序章～第十七章・從黃巾之亂到走馬薦諸葛</small></button>
      <div className="sb-row">
        {onLoad && <button type="button" className="sb-btn" onClick={() => { play('pick'); onLoad(); }}>讀取進度</button>}
        <button type="button" className="sb-btn" onClick={() => setPanel('help')}>兵法要略</button>
        <button type="button" className="sb-btn" onClick={() => setPanel('settings')}>設定</button>
        {onBack && <button type="button" className="sb-btn is-ghost" onClick={onBack}>離開</button>}
      </div>
    </div>
    {panel === 'help' && <Help onClose={() => setPanel(null)}/>}
    {panel === 'settings' && <div className="sb-modal" onClick={() => setPanel(null)}><div className="sb-sheet is-small" onClick={event => event.stopPropagation()}>
      <h3>設定</h3>
      {started && onDifficulty && <div className="sb-setting"><span>難度<small>下一場戰鬥起生效</small></span>
        <div className="sb-seg" role="group" aria-label="難度">{Object.entries(DIFFICULTY).map(([id, diff]) =>
          <button type="button" key={id} aria-pressed={save.difficulty === id} className={save.difficulty === id ? 'is-on' : ''}
            onClick={() => { play('select'); onDifficulty(id); }}>{diff.name}</button>)}</div></div>}
      <GameSettings settings={settings} onSetting={onSetting}/>
      <button type="button" className="sb-btn" onClick={() => setPanel(null)}>完成</button>
    </div></div>}
  </div>;
}

const DIFF_TEXT = {
  easy: ['第一次玩戰棋', '敵軍等級約低三成，有些敵兵不會出現。出征多帶傷藥與清心丹，每一戰的寶物都標在地圖上。「天命」悔棋不限次數。'],
  normal: ['推薦', '敵軍照原本的等級出陣，要好好運用兵種相剋與地形。出征帶 2 份傷藥、1 份清心丹，可以悔棋 3 次。'],
  hard: ['給戰棋老手', '敵軍等級約高兩成，還會多出幾支部隊。出征只帶 1 份傷藥，不能悔棋。'],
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
      {confirm && <p className="sb-warn">重新開始會覆蓋目前的進度（手動存檔不受影響），確定嗎？</p>}
      <div className="sb-row">
        <button type="button" className="sb-btn is-ghost" onClick={onBack}>返回</button>
        <button type="button" className="sb-btn is-primary" onClick={start}>{confirm ? '確定，重新開始' : '翻開天書'}</button>
      </div>
    </div>
  </div>;
}

export function EndScreen({ save, onEquip, onArm, onSmelt, onTitle }) {
  const records = save.records || {};
  const heroStage = heroStageAt(save.step);
  const heroLevel = save.roster?.hero?.lv || 1;
  const lit = sealsLitAt(save.step);
  return <div className="sb-end" style={{ backgroundImage: `url(${IMG}/scenes/farewell.webp)` }}>
    <div className="sb-title-shade"/>
    <div className="sb-sheet sb-end-sheet">
      <header><small>第十七章　單福破陣</small><h3>完</h3></header>
      <p>江夏一戰，子龍奪下了額頭有白星的的盧馬。人人都說牠會害主人，可是襄陽宴上蔡瑁設下埋伏時，正是這匹馬馱著玄德公，一躍飛過了檀溪。迷路的山中，水鏡先生只留下一句話：「伏龍、鳳雛，兩人得一，可安天下。」接著，新野街頭來了一位唱歌的單福——他看穿了曹仁的八門金鎖陣，生門入、景門出，一戰破敵。可是一封假家書，帶走了這位真名叫徐庶的軍師；臨走前，他回馬推薦了隆中的臥龍。老書吏在水鏡莊留下 <b lang="en">PHOENIX</b>，在送別的路旁留下 <b lang="en">MOTHER</b>——龍與鳳，都在荊州等著我們。</p>
      <div className="sb-end-records">{BATTLES.map(id => <div key={id}><small>{SCENARIOS[id].chapter}</small><b>{SCENARIOS[id].title}</b><span className={`sb-rank r-${records[id]?.rank || 'none'}`}>{records[id]?.rank || '—'}</span><em>{records[id] ? `${records[id].turns} 回合` : ''}</em></div>)}</div>
      <section className="sb-hero-record">
        <h4>{save.profile.name}・{career('sage', heroLevel, heroStage).name}</h4>
        <p>{AWAKENINGS.slice(0, heroStage).map(reward => `${reward.event}　${reward.label} +${reward.gain}`).join('　／　')}</p>
        <UnitAbilities id="hero" lv={heroLevel} heroStage={heroStage}/>
      </section>
      {onArm && <Armory save={save} onArm={onArm} onEquip={onEquip} onSmelt={onSmelt}/>}
      <Treasury save={save}/>
      <SealsPage lit={lit}/>
      <p className="sb-muted">逆命印記 {lit.length}／{SEALS.length}。下一章「三顧茅廬」製作中——想重打拿 S 評價，可以重新開始並選擇更高的難度！</p>
      <button type="button" className="sb-btn is-primary" onClick={onTitle}>回到標題</button>
    </div>
  </div>;
}

// ─── Save slots ──────────────────────────────────────────────────────────────

const stamp = at => {
  const date = new Date(at);
  const pad = value => String(value).padStart(2, '0');
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Where a saved campaign stands: the step, and the turn if a battle is on.
export function slotSummary(data) {
  const entry = CAMPAIGN[data.step];
  const battle = entry?.type === 'battle' && data.suspended?.id === entry.id ? data.suspended : null;
  const hero = battle?.units?.find(unit => unit.id === 'hero');
  return {
    where: stepLabel(data.step),
    turn: battle ? `第 ${battle.turn} 回合` : '',
    who: `${data.profile?.name || DEFAULT_PROFILE.name} Lv ${hero?.lv || data.roster?.hero?.lv || 1}`,
    difficulty: DIFFICULTY[data.difficulty]?.name || '',
  };
}

export function SaveSlots({ mode, slots, canSave = true, onMode, onSave, onLoad, onClose }) {
  const [pick, setPick] = useState(null);
  const [note, setNote] = useState(null);
  const saving = mode === 'save';
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const switchTo = next => { play('select'); setPick(null); setNote(null); onMode(next); };
  const write = index => {
    const ok = onSave(index);
    play(ok ? 'pick' : 'cancel');
    setPick(null);
    setNote(ok ? { ok, text: `已存入存檔 ${index + 1}` } : { ok, text: '存檔失敗：瀏覽器的儲存空間不夠了。' });
  };
  const choose = index => {
    setNote(null);
    if (!saving) { play('select'); setPick(index); return; }
    // An empty slot takes the save at once; a used one asks first.
    if (slots[index]) { play('select'); setPick(index); } else write(index);
  };
  const picked = pick == null ? null : slots[pick];
  return <div className="sb-modal" onClick={onClose}><div className="sb-sheet is-small sb-save-sheet" role="dialog" aria-label={saving ? '存檔' : '讀取進度'} onClick={event => event.stopPropagation()}>
    <header><small>天書錦囊</small><h3>{saving ? '存檔' : '讀取進度'}</h3></header>
    {onMode && <div className="sb-seg" role="tablist">
      <button type="button" role="tab" aria-selected={saving} className={saving ? 'is-on' : ''} onClick={() => switchTo('save')}>存檔</button>
      <button type="button" role="tab" aria-selected={!saving} className={saving ? '' : 'is-on'} onClick={() => switchTo('load')}>讀取</button>
    </div>}
    {saving && !canSave && <p className="sb-warn">友軍和敵軍行動時不能存檔，等輪到我軍再存吧。</p>}
    <div className="sb-saves">{slots.map((slot, index) => {
      const info = slot && slotSummary(slot.data);
      return <button type="button" key={index} className={`sb-save ${pick === index ? 'is-on' : ''}`}
        disabled={saving ? !canSave : !slot} onClick={() => choose(index)}>
        <b>存檔 {index + 1}</b>
        {info ? <span><strong>{info.where}{info.turn && `・${info.turn}`}</strong><small>{info.who}・{info.difficulty}・{stamp(slot.at)}</small></span>
          : <span className="sb-save-empty">（空）</span>}
      </button>;
    })}</div>
    {picked && <div className="sb-save-ask">
      <p>{saving ? `要覆蓋存檔 ${pick + 1} 嗎？原本的進度會不見。` : `讀取存檔 ${pick + 1}？現在還沒存檔的進度會被取代。`}</p>
      <div className="sb-row is-end">
        <button type="button" className="sb-btn is-small is-ghost" onClick={() => { play('cancel'); setPick(null); }}>取消</button>
        <button type="button" className="sb-btn is-small is-primary" onClick={() => (saving ? write(pick) : onLoad(pick))}>{saving ? '覆蓋' : '讀取'}</button>
      </div>
    </div>}
    {note && <p className={note.ok ? 'sb-reward' : 'sb-warn'} role="status">{note.text}</p>}
    <p className="sb-muted sb-save-note">每次行動後也會自動記錄，在標題畫面按「繼續征途」就能接著玩。</p>
    <button type="button" className="sb-btn" onClick={onClose}>{note?.ok ? '完成' : '返回'}</button>
  </div></div>;
}
