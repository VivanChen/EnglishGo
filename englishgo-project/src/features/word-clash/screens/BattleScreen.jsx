import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { FIGHTERS, STAGES, stageArt } from '../data/fighters.js';
import { INTRO_MS, METER_FULL, battleReducer, newMatch, timeLeft } from '../engine/battle.js';
import { play } from '../sound.js';
import { FighterArt, Modal, SpeakButton, Toggle } from './parts.jsx';

const KEYS = [
  { options: ['a', 's', 'd', 'f'], special: 'q', labels: ['A', 'S', 'D', 'F'], specialLabel: 'Q' },
  { options: ['j', 'k', 'l', ';'], special: 'p', labels: ['J', 'K', 'L', ';'], specialLabel: 'P' },
];
const SOLO_KEYS = ['1', '2', '3', '4'];
const POSE_MS = { attack: 380, hurt: 450, dizzy: 1000, special: 900, guard: 420, heal: 800 };
const FX_MS = { pop: 1100, spark: 420, burst: 1000 };
const SPECIAL_SOUND = { flame: 'boom', freeze: 'freeze', overcharge: 'zap', bloom: 'heal', barrier: 'wind', steal: 'shadow' };
const SELF_SPECIALS = ['overcharge', 'bloom', 'barrier'];

const clock = () => Date.now();
const sideName = (match, side) => (match.mode === '1p' ? (side === 0 ? '你' : '電腦') : `玩家${side === 0 ? '一' : '二'}`);

// ── Effects ──

function Burst({ element }) {
  if (element === 'fire') {
    return <svg viewBox="-50 -50 100 100" className="wc-burst-svg"><circle r="34" fill="#ffb02e" opacity=".55"/><circle r="22" fill="#ffe07a"/>
      {Array.from({ length: 10 }, (_, i) => <path key={i} d="M0-46 9-22H-9z" fill="#ff6a1a" transform={`rotate(${i * 36})`}/>)}</svg>;
  }
  if (element === 'ice') {
    return <svg viewBox="-50 -50 100 100" className="wc-burst-svg">{Array.from({ length: 6 }, (_, i) => <g key={i} transform={`rotate(${i * 60})`}><path d="M0-6 7-30 0-46-7-30z" fill="#d6f4ff" stroke="#5bc8f5" strokeWidth="2"/></g>)}<circle r="9" fill="#fff" stroke="#5bc8f5" strokeWidth="3"/></svg>;
  }
  if (element === 'thunder') {
    return <svg viewBox="-50 -50 100 100" className="wc-burst-svg">{[-24, 0, 24].map(x => <path key={x} d={`M${x - 6}-46 ${x + 8}-14 ${x - 2}-12 ${x + 10}36 ${x - 12}-2 ${x}-4z`} fill="#fff27a" stroke="#ffb800" strokeWidth="2.5" strokeLinejoin="round"/>)}</svg>;
  }
  if (element === 'leaf') {
    return <svg viewBox="-50 -50 100 100" className="wc-burst-svg">{Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="0" cy="-30" rx="7" ry="13" fill={i % 2 ? '#ff9ec7' : '#7ed957'} transform={`rotate(${i * 45})`}/>)}<path d="M-6 0h12M0-6v12" stroke="#fff" strokeWidth="5" strokeLinecap="round"/></svg>;
  }
  if (element === 'wind') {
    return <svg viewBox="-50 -50 100 100" className="wc-burst-svg">{[18, 30, 42].map((r, i) => <circle key={r} r={r} fill="none" stroke="#e3fbff" strokeWidth={5 - i} strokeDasharray={`${r * 2} ${r}`} transform={`rotate(${i * 50})`}/>)}</svg>;
  }
  return <svg viewBox="-50 -50 100 100" className="wc-burst-svg">{[-18, 0, 18].map(x => <path key={x} d={`M${x - 14}-40 Q${x + 4}-2 ${x + 14} 40`} fill="none" stroke="#c9a7ff" strokeWidth="7" strokeLinecap="round"/>)}{[-18, 0, 18].map(x => <path key={`d${x}`} d={`M${x - 14}-40 Q${x + 4}-2 ${x + 14} 40`} fill="none" stroke="#2a1450" strokeWidth="2.5" strokeLinecap="round"/>)}</svg>;
}

