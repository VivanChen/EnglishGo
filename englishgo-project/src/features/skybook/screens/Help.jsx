import { useState } from 'react';
import { CLASSES, TERRAIN, TRAITS } from '../data/classes.js';
import { SPELLS } from '../data/spells.js';
import { AWAKENINGS, PROMOTIONS, PROMOTION_LEVELS, gainText, hasOwnLine } from '../data/progression.js';
import { UNITS } from '../data/units.js';
import { weaponLine, weaponOf } from '../data/weapons.js';
import { CLASS_GEAR, GEAR_KINDS, MAX_GEAR_LEVEL } from '../data/gear.js';
import { GRADE_NAMES, MOMENTUM, MOMENTUM_MAX, TACTICS, TACTIC_LEVELS } from '../data/tactics.js';
import { FLANK, FLANK_MAX, MAX_LEVEL } from '../engine/combat.js';
import { rangeText } from './common.jsx';

// Named heroes who follow promotion lines of their own.
const NAMED = Object.keys(UNITS).filter(hasOwnLine);

export const KIND = { foot: '步', horse: '騎', bow: '弓', mage: '策', civ: '民' };
const SHOWN = ['lord', 'infantry', 'cavalry', 'archer', 'horsebow', 'sage', 'taoist', 'brute', 'peasant', 'civilian'];
const TOPICS = ['兵種', '策略', '戰法', '地形', '養成', '操作'];

function ClassGuide() {
  const [id, setId] = useState('infantry');
  const cls = CLASSES[id];
  const trait = TRAITS[cls.trait];
  const [min, max] = cls.range;
  const radius = Math.max(max, 2), size = 2 * radius + 1;
  return <section>
    <div className="sb-guide-choices" role="group" aria-label="選擇兵種">{SHOWN.map(key =>
      <button type="button" key={key} aria-pressed={key === id} onClick={() => setId(key)}>{CLASSES[key].name}</button>)}</div>
    <article className="sb-class-entry">
      <div className="sb-class-profile">
        <div className="sb-range-diagram" role="img" aria-label={max ? `平地攻擊距離 ${rangeText(cls.range)}` : '無法攻擊'} style={{ '--grid-size': size }}>
          {Array.from({ length: size * size }, (_, i) => {
            const d = Math.abs(i % size - radius) + Math.abs(Math.floor(i / size) - radius);
            return <i key={i} className={!d ? 'is-origin' : d >= min && d <= max ? 'is-in-range' : ''}>{!d && KIND[cls.kind]}</i>;
          })}
        </div>
        <div><h4>{cls.name} <small lang="en">{cls.en}</small></h4>
          <p><b>移動 {cls.mov}　{max ? `射程 ${rangeText(cls.range)}` : '無法攻擊'}</b></p><p>{cls.blurb}</p></div>
      </div>
      {trait && <p><strong>{trait.name}</strong>　{trait.text}</p>}
      {PROMOTIONS[id] && <p><strong>進階</strong>　{PROMOTIONS[id].map((tier, i) => `Lv ${PROMOTION_LEVELS[i]} ${tier.name}`).join(' → ')}</p>}
      {NAMED.filter(hero => UNITS[hero].cls === id).map(hero => <p key={hero}><strong>{UNITS[hero].name}專屬</strong>　{
        UNITS[hero].promotions.map((tier, i) => `Lv ${PROMOTION_LEVELS[i]} ${tier.name}`).join(' → ')}</p>)}
      {id === 'sage' && <p><strong>劇情進階</strong>　{AWAKENINGS.map(stage => stage.name).join(' → ')}</p>}
      {cls.kind !== 'civ' && <p><strong>每級基礎成長</strong>　兵力 +{cls.grow.hp}、攻擊 +{cls.grow.atk}、防禦 +{cls.grow.def}、策略力 +{cls.grow.int}</p>}
    </article>
  </section>;
}

