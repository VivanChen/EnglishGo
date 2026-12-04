import { CLASSES, TERRAIN, TRAITS } from '../data/classes.js';
import { SPELLS } from '../data/spells.js';

export const KIND = { foot: '步', horse: '騎', bow: '弓', mage: '策', civ: '民' };
const SHOWN = ['lord', 'infantry', 'cavalry', 'archer', 'sage', 'taoist', 'brute', 'peasant', 'civilian'];
const TERRAIN_SHOWN = ['plain', 'forest', 'hill', 'mountain', 'village', 'camp', 'ford', 'river', 'bigtree'];

// The rules in one place: class triangle, classes, terrain and controls.
export default function Help({ onClose }) {
  return <div className="sb-modal" role="dialog" aria-label="兵法要略" onClick={onClose}>
    <div className="sb-sheet sb-help" onClick={event => event.stopPropagation()}>
      <header><small>兵法要略</small><h3>兵種與地形</h3><button type="button" className="sb-close" onClick={onClose} aria-label="關閉">✕</button></header>

      <section className="sb-help-triangle">
        <svg viewBox="0 0 240 190" aria-hidden="true">
          <defs><marker id="sbArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#b8322a"/></marker></defs>
          <path d="M108 44 52 136M74 152H166M188 136 132 44" stroke="#b8322a" strokeWidth="3.5" fill="none" markerEnd="url(#sbArrow)"/>
          {[[120, 30, '騎'], [40, 152, '步'], [200, 152, '弓']].map(([x, y, t]) => <g key={t}><circle cx={x} cy={y} r="24" fill="#2b2118" stroke="#e2b04a" strokeWidth="3"/><text x={x} y={y + 8} textAnchor="middle" fontSize="22" fontWeight="900" fill="#f2e6c9">{t}</text></g>)}
        </svg>
        <div>
          <h4>兵種相剋</h4>
          <p><b>騎兵</b>衝垮<b>步兵</b>，<b>步兵</b>逼近<b>弓兵</b>，<b>弓兵</b>射穿<b>騎兵</b>。</p>
          <p>打得過的對象：傷害 ×1.25；被剋：×0.8。攻擊前，預測框會用 ▲▼ 告訴你。</p>
          <p>被攻擊而沒倒下的一方會<b>反擊</b>（七成力道）。弓兵被貼身時無法反擊。</p>
        </div>
      </section>

      <section>
        <h4>兵種</h4>
        <div className="sb-help-classes">{SHOWN.map(id => {
          const cls = CLASSES[id];
          return <article key={id}>
            <span className={`sb-kind k-${cls.kind}`}>{KIND[cls.kind]}</span>
            <div><b>{cls.name}</b> <small lang="en">{cls.en}</small>
              <p>{cls.blurb}</p>
              <small>移動 {cls.mov}・射程 {cls.range[0] === cls.range[1] ? cls.range[0] : `${cls.range[0]}–${cls.range[1]}`}{cls.trait && TRAITS[cls.trait] ? `・${TRAITS[cls.trait].name}：${TRAITS[cls.trait].text}` : ''}</small>
            </div>
          </article>;
        })}</div>
      </section>

      <section>
        <h4>天書策略</h4>
        <div className="sb-help-spells">{Object.entries(SPELLS).map(([id, spell]) => <p key={id}><b>{spell.name}</b> <small lang="en">{spell.en}</small>　{spell.text}（天書值 {spell.cost}，Lv {spell.learn} 習得）</p>)}</div>
        <p className="sb-muted">施展前要唸出一個英文單字：選對意思 ×1.0，「全力詠唱」拼出單字 ×1.4，答錯 ×0.5。</p>
      </section>

      <section>
        <h4>地形</h4>
        <table className="sb-help-terrain"><thead><tr><th>地形</th><th>步兵移動</th><th>騎兵移動</th><th>防禦</th><th>說明</th></tr></thead>
          <tbody>{TERRAIN_SHOWN.map(id => {
            const t = TERRAIN[id];
            return <tr key={id}><td><i className={`sb-swatch t-${id}`}/>{t.name}</td><td>{t.cost.foot ?? '✕'}</td><td>{t.cost.horse ?? '✕'}</td><td>{t.def ? `${t.def > 0 ? '+' : ''}${Math.round(t.def * 100)}%` : '—'}</td>
              <td>{[t.heal && `回合開始恢復 ${Math.round(t.heal * 100)}%`, t.high && '弓兵射程 +1', t.fire > 1 && '怕火', id === 'river' && '無法通行'].filter(Boolean).join('・')}</td></tr>;
          })}</tbody></table>
      </section>

      <section>
        <h4>操作</h4>
        <ul className="sb-help-list">
          <li>點我軍單位 → 點藍色格子移動 → 從選單選擇行動。</li>
          <li>點敵軍單位可以看它的移動與攻擊範圍；「敵軍範圍」會標出所有敵人下回合打得到的地方。</li>
          <li>移動後還沒行動前，點空白處或按 Esc 可以取消移動。</li>
          <li>「天命」可以悔棋，回到上一個行動之前（次數依難度而定）。</li>
          <li>劉備站在旁邊的友軍，每回合恢復 10% 兵力；村莊與營寨也能療傷。</li>
        </ul>
      </section>
    </div>
  </div>;
}