function Spark({ color }) {
  return <svg viewBox="-50 -50 100 100" className="wc-spark-svg"><path d="M0-46 9-15 40-22 17 2 38 28 6 16-6 44-10 13-42 20-18-4-36-30-6-16z" fill="#fff" stroke={color} strokeWidth="5" strokeLinejoin="round"/></svg>;
}

function Fx({ fx }) {
  if (fx.kind === 'spark') return <span className="wc-spark"><Spark color={fx.color}/></span>;
  if (fx.kind === 'burst') return <span className={`wc-burst is-${fx.element}`}><Burst element={fx.element}/></span>;
  return <span className={`wc-pop is-${fx.tone}`} style={{ '--row': fx.row || 0 }} lang="en">{fx.text}</span>;
}

// ── Pieces of the screen ──

function PlayerBar({ match, side }) {
  const player = match.players[side];
  const def = FIGHTERS[player.fighter];
  const hp = Math.max(0, (player.hp / player.maxHp) * 100);
  const name = sideName(match, side);
  return <div className={`wc-bar is-p${side + 1} ${hp <= 25 ? 'is-danger' : ''}`} style={{ '--fc': def.color }}>
    <div className="wc-bar-name"><b lang="en">{match.mode === '1p' && side === 1 ? 'CPU' : `P${side + 1}`}</b><span><span lang="en">{def.en}</span> {def.zh}</span>
      <span className="wc-pips" aria-label={`贏了 ${player.wins} 局`}>{Array.from({ length: match.roundsToWin }, (_, i) => <i key={i} className={i < player.wins ? 'is-won' : ''}/>)}</span>
    </div>
    <div className="wc-hp" role="meter" aria-label={`${name}的血量`} aria-valuemin={0} aria-valuemax={player.maxHp} aria-valuenow={player.hp}>
      <i className="wc-hp-trail" style={{ width: `${hp}%` }}/><i className="wc-hp-fill" style={{ width: `${hp}%` }}/>
      <span>{player.hp}</span>
    </div>
    <div className={`wc-meter ${player.meter >= METER_FULL ? 'is-full' : ''}`} aria-hidden="true"><i style={{ width: `${player.meter}%` }}/></div>
  </div>;
}

function Fighter({ match, side, pose, poseKey, fx, now, mirrorTint }) {
  const player = match.players[side];
  const def = FIGHTERS[player.fighter];
  const thinking = match.mode === '1p' && side === 1 && match.phase === 'fight' && !player.reveal && now >= player.frozenUntil;
  // A new key restarts the pose animation when the same move repeats.
  return <div className={`wc-fighter is-side-${side} pose-${pose} ${player.shield ? 'has-shield' : ''} ${player.boost ? 'has-boost' : ''} ${mirrorTint ? 'is-alt' : ''}`} style={{ '--fc': def.color, '--fg': def.glow }}>
    <span className="wc-ground" aria-hidden="true"/>
    <div className="wc-sprite" key={poseKey}><FighterArt id={player.fighter} size={320}/></div>
    {player.shield > 0 && <span className="wc-shield" aria-hidden="true"><b>{player.shield}</b></span>}
    {player.boost > 0 && <span className="wc-boost" lang="en">×2 · {player.boost}</span>}
    {thinking && <span className="wc-thinking" aria-hidden="true"><i/><i/><i/></span>}
    <div className="wc-fx">{fx.map(item => <Fx key={item.id} fx={item}/>)}</div>
  </div>;
}

