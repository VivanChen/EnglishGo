import { useEffect, useMemo, useRef, useState } from 'react';
import { CLASSES } from '../data/classes.js';
import { artOf, isOfficer, lineFor } from '../data/battleArts.js';
import { play } from '../sound.js';
import { IMG, Portrait, bannerOf, portraitOf, spriteOf, unitName } from './common.jsx';

// The battle scene: a whole exchange (blow, second cut, counter) played out
// side on, our side on the right and the enemy's on the left, over a backdrop
// of the ground the blow lands on. Famous generals open with a portrait
// cut-in and strike with their own art (data/battleArts.js); the rank and
// file come on as a squad of three, and lose figures as they lose troops.
// A sworn brother's support blow (`helpers`) brings him on in the striker's
// place for his own beat, as in the old mecha tactics games.
// Tap anywhere, the button, Esc, Enter or Space skips the rest.

// How long each step takes at normal speed (ms).
export const CUE_MS = {
  enter: 420, cutin: 950, call: 480, dash: 300,
  strike: 430, strikeArt: 720, hit: 120, react: 320, reactTalk: 560, down: 950, back: 240, end: 260,
};

// Splits a blow's damage into `hits` parts that add up to it.
export function splitDamage(dmg, hits) {
  if (hits <= 1 || dmg < hits) return [dmg];
  const base = Math.floor(dmg / hits);
  return Array.from({ length: hits }, (_, i) => (i === hits - 1 ? dmg - base * (hits - 1) : base));
}

// The steps of the scene, each with the troops both sides show by then.
export function buildTimeline({ beats, left, right, helpers = [], cutins = [], seed = 0 }) {
  const cast = [left, right, ...helpers];
  const byUid = uid => cast.find(unit => unit.uid === uid);
  const sideOf = unit => (unit === left || (unit !== right && unit.side === left.side) ? 'left' : 'right');
  const hp = Object.fromEntries(cast.map(unit => [unit.uid, unit.hp]));
  const steps = [{ cue: 'enter', ms: CUE_MS.enter, beat: 0, hp: { ...hp } }];
  beats.forEach((fx, beat) => {
    const actor = byUid(fx.uid) || right;
    const target = byUid(fx.target) || (actor === left ? right : left);
    const art = artOf(actor);
    const officer = isOfficer(actor);
    const kind = fx.support ? 'support' : fx.counter ? 'counter' : fx.crit ? 'crit' : 'cry';
    const said = fx.follow ? null : lineFor(actor, kind, seed + beat);
    const before = hp[target.uid];
    hp[target.uid] = Math.max(0, before - fx.dmg);
    const killed = hp[target.uid] <= 0;
    const hurt = !killed && !fx.spared ? lineFor(target, 'hurt', seed + beat + 1) : null;
    const base = { beat, actor: actor.uid, target: target.uid, from: sideOf(actor), art, crit: Boolean(fx.crit), helper: helpers.includes(actor) };
    if (cutins[beat]) steps.push({ ...base, cue: 'cutin', ms: CUE_MS.cutin, hp: { ...hp, [target.uid]: before }, line: said });
    steps.push({ ...base, cue: 'call', ms: officer ? CUE_MS.call : CUE_MS.call * 0.6, hp: { ...hp, [target.uid]: before }, line: said, speaker: said ? actor.uid : null });
    steps.push({ ...base, cue: 'dash', ms: CUE_MS.dash, hp: { ...hp, [target.uid]: before }, line: said, speaker: said ? actor.uid : null });
    const hits = splitDamage(fx.dmg, art.hits || 1);
    steps.push({
      ...base, cue: 'strike', hits, dmg: fx.dmg, spared: Boolean(fx.spared), hp: { ...hp },
      ms: (art.signature ? CUE_MS.strikeArt : CUE_MS.strike) + (hits.length - 1) * CUE_MS.hit,
    });
    if (killed) steps.push({ ...base, cue: 'down', ms: CUE_MS.down, hp: { ...hp } });
    else steps.push({ ...base, cue: 'react', ms: hurt ? CUE_MS.reactTalk : CUE_MS.react, hp: { ...hp }, line: hurt, speaker: hurt ? target.uid : null });
    steps.push({ ...base, cue: 'back', ms: CUE_MS.back, hp: { ...hp } });
  });
  steps.push({ cue: 'end', ms: CUE_MS.end, beat: beats.length - 1, hp: { ...hp } });
  return steps;
}