// The rules in one place: class triangle, classes, terrain and controls.
export default function Help({ onClose }) {
  const [topic, setTopic] = useState('兵種');
  return <div className="sb-modal" role="dialog" aria-label="兵法要略" onClick={onClose}>
    <div className="sb-sheet sb-help" onClick={event => event.stopPropagation()}>
      <header><h3>兵法要略</h3><button type="button" className="sb-close" onClick={onClose} aria-label="關閉">✕</button></header>
      <nav className="sb-guide-topics" aria-label="兵法章節">{TOPICS.map(name =>
        <button type="button" key={name} aria-pressed={name === topic} onClick={() => setTopic(name)}>{name}</button>)}</nav>

      {topic === '兵種' && <><ClassGuide/><section className="sb-help-triangle">
        <svg viewBox="0 0 240 190" aria-hidden="true">
          <defs><marker id="sbArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#b8322a"/></marker></defs>
          <path d="M108 44 52 136M74 152H166M188 136 132 44" stroke="#b8322a" strokeWidth="3.5" fill="none" markerEnd="url(#sbArrow)"/>
          {[[120, 30, '騎'], [40, 152, '步'], [200, 152, '弓']].map(([x, y, t]) => <g key={t}><circle cx={x} cy={y} r="24" fill="#2b2118" stroke="#e2b04a" strokeWidth="3"/><text x={x} y={y + 8} textAnchor="middle" fontSize="22" fontWeight="900" fill="#f2e6c9">{t}</text></g>)}
        </svg>
        <div>
          <h4>兵種相剋</h4>
          <p><b>騎兵</b>衝垮<b>步兵</b>，<b>步兵</b>逼近<b>弓兵</b>，<b>弓兵</b>射穿<b>騎兵</b>。</p>
          <p>打得過的對象：傷害 ×1.25；被剋：×0.8。攻擊前，預測框會用 ▲▼ 告訴你。</p>
          <p>被攻擊而沒倒下的一方會<b>反擊</b>（七成力道）。弓兵被貼身時無法反擊；道士反擊不用符咒，只能還手貼身的敵人。我軍反擊願降的流民時會手下留情，不會打倒他們。</p>
        </div>
      </section></>}

      {topic === '養成' && <section>
        <h4>角色養成</h4>
        <p>武力影響攻擊，統率影響防禦，智力影響策略力。策略力越高，烈火與回春越強，受到的策略傷害也越少。</p>
        <p>武力相同時，騎兵的攻擊比步兵成長快。統率相同時，步兵的防禦成長更快。兵力成長由兵種決定。</p>
        <p>能力值 80 時採用兵種圖鑑的基礎成長，100 時多兩成。每 100 經驗升一級，最高 Lv {MAX_LEVEL}，小數會累積到後續等級。點選戰場上的角色，或到營中查看個人成長。</p>
        <p>章節之間的操練會讓部隊直接升級，而且加在你已經練出來的等級上，戰鬥中多拿的經驗不會白費。</p>
        <p>一般作戰部隊在 {PROMOTION_LEVELS.join('、')} 級自動進階，共 {PROMOTION_LEVELS.length} 階，當級獲得兵種加成。每進階一次，之後每級的攻擊、防禦和策略力成長再快一成。百姓與流民保留原兵種。</p>
        <p>等級越高，攻擊越能穿透防禦：雙方平均過了 Lv 15 以後，每高一級，防禦就少擋一點，所以高等級的仗不會越打越久。</p>
        <p>主角由天書引領進階。{AWAKENINGS.map(reward => `${reward.event}後成為${reward.name}，永久增加${reward.gain}點${reward.label}。`).join('')}</p>
        <h4>武器與防具</h4>
        <p>每名部隊可以帶一件武器、一件防具和一件寶物，在出陣準備、營地的「部隊整備」裡更換。武器加攻擊（軍師的扇、杖加策略力），防具加防禦。</p>
        <p>裝備越用越強：武器每出手一次、防具每挨打一次都會累積經驗，每升一級主要數值 +1，最高 Lv{MAX_GEAR_LEVEL}。每人都有自己的制式裝備；每名黃巾將領都帶著自己的兵器或鎧甲，擊倒他就能繳獲；打贏某些戰役也會得到軍械，這些都能分給適合的部隊。用不上的可以「熔鑄」，化成別件武器或防具的經驗。</p>
        <ul className="sb-help-named">{Object.entries(CLASS_GEAR).filter(([cls]) => SHOWN.includes(cls)).map(([cls, kinds]) => <li key={cls}>
          <b>{CLASSES[cls].name}</b><span>武器：{kinds.weapon.map(kind => GEAR_KINDS[kind].name).join('、')}・防具：{kinds.armor.map(kind => GEAR_KINDS[kind].name).join('、')}</span>
        </li>)}</ul>
        <h4>名將專屬</h4>
        <p>劉備、關羽、張飛和簡雍不走一般兵種的進階，而是各有專屬路線，每次進階得到的加成比一般部隊多。三兄弟出征大興山前各自打造了專屬武器，裝在武器欄、只有本人能用，也會越用越強，黃巾將領的兵器都比不上；而且會跟著主人成長，等級至少和主人的制式裝備一樣。曹操、孫堅、董卓等名將也帶著自己的兵器與鎧甲上陣。</p>
        <ul className="sb-help-named">{NAMED.map(hero => <li key={hero}>
          <b>{UNITS[hero].name}</b>
          <span>{UNITS[hero].promotions.map((tier, i) => `Lv ${PROMOTION_LEVELS[i]} ${tier.name}（${gainText(tier.gains)}）`).join(' → ')}</span>
          {weaponOf(hero) && <span>{weaponLine(weaponOf(hero))}</span>}
        </li>)}</ul>
      </section>}

      {topic === '策略' && <section>
        <h4>天書策略</h4>
        <div className="sb-help-spells">{Object.entries(SPELLS).map(([id, spell]) => <article key={id}><b>{spell.name} <small lang="en">{spell.en}</small></b>
          <strong>天書 {spell.cost}</strong><p>{spell.target === 'fallen' ? '撤退的武將' : `${spell.target === 'ally' ? '友軍' : '敵軍'} · ${rangeText(spell.range)}`} · Lv {spell.learn} 習得{spell.tier ? '・高階' : ''}</p><p>{spell.text}</p></article>)}</div>
        <p className="sb-muted">施展前要唸出一個英文單字：選對意思 ×1.0，「全力詠唱」拼出單字 ×1.4，答錯 ×0.5。</p>
        <p className="sb-muted">Lv 20、30、40 開啟的高階策略，天書會從你的單字裡挑出比較長、比較難的字——越高階越難，「全力詠唱」最長要拼 10 個字母。</p>
      </section>}

      {topic === '戰法' && <section>
        <h4>氣勢與戰法</h4>
        <p>關羽、張飛、劉備和軍師各有一招<b>戰法</b>。每人有一條「氣勢」：開戰時 {MOMENTUM.start}，主動攻擊 +{MOMENTUM.strike}、擊退敵人再 +{MOMENTUM.kill}、挨打 +{MOMENTUM.struck}、施展天書策略 +{MOMENTUM.cast}、單挑獲勝 +{MOMENTUM.duel}，每個我方回合開始再 +{MOMENTUM.turn}。</p>
        <p>氣勢到 {MOMENTUM_MAX}，頭上會亮起「戰」字。選他行動時，指令裡的戰法就能發動，發動後氣勢歸零。</p>
        <p>戰法會跟著等級變強：Lv {TACTIC_LEVELS.join('、')} 各升一段（{GRADE_NAMES.slice(1).join(' → ')}），之前的強化都會保留。</p>
        <div className="sb-help-spells">{Object.values(TACTICS).map(tactic => <article key={tactic.name}><b>{tactic.name} <small lang="en">{tactic.en}</small></b>
          <strong>{tactic.owner === 'hero' ? '軍師' : UNITS[tactic.owner].name}</strong><p>{tactic.text}</p>
          <ul className="sb-help-grades">{tactic.grades.map((grade, i) => <li key={grade.note}><b>Lv {TACTIC_LEVELS[i]} {GRADE_NAMES[i + 1]}</b>{grade.note}</li>)}</ul></article>)}</div>
        <h4>圍攻</h4>
        <p>主動攻擊時，目標身旁每多一名我方部隊，傷害 +{Math.round(FLANK * 100)}%（最多 +{Math.round(FLANK * FLANK_MAX * 100)}%）。反擊不算。敵人也會圍攻，別讓軍師被包圍！</p>
        <p className="sb-muted">小技巧：讓張飛衝進敵陣大吼，把敵人引到他身上；關羽趁敵人擠在一起時橫掃；劉備等大家都行動完，再激勵關羽多砍一輪。</p>
      </section>}

      {topic === '地形' && <section>
        <h4>地形</h4>
        <table className="sb-help-terrain"><thead><tr><th>地形</th><th>步兵移動</th><th>騎兵移動</th><th>防禦</th><th>說明</th></tr></thead>
          <tbody>{Object.entries(TERRAIN).map(([id, t]) => {
            return <tr key={id}><td><i className={`sb-swatch t-${id}`}/>{t.name}</td><td>{t.cost.foot ?? '✕'}</td><td>{t.cost.horse ?? '✕'}</td><td>{t.def ? `${t.def > 0 ? '+' : ''}${Math.round(t.def * 100)}%` : '—'}</td>
              <td>{[t.heal && `回合開始恢復 ${Math.round(t.heal * 100)}%`, t.high && '弓兵射程 +1', t.fire > 1 && '怕火', t.burn && '火攻時會延燒',
                t.cost.foot == null && (t.cost.climb != null ? `只有先登部隊能攀爬（移動 ${t.cost.climb}）` : '無法通行'), id === 'shut' && '要有人從城頭打開',
                id === 'blaze' && '燒完變成焦土', id === 'wagon' && '敵軍會來搶，搶完只剩道路'].filter(Boolean).join('・')}</td></tr>;
          })}</tbody></table>
      </section>}

      {topic === '操作' && <section>
        <h4>操作</h4>
        <ul className="sb-help-list">
          <li>從棋盤或「我軍部隊」選人。點藍格移動，或選「原地行動」。外圈橘色斜紋表示移動後能打到的格子；直接點那裡的敵人，部隊會自己找個好位置走過去，跳出攻擊預測。不滿意就按「重選位置」。</li>
          <li>切換「原地攻擊」或策略名稱能查看實際射程。點棋盤上的目標或從名單選人，查看預測後再確認。</li>
          <li>點敵軍可查看守備位置與射程。「敵軍範圍」顯示敵軍出動後的潛在威脅。</li>
          <li>可滑動地圖。點空地查看移動消耗、地形加成與已開啟的敵軍威脅。</li>
          <li>下達指令前可用「重選位置」退回起點。Esc 可逐步返回。</li>
          <li>「天命」可以悔棋，回到上一個行動之前（次數依難度而定）。</li>
          <li>存檔：戰場上方的「☰」→「存檔」，在我軍回合隨時都能存；劇情、營地和出陣準備也有「存檔」。共有 5 格，在標題畫面按「讀取進度」就能讀回來。每次行動後還會自動記錄，按「繼續征途」就能接著玩。</li>
          <li>頭上有「主」「師」標記的劉備和主角撤退就會敗北。主角每場第一次受到致命傷時，天書會護主一次，留下 1 點兵力。</li>
          <li>評價只計算我軍武將的撤退；友軍（綠色）由電腦指揮，他們撤退不扣評價。</li>
          <li>劉備站在旁邊的部隊，每回合恢復 10% 兵力；村莊與營寨也能療傷。</li>
          <li>頭上有綠色「友」字或綠旗的是「友軍」，例如鄒靖、盧植撥來的官軍弩手、曹操、董卓、孫堅和要撤離的百姓。他們聽自己將領的號令：我軍按下「結束回合」後，先輪到「友軍行動」由電腦指揮，接著才是敵軍。點友軍可以查看狀態，但不能下令。友軍輪到單挑時，由你替他應戰。</li>
          <li>友軍愛惜兵力：只往不會被打掉太多兵力的地方出手，兵力不到一半又無處安全時會退回我軍身邊。但看到附近敵軍陷入「混亂」（伏兵、火攻、潰逃），他們會趁亂反攻，優先打混亂的敵兵。曲陽的官軍也帶著狗血，走得到法壇時會去潑。</li>
          <li>逃跑中的敵軍會往發紅光的「退路」跑，走到那裡就離開戰場；他們無心戀戰，陷入「混亂」。若把每一條退路都堵死，他們會陷入「死戰」（頭上「死」），攻擊 +25%。</li>
        </ul>
      </section>}
    </div>
  </div>;
}