function AnswerPanel({ match, side, now, onAnswer, onSpecial, speak, solo }) {
  const player = match.players[side];
  const def = FIGHTERS[player.fighter];
  const cpu = match.mode === '1p' && side === 1;
  const q = player.question;
  const frozen = now < player.frozenUntil;
  const live = match.phase === 'fight' && match.pausedAt == null;
  const keys = KEYS[side];
  const ready = player.meter >= METER_FULL;
  const name = sideName(match, side);
  const press = handler => ({
    // Touch screens answer on touch-down, so two players can hit at once;
    // keyboards (Enter/Space) come through as a click with no pointer.
    onPointerDown: event => { if (event.pointerType === 'mouse' && event.button !== 0) return; event.preventDefault(); handler(); },
    onClick: event => { if (event.detail === 0) handler(); },
  });
  let prompt;
  if (q && match.phase === 'fight') {
    prompt = <>
      <small>{q.dir === 'en' ? '選出中文意思' : '選出英文單字'}</small>
      <strong lang={q.dir === 'en' ? 'en' : 'zh-Hant'} className={q.prompt.length > 10 ? 'is-long' : ''}>{q.prompt}</strong>
      {solo && !cpu && q.dir === 'en' && <SpeakButton word={q.w} speak={speak}/>}
    </>;
  } else {
    prompt = <strong className="is-wait">{match.phase === 'intro' ? '準備…' : match.phase === 'fight' ? '' : '休息一下'}</strong>;
  }
  return <section className={`wc-panel is-p${side + 1} ${cpu ? 'is-cpu' : ''} ${frozen ? 'is-frozen' : ''} ${ready ? 'is-ready' : ''}`} style={{ '--fc': def.color }} aria-label={`${name}的答題區`}>
    <header>
      <b lang="en">{cpu ? 'CPU' : `P${side + 1}`}</b><span>{cpu ? `電腦 · ${def.zh}` : `${name} · ${def.zh}`}</span>
      {player.combo >= 2 && <em lang="en" key={player.combo}>{player.combo} COMBO</em>}
    </header>
    <div className="wc-prompt">{prompt}</div>
    <div className="wc-options">
      {(q && match.phase === 'fight' ? q.options : Array.from({ length: 4 }, () => null)).map((option, index) => {
        let state = '';
        if (option && player.reveal) state = index === q.answer ? 'is-right' : index === player.reveal.pick ? 'is-wrong' : 'is-dim';
        return <button type="button" key={option ? `${q.w}-${index}` : index} className={`wc-option ${state}`} disabled={!option || cpu || !live || !!player.reveal || frozen}
          lang={option && q.dir === 'zh' ? 'en' : undefined} {...press(() => onAnswer(side, index))}>
          {!cpu && <kbd aria-hidden="true">{solo ? SOLO_KEYS[index] : keys.labels[index]}</kbd>}
          <span>{option?.label || '　'}</span>
        </button>;
      })}
    </div>
    <button type="button" className="wc-special" disabled={cpu || !ready || !live || frozen} style={{ '--meter': `${player.meter}%` }} {...press(() => onSpecial(side))}
      aria-label={`必殺技：${def.special.zh}${ready ? '，可以使用' : `，能量 ${Math.round(player.meter)}%`}`}>
      <i className="wc-special-fill" aria-hidden="true"/>
      <b>{ready ? '必殺技！' : '必殺技'}</b><span>{def.special.zh}</span>
      {!cpu && <kbd aria-hidden="true">{solo ? 'Space' : keys.specialLabel}</kbd>}
    </button>
    {frozen && <div className="wc-ice" aria-live="polite"><b>冰封中！</b><small>{Math.ceil((player.frozenUntil - now) / 1000)}</small></div>}
  </section>;
}

function CutIn({ cut }) {
  const def = FIGHTERS[cut.fighter];
  return <div className={`wc-cutin is-side-${cut.side}`} style={{ '--fc': def.color, '--fg': def.glow }} aria-hidden="true">
    <FighterArt id={cut.fighter} size={220} className={cut.side === 1 ? 'is-mirrored' : ''}/>
    <div><small lang="en">SPECIAL</small><strong lang="en">{def.special.en}</strong><span>{def.special.zh}</span></div>
  </div>;
}