// A number that counts down to its new value instead of jumping.
function useTicker(value, ms = 450) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value || typeof requestAnimationFrame !== 'function') { from.current = value; setShown(value); return undefined; }
    let frame = 0;
    const began = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - began) / ms);
      const next = Math.round(start + (value - start) * t);
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return shown;
}

function Plate({ unit, hp, profile, side }) {
  const shown = useTicker(hp);
  const share = `${Math.min(1, Math.max(0, hp / unit.stats.maxHp)) * 100}%`;
  const banner = bannerOf(unit, profile);
  return <div className={`sb-clash-plate side-${side} ${hp <= unit.stats.maxHp * 0.25 ? 'is-low' : ''}`}>
    <span className={`sb-clash-seal ${banner ? '' : 'is-troop'}`} aria-hidden="true">{banner || '兵'}</span>
    <div>
      <b>{unitName(unit, profile)}</b>
      <small>Lv {unit.lv}・{unit.title || CLASSES[unit.cls]?.name}</small>
      <i className="sb-clash-bar"><span className="lag" style={{ width: share }}/><span className="now" style={{ width: share }}/></i>
      <em>兵力 <strong>{shown}</strong> / {unit.stats.maxHp}</em>
    </div>
  </div>;
}

// Positions of a squad's three figures: front, back left, back right.
const SQUAD = [0, 1, 2];

// Cues during which a helper is on stage (and his side's striker stands aside).
const ON_STAGE = ['call', 'dash', 'strike', 'react', 'down'];

function Fighter({ unit, side, hp, step, profile, helper = false, aside = false }) {
  const officer = isOfficer(unit);
  const acting = step.actor === unit.uid;
  const targeted = step.target === unit.uid;
  const art = acting ? step.art : null;
  const close = art && !['shoot', 'cast'].includes(art.style);
  const forward = acting && close && ['dash', 'strike', 'react', 'down'].includes(step.cue);
  const alive = hp <= 0 ? 0 : Math.max(1, Math.min(3, Math.ceil((hp / unit.stats.maxHp) * 3)));
  const src = `${IMG}/units/${spriteOf(unit, profile)}.webp`;
  const classes = [
    'sb-clash-fighter', `side-${side}`, officer ? 'is-officer' : 'is-squad',
    helper && 'is-helper', helper && acting && ON_STAGE.includes(step.cue) && 'is-onstage', aside && 'is-aside',
    acting && `is-acting style-${art.style}`, forward && 'is-forward',
    acting && art.signature && 'has-aura', targeted && step.cue === 'strike' && 'is-struck',
    targeted && step.cue === 'down' && 'is-down', hp <= 0 && !['strike', 'down'].includes(step.cue) && 'is-gone',
  ].filter(Boolean).join(' ');
  return <div className={classes} style={art ? { '--c': art.color } : undefined} aria-hidden="true">
    {acting && art.signature && <i className="sb-clash-aura"/>}
    {acting && art.vfx.includes('ghosts') && ['dash', 'strike'].includes(step.cue)
      && [1, 2, 3].map(n => <img key={`ghost-${n}`} className={`sb-clash-ghost n${n}`} src={src} alt=""/>)}
    {officer
      ? <img className="sb-clash-fig" src={src} alt="" draggable="false"/>
      : SQUAD.map(n => <img key={n} className={`sb-clash-fig n${n} ${n >= alive ? 'is-fallen' : ''}`} src={src} alt="" draggable="false"/>)}
  </div>;
}

