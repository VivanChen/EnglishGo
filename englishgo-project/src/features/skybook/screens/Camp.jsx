import { useMemo, useRef, useState } from 'react';
import { makeSeed } from '../../doodle-brawl/engine/rng.js';
import { CLASSES, TRAITS } from '../data/classes.js';
import { EQUIPS, ITEMS } from '../data/spells.js';
import { UNITS } from '../data/units.js';
import { career, heroStageAt } from '../data/progression.js';
import { gearBonus, gearLabel } from '../data/gear.js';
import { kitOf } from '../engine/gear.js';
import { baseStats } from '../engine/combat.js';
import { play } from '../sound.js';
import { ReadLine } from './GameAudio.jsx';
import { KIND } from './Help.jsx';
import WordPrompt from './WordPrompt.jsx';
import Armory from './Armory.jsx';
import Treasury from './Treasury.jsx';
import { IMG, Portrait, UnitAbilities, fill, heroArt } from './common.jsx';

const ROSTER = ['liubei', 'guanyu', 'zhangfei', 'hero', 'jianyong'];
const ROUNDS = 3;

// A night in camp between battles: look over the troops, and let Zhang Fei
// quiz the strategist on words for a few spare herbs.
export default function Camp({ save, profile, pool, speak, onEquip, onArm, onSmelt, onEarnTreasure, onDone, onSave }) {
  const [stage, setStage] = useState('camp');
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const holder = useRef({ rng: makeSeed() });
  const recent = useRef([]);
  const missed = save.missed || [];
  const reviewPool = useMemo(() => [...missed, ...(pool || [])], [missed, pool]);
  // Words missed in battle come back first, one per round: every other word
  // counts as just asked, so the question has to land on the missed one.
  const target = missed[round];
  const roundRecent = target ? { current: reviewPool.map(word => word.w).filter(w => w !== target.w) } : recent;

  const answers = useRef([]);
  const answered = ({ word }) => {
    const ok = word.ok;
    answers.current.push(word);
    const nextScore = score + (ok ? 1 : 0);
    setScore(nextScore);
    if (round + 1 >= ROUNDS) {
      if (nextScore === ROUNDS) onEarnTreasure('notes');
      setStage('done');
      play(nextScore ? 'treasure' : 'select');
    } else setRound(round + 1);
  };

  const prize = stage === 'done' && score === ROUNDS ? 'notes' : null;
  const invitation = '軍師！你那個叫「英文」的咒語，教俺幾個字！答對一題，俺就分你一包傷藥。三題全對，這卷軍師筆札也歸你！';
  const reply = score === ROUNDS ? '哈哈哈！全對！軍師果然厲害，這些傷藥全拿去！' : score ? `答對 ${score} 題！說好的，傷藥給你！` : '一題都沒對？哈哈，沒關係，明天俺再陪你練！';
  const leave = () => onDone({ herbs: stage === 'done' ? score : 0, words: answers.current });

  return <div className="sb-camp" style={{ backgroundImage: `url(${IMG}/scenes/peach.webp)` }}>
    <div className="sb-title-shade"/>
    <div className="sb-sheet sb-camp-sheet">
      <header><small>序章・涿郡</small><h3>營中夜談</h3></header>
      <div className="sb-roster">{ROSTER.map(id => {
        const lv = Math.max(save.roster?.[id]?.lv || UNITS[id].lv || 1, 1);
        const heroStage = id === 'hero' ? heroStageAt(save.step) : 0;
        const stats = baseStats(id, lv, heroStage);
        const cls = CLASSES[UNITS[id].cls];
        const equipment = EQUIPS[save.roster?.[id]?.equip];
        const kit = kitOf(save, id);
        const arms = gearBonus(kit.weapon), armour = gearBonus(kit.armor);
        const plus = stat => (equipment?.[stat] || 0) + arms[stat] + armour[stat];
        const trait = TRAITS[UNITS[id].trait || cls.trait];
        return <article key={id}>
          <Portrait id={id === 'hero' ? heroArt(profile) : UNITS[id].portrait}/>
          <div>
            <b>{id === 'hero' ? profile.name : fill(UNITS[id].name, profile)}</b>
            <small><span className={`sb-kind k-${cls.kind}`}>{KIND[cls.kind]}</span> {career(UNITS[id].cls, lv, heroStage, id).name}・Lv {lv}</small>
            <small>兵力 {stats.maxHp}・攻 {stats.atk + plus('atk')}・防 {stats.def + plus('def')}・策略力 {stats.int + plus('int')}</small>
            {trait && <small className="sb-trait">【{trait.name}】{trait.text}</small>}
            {equipment && <small>寶物・{equipment.name}</small>}
            <small>武器・{gearLabel(kit.weapon)}　防具・{gearLabel(kit.armor)}</small>
          </div>
          <UnitAbilities id={id} lv={lv} heroStage={heroStage}/>
        </article>;
      })}</div>
      {onArm && <Armory save={save} onArm={onArm} onEquip={onEquip} onSmelt={onSmelt}/>}
      <Treasury save={save}/>

      {stage === 'camp' && <div className="sb-camp-talk">
        <Portrait id="zhangfei"/>
        <div>
          <b>張飛</b>
          <p>{invitation}</p><ReadLine text={invitation}/>
          <div className="sb-row">
            <button type="button" className="sb-btn is-primary" onClick={() => { play('pick'); setStage('quiz'); }}>好，來吧！（{ROUNDS} 題）</button>
            <button type="button" className="sb-btn is-ghost" onClick={leave}>今晚先休息</button>
            {onSave && <button type="button" className="sb-btn is-ghost" onClick={() => { play('pick'); onSave(); }}>存檔</button>}
          </div>
          {missed.length > 0 && <small className="sb-muted">會優先複習你在戰場上唸錯的字：{missed.slice(0, 4).map(word => word.w).join('、')}</small>}
        </div>
      </div>}

      {stage === 'done' && <div className="sb-camp-talk">
        <Portrait id="zhangfei"/>
        <div>
          <b>張飛</b>
          <p>{reply}</p><ReadLine text={reply}/>
          {score > 0 && <p className="sb-reward">獲得 {ITEMS.herb.name} ×{score}</p>}
          {prize && <p className="sb-reward">獲得{EQUIPS[prize].name}，可在寶物庫裝備。</p>}
          <button type="button" className="sb-btn is-primary" onClick={leave}>出發</button>
        </div>
      </div>}
    </div>

    {stage === 'quiz' && <WordPrompt key={round} pool={reviewPool} holder={holder} recent={roundRecent} speak={speak} autoVoice={save.settings?.voice !== false} modes={['choice']}
      title={`張飛的考題 ${round + 1}／${ROUNDS}`} hint="答對一題，換一包傷藥。" okText="答對了！張飛拍手叫好！" badText="答錯了……記住它，下次就會了" actionLabel="下一題" onDone={answered}/>}
  </div>;
}