function Banner({ match, now }) {
  let text = null, sub = null, tone = '';
  if (match.phase === 'intro') {
    const t = now - match.phaseAt;
    const final = match.roundsToWin > 1 && match.players.every(p => p.wins === match.roundsToWin - 1);
    if (t < 1100) { text = final ? 'FINAL ROUND' : `ROUND ${match.round}`; tone = 'is-round'; }
    else if (t < INTRO_MS - 700) { text = 'READY'; tone = 'is-ready'; }
    else { text = 'FIGHT!'; tone = 'is-fight'; }
  } else if (match.phase === 'fight' && now - match.phaseAt < 500) {
    text = 'FIGHT!'; tone = 'is-fight is-leaving';
  } else if (match.phase === 'roundEnd' || match.phase === 'matchEnd') {
    const last = match.roundResults.at(-1);
    text = last?.reason === 'ko' ? 'K.O.!' : 'TIME!';
    tone = 'is-ko';
    sub = last?.winner == null ? '平手！' : `${sideName(match, last.winner)}拿下這一局`;
  }
  if (!text) return null;
  return <div className={`wc-banner ${tone}`} role="status" key={text}><strong lang="en">{text}</strong>{sub && <span>{sub}</span>}</div>;
}

// ── The battle ──

export default function BattleScreen({ config, pool, settings, onSetting, speak, onFinish, onQuit }) {
  const [match, dispatch] = useReducer(battleReducer, null, () => newMatch({ ...config, pool, now: clock() }));
  const [now, setNow] = useState(clock);
  const [poses, setPoses] = useState([{ type: 'idle', at: 0, key: 0 }, { type: 'idle', at: 0, key: 0 }]);
  const [fx, setFx] = useState([]);
  const [cut, setCut] = useState(null);
  const [shake, setShake] = useState(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const seen = useRef(0);
  const fxId = useRef(0);
  const finished = useRef(false);
  const lastTick = useRef(null);
  const matchRef = useRef(match);
  matchRef.current = match;
  const solo = match.mode === '1p';
  const paused = match.pausedAt != null;

  // The game clock: ten beats a second drive the timers and the computer.
  useEffect(() => {
    play('round');
    const id = setInterval(() => { const t = clock(); setNow(t); dispatch({ type: 'TICK', now: t }); }, 100);
    return () => clearInterval(id);
  }, []);

  const pose = useCallback((side, type) => setPoses(list => list.map((item, i) => (i === side ? { type, at: clock(), key: item.key + 1 } : item))), []);
  const addFx = useCallback((side, items) => {
    const at = clock();
    setFx(list => [...list.filter(item => at - item.at < FX_MS[item.kind]), ...items.map(item => ({ ...item, side, at, id: ++fxId.current }))]);
  }, []);

  // Turn new match events into poses, pop-ups and sounds.
  useEffect(() => {
    const fresh = match.events.filter(event => event.id > seen.current);
    if (!fresh.length) return;
    seen.current = fresh.at(-1).id;
    for (const event of fresh) {
      const side = event.side;
      const foe = side == null ? null : 1 - side;
      const attacker = side == null ? null : FIGHTERS[match.players[side].fighter];
      if (event.type === 'fight') play('fight');
      else if (event.type === 'round') play('round');
      else if (event.type === 'hit') {
        pose(side, event.special ? 'special' : 'attack');
        pose(foe, 'hurt');
        const pops = [{ kind: 'pop', text: `-${event.dmg}`, tone: event.special || event.dmg >= 20 ? 'big' : 'dmg' }];
        if (event.quick) pops.push({ kind: 'pop', text: 'QUICK!', tone: 'quick', row: 1 });
        if (event.combo >= 2) pops.push({ kind: 'pop', text: `${event.combo} COMBO`, tone: 'combo', row: event.quick ? 2 : 1 });
        addFx(foe, [{ kind: 'spark', color: attacker.color }, ...pops]);
        if (!event.special) play(event.quick ? 'quick' : 'hit');
        if (event.combo >= 3 && event.combo % 3 === 0) play('combo');
        if (event.dmg >= 20 || event.special) setShake(event.id);
        if (solo && side === 0 && settings.voice && event.w) speak?.(event.w, 'en-US', 0.9);
      } else if (event.type === 'block') {
        pose(foe, 'guard');
        pose(side, 'attack');
        addFx(foe, [{ kind: 'pop', text: 'BLOCK!', tone: 'block' }]);
        play('block');
      } else if (event.type === 'miss') {
        pose(side, 'dizzy');
        addFx(side, [{ kind: 'pop', text: 'MISS', tone: 'miss' }]);
        play('miss');
      } else if (event.type === 'ready') {
        addFx(side, [{ kind: 'pop', text: 'SPECIAL READY', tone: 'ready', row: 2 }]);
        play('ready');
      } else if (event.type === 'special') {
        const target = SELF_SPECIALS.includes(event.special) ? side : foe;
        setCut({ side, fighter: match.players[side].fighter, key: event.id, at: clock() });
        pose(side, 'special');
        addFx(target, [{ kind: 'burst', element: attacker.element }]);
        if (event.special === 'overcharge') addFx(side, [{ kind: 'pop', text: 'POWER ×2', tone: 'quick', row: 1 }]);
        if (event.special === 'barrier') addFx(side, [{ kind: 'pop', text: 'BARRIER', tone: 'block', row: 1 }]);
        if (event.special === 'steal' && event.stolen) addFx(side, [{ kind: 'pop', text: `+${event.stolen} SP`, tone: 'ready', row: 1 }]);
        play('special');
        play(SPECIAL_SOUND[event.special]);
      } else if (event.type === 'heal') {
        pose(side, 'heal');
        addFx(side, [{ kind: 'pop', text: `+${event.amount}`, tone: 'heal' }]);
      } else if (event.type === 'roundEnd') {
        play(event.reason === 'ko' ? 'ko' : 'time');
        if (event.reason === 'ko') setShake(event.id);
      }
    }
  }, [match.events, match.players, addFx, pose, solo, settings.voice, speak]);

  // Countdown beeps in the last five seconds.
  const left = timeLeft(match, now);
  useEffect(() => {
    if (match.phase !== 'fight' || paused || left > 5 || left === lastTick.current) return;
    lastTick.current = left;
    if (left > 0) play('tick');
  }, [left, match.phase, paused]);

  useEffect(() => {
    if (match.phase !== 'matchEnd' || finished.current) return undefined;
    finished.current = true;
    const id = setTimeout(() => onFinish(matchRef.current), 700);
    return () => clearTimeout(id);
  }, [match.phase, onFinish]);

  const onAnswer = useCallback((side, index) => dispatch({ type: 'ANSWER', side, index, now: clock() }), []);
  const onSpecial = useCallback((side) => dispatch({ type: 'SPECIAL', side, now: clock() }), []);
  const pause = useCallback(() => dispatch({ type: 'PAUSE', now: clock() }), []);
  const resume = () => { setConfirmQuit(false); dispatch({ type: 'RESUME', now: clock() }); };

  // Keyboard: player one on A S D F / Q, player two on J K L ; / P.
  // Alone against the computer, 1-4 and Space work too.
  useEffect(() => {
    const onKey = event => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target?.closest?.('input, textarea, select')) return;
      const key = event.key.toLowerCase();
      if (key === 'escape') { event.preventDefault(); if (matchRef.current.pausedAt == null) pause(); return; }
      if (matchRef.current.pausedAt != null) return;
      const sides = matchRef.current.mode === '1p' ? [0] : [0, 1];
      for (const side of sides) {
        const index = KEYS[side].options.indexOf(key);
        if (index >= 0) { event.preventDefault(); onAnswer(side, index); return; }
        if (key === KEYS[side].special) { event.preventDefault(); onSpecial(side); return; }
      }
      if (matchRef.current.mode === '1p') {
        const index = SOLO_KEYS.indexOf(key);
        if (index >= 0) { event.preventDefault(); onAnswer(0, index); return; }
        if (key === ' ') { event.preventDefault(); onSpecial(0); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAnswer, onSpecial, pause]);

  // Switching away from the tab pauses the fight.
  useEffect(() => {
    const onHide = () => { if (document.hidden && matchRef.current.phase !== 'matchEnd') pause(); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [pause]);

  const poseFor = side => {
    const player = match.players[side];
    if (match.phase === 'roundEnd' || match.phase === 'matchEnd') {
      const last = match.roundResults.at(-1);
      if (last?.winner === side) return 'win';
      if (last?.winner === 1 - side) return last.reason === 'ko' ? 'ko' : 'tired';
      return 'tired';
    }
    const current = poses[side];
    if (now - current.at < (POSE_MS[current.type] || 0)) return current.type;
    if (now < player.frozenUntil) return 'frozen';
    return 'idle';
  };
  const liveFx = fx.filter(item => now - item.at < FX_MS[item.kind]);
  const sameFighter = match.players[0].fighter === match.players[1].fighter;
  const showCut = cut && now - cut.at < 1100;

  return <section className={`wc-battle is-${match.mode}`} aria-label="對戰">
    <div className={`wc-arena ${shake && match.events.some(event => event.id === shake && now - event.at < 450) ? 'is-shaking' : ''}`} style={{ backgroundImage: `url(${stageArt(match.stage)})` }}>
      <div className="wc-hud">
        <PlayerBar match={match} side={0}/>
        <div className={`wc-clock ${left <= 10 && match.phase === 'fight' ? 'is-low' : ''}`} role="timer" aria-label={`剩下 ${left} 秒`}>
          <b>{left}</b><small lang="en">ROUND {match.round}</small>
        </div>
        <PlayerBar match={match} side={1}/>
      </div>
      <div className="wc-floor">
        {[0, 1].map(side => <Fighter key={side} match={match} side={side} pose={poseFor(side)} poseKey={poses[side].key} now={now} mirrorTint={side === 1 && sameFighter} fx={liveFx.filter(item => item.side === side)}/>)}
      </div>
      <span className="wc-stage-name">{STAGES[match.stage]?.zh}</span>
      {showCut && <CutIn key={cut.key} cut={cut}/>}
      <Banner match={match} now={now}/>
      <button type="button" className="wc-pause" onClick={pause} aria-label="暫停">❚❚</button>
    </div>
    {[0, 1].map(side => <AnswerPanel key={side} match={match} side={side} now={now} onAnswer={onAnswer} onSpecial={onSpecial} speak={speak} solo={solo}/>)}
    {paused && match.phase !== 'matchEnd' && <Modal title="暫停中" kicker="PAUSED" onClose={resume}>
      <div className="wc-settings">
        <Toggle label="音效" hint="出拳、必殺技和倒數的聲音" checked={settings.sfx} onChange={value => onSetting('sfx', value)}/>
        {solo && <Toggle label="唸出單字" hint="答對時唸出英文單字" checked={settings.voice} onChange={value => onSetting('voice', value)}/>}
      </div>
      <div className="wc-modal-actions">
        <button type="button" className="wc-btn is-primary" autoFocus onClick={resume}>繼續對戰</button>
        {!confirmQuit
          ? <button type="button" className="wc-btn" onClick={() => setConfirmQuit(true)}>離開對戰</button>
          : <button type="button" className="wc-btn is-danger" onClick={onQuit}>確定離開？這場不會計分</button>}
      </div>
    </Modal>}
  </section>;
}