// The art's effects, laid over the target. Remounted for every blow.
export function Effects({ step, from }) {
  const { art, hits = [1], crit } = step;
  const count = Math.max(1, hits.length);
  return <div className={`sb-clash-vfx from-${from} ${crit ? 'is-crit' : ''}`} style={{ '--c': art.color, '--n': count }} aria-hidden="true">
    {art.vfx.map(kind => {
      if (kind === 'ghosts') return null;
      if (kind === 'thrusts' || kind === 'claws') {
        return <span key={kind} className={`fx-${kind}`}>{Array.from({ length: kind === 'claws' ? 3 : Math.max(3, count) }, (_, i) => <i key={i} style={{ '--i': i }}/>)}</span>;
      }
      if (kind === 'volley') return <span key={kind} className="fx-volley">{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ '--i': i }}/>)}</span>;
      if (kind === 'ring') return <span key={kind} className="fx-ring"><i/><i/><i/></span>;
      if (kind === 'pages') return <span key={kind} className="fx-pages">{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ '--i': i }}/>)}<b/></span>;
      if (kind === 'dragon') {
        return <svg key={kind} className="fx-dragon" viewBox="0 0 400 200" preserveAspectRatio="none">
          <path d="M-30 175 C 90 215, 320 205, 350 120 S 150 10, 70 95 S 250 200, 430 30"/>
          <path className="glint" d="M-30 175 C 90 215, 320 205, 350 120 S 150 10, 70 95 S 250 200, 430 30"/>
        </svg>;
      }
      if (kind === 'bolt') {
        return <svg key={kind} className="fx-bolt" viewBox="0 0 100 200" preserveAspectRatio="none">
          <polyline points="55,0 40,60 62,70 35,135 58,142 45,200"/>
        </svg>;
      }
      return <span key={kind} className={`fx-${kind}`}><i/></span>;
    })}
  </div>;
}

function DamagePops({ step, side }) {
  const { hits = [], crit, spared } = step;
  return <div className={`sb-clash-pops side-${side}`} aria-hidden="true">
    {hits.length > 1 && hits.map((part, i) => <span key={i} className="pop" style={{ '--i': i }}>{part}</span>)}
    <span className={`total ${crit ? 'is-crit' : ''}`} style={{ '--i': hits.length > 1 ? hits.length : 0 }}>
      {crit && <small>會心一擊</small>}{spared && <small>手下留情</small>}−{step.dmg}
    </span>
  </div>;
}

export default function BattleScene({ left, right, helpers = [], beats, cutins, terrain = 'plain', pace = 1, seed = 0, profile, onDone }) {
  const steps = useMemo(() => buildTimeline({ beats, left, right, helpers, cutins, seed }), [beats, left, right, helpers, cutins, seed]);
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (index >= steps.length - 1) {
      const end = setTimeout(() => done.current(), steps[index].ms / pace);
      return () => clearTimeout(end);
    }
    const timers = [setTimeout(() => setIndex(index + 1), steps[index].ms / pace)];
    const current = steps[index];
    // Each step's sounds.
    if (current.cue === 'cutin') play(current.art.sound === 'roar' ? 'roar' : 'primed');
    if (current.cue === 'dash' && !['shoot', 'cast'].includes(current.art.style)) play('step');
    if (current.cue === 'strike') {
      current.hits.forEach((_, i) => timers.push(setTimeout(() => {
        const last = i === current.hits.length - 1;
        play(current.art.vfx.includes('bolt') && i === 0 ? 'thunder' : last && (current.crit || current.art.weight === 'heavy') ? 'crit' : 'hit');
      }, (i * CUE_MS.hit + 60) / pace)));
    }
    if (current.cue === 'down') timers.push(setTimeout(() => play('retreat'), 380 / pace));
    return () => timers.forEach(clearTimeout);
  }, [index, steps, pace]);

  useEffect(() => {
    const skip = event => { if (['Escape', 'Enter', ' '].includes(event.key)) { event.preventDefault(); done.current(); } };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, []);

  const cast = [left, right, ...helpers];
  const byUid = uid => cast.find(unit => unit.uid === uid) || null;
  const fromLeft = step.from === 'left';
  const actor = step.actor ? byUid(step.actor) : null;
  const speaker = step.speaker ? byUid(step.speaker) : null;
  // A helper on stage takes his side's place, plate and all.
  const stepping = step.helper && ON_STAGE.includes(step.cue) ? step.from : null;
  const plateLeft = stepping === 'left' ? actor : left, plateRight = stepping === 'right' ? actor : right;
  const speakerSide = speaker && (speaker === left || (speaker !== right && speaker.side === left.side)) ? 'left' : 'right';
  const fx = step.cue !== 'enter' && step.cue !== 'end' ? beats[step.beat] : null;
  // The cut-in names the move itself; the ribbon follows it.
  const showMove = fx && actor && ['call', 'dash', 'strike'].includes(step.cue);
  // The struck troop still stands as the blow lands, and falls back after it.
  const standing = step.cue === 'strike' ? steps[index - 1].hp : step.hp;
  const officerMove = actor && isOfficer(actor);
  const heavy = step.cue === 'strike' && (step.crit || step.art?.weight === 'heavy');
  return <div className={`sb-clash cue-${step.cue} ${heavy ? 'is-heavy' : ''} ${step.art?.vfx.includes('flash') && step.cue === 'strike' ? 'is-flash' : ''}`}
    role="dialog" aria-label="戰鬥演出" onClick={() => done.current()}
    style={{ '--pace': pace, '--bg': `url(${IMG}/battle/${terrain}.webp)`, '--c': step.art?.color || '#ffe1a0' }}>
    <div className="sb-clash-sky" aria-hidden="true"/>
    <i className={`sb-clash-speed ${fromLeft ? 'to-right' : 'to-left'}`} aria-hidden="true"/>
    <header className="sb-clash-hud">
      <Plate key={plateLeft.uid} unit={plateLeft} hp={step.hp[plateLeft.uid]} profile={profile} side="left"/>
      <span className="sb-clash-vs" aria-hidden="true">VS</span>
      <Plate key={plateRight.uid} unit={plateRight} hp={step.hp[plateRight.uid]} profile={profile} side="right"/>
    </header>
    <div className="sb-clash-stage">
      <Fighter unit={left} side="left" hp={standing[left.uid]} step={step} profile={profile} aside={stepping === 'left'}/>
      <Fighter unit={right} side="right" hp={standing[right.uid]} step={step} profile={profile} aside={stepping === 'right'}/>
      {helpers.map(helper => <Fighter key={helper.uid} unit={helper} side={helper.side === left.side ? 'left' : 'right'} hp={standing[helper.uid]} step={step} profile={profile} helper/>)}
      {step.cue === 'strike' && <Effects key={`fx-${step.beat}`} step={step} from={fromLeft ? 'left' : 'right'}/>}
      {['strike', 'react', 'down'].includes(step.cue) && <DamagePops key={`dmg-${step.beat}`} step={steps.find(other => other.beat === step.beat && other.cue === 'strike')} side={fromLeft ? 'right' : 'left'}/>}
    </div>
    {showMove && <div key={`move-${step.beat}`} className={`sb-clash-move from-${fromLeft ? 'left' : 'right'} ${officerMove ? 'is-officer' : ''} ${step.art.signature ? 'is-signature' : ''}`}>
      <small>{fx.support ? '援護攻擊' : fx.counter ? '反擊' : fx.follow ? '連斬' : fx.duel ? '單挑' : '攻擊'}</small>
      <strong>{step.art.move}</strong>
      {officerMove && <i lang="en">{step.art.en}</i>}
    </div>}
    {step.cue === 'cutin' && actor && <div key={`cutin-${step.beat}`} className={`sb-clash-cutin from-${fromLeft ? 'left' : 'right'}`} aria-hidden="true">
      <div className="face"><img src={`${IMG}/portraits/${portraitOf(actor, profile)}.webp`} alt=""/></div>
      <div className="words">
        <small>{unitName(actor, profile)}</small>
        {step.line && <b>「{step.line}」</b>}
        <strong>{step.art.move}</strong>
        <i lang="en">{step.art.en}</i>
      </div>
    </div>}
    {step.cue === 'down' && <span className="sb-clash-stamp" aria-hidden="true">擊退</span>}
    <footer className={`sb-clash-talk ${speaker ? '' : 'is-empty'} side-${speakerSide}`}>
      {speaker && <>
        <Portrait id={portraitOf(speaker, profile)}/>
        <div><b>{unitName(speaker, profile)}</b><p key={step.line}>{step.line}</p></div>
      </>}
    </footer>
    <button type="button" className="sb-chip sb-clash-skip" autoFocus onClick={event => { event.stopPropagation(); done.current(); }}>略過演出</button>
  </div>;
}
