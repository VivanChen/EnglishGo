import { useEffect, useRef, useState } from 'react';
import { SPEAKERS, UNITS } from '../data/units.js';
import { growthRates } from '../engine/combat.js';
import { career, classRank, personalAbilities } from '../data/progression.js';

export const IMG = '/images/skybook';

export const DEFAULT_PROFILE = { gender: 'm', name: '沈衡', zi: '知遠' };
export const heroArt = profile => (profile?.gender === 'f' ? 'hero_f' : 'hero_m');

export const rangeText = ([min, max]) => min === max ? `${min} 格` : `${min}–${max} 格`;

export function UnitAbilities({ id, lv, heroStage = 0 }) {
  const unit = UNITS[id];
  const abilities = personalAbilities(unit, heroStage);
  const growth = growthRates(unit, classRank(unit.cls, lv), heroStage);
  const { next } = career(unit.cls, lv, heroStage, id);
  return <table className="sb-abilities">
    {next && <caption>{next}</caption>}
    <thead><tr><th scope="col">個人能力</th><th scope="col">每級基礎成長</th></tr></thead>
    <tbody>
      <tr><th scope="row">武力 {abilities.strength}</th><td>攻擊 +{growth.atk}</td></tr>
      <tr><th scope="row">統率 {abilities.leadership}</th><td>防禦 +{growth.def}</td></tr>
      <tr><th scope="row">智力 {abilities.intelligence}</th><td>策略力 +{growth.int}</td></tr>
    </tbody>
  </table>;
}

// Story and dialogue text: {name}, {zi} and how others address the hero.
export function fill(text, profile = DEFAULT_PROFILE) {
  return String(text ?? '')
    .replace(/\{name\}/g, profile.name || DEFAULT_PROFILE.name)
    .replace(/\{zi\}/g, profile.zi || DEFAULT_PROFILE.zi)
    .replace(/\{xd\}/g, profile.gender === 'f' ? '姑娘' : '小兄弟');
}

export function speakerOf(who, profile) {
  if (who === 'hero') return { name: profile.name, portrait: heroArt(profile), side: 'left' };
  const unit = UNITS[who];
  if (unit) {
    // Rebels, the inspector's men, Zhang Chun's Wuhuan, Dong Zhuo's Xiliang army,
    // and Cao Cao and Sun Jian, who are no sworn friends, speak from the right.
    const enemy = /^(yt_|refugee|leihu|dengmao|cheng|guanhai|bocai|zhangliang|caocao|dongzhuo|zhangjiao|zhangbao|gaosheng|paper_|hanzhong|zhaohong|sunzhong|sunjian|wu_|duyou|escort|zhangchun|qiuliju|wuhuan_|zc_|huaxiong|huzhen|lubu|xl_|yuanshao|wenchou|quyi|ys_|xiandeng|xiahoudun|yujin|cc_|jiling|xunzheng|hn_|gaoshun|zhangliao|caobao|xianzhen|bz_|dy_|caoxing|houcheng|songxian|weixu|yuanshu|zhuling|chezhou|liudai|xuhuang|xuchu|yanliang|kongxiu|hanfu|mengtan|bianxi|caiyang|cy_|zhanghe|gaolan|zhangwu|chensun|jx_|jz_|caimao|caoren|lidian)/.test(who);
    return { name: fill(unit.name, profile), portrait: unit.portrait, side: enemy ? 'right' : 'left' };
  }
  const speaker = SPEAKERS[who] || SPEAKERS.narrator;
  // The Yuan brothers lead the coalition, and look down on a county magistrate.
  const enemy = ['rebel', 'taoist', 'escortcaptain', 'wuhuan', 'yuanshu', 'tianfeng', 'ccscout', 'chengong', 'hnscout', 'danyang', 'guojia', 'xiandi', 'dongcheng', 'cook', 'wangzhong', 'xunyu', 'xunyou', 'peiyuanshao'].includes(who);
  return { name: speaker.name, portrait: speaker.portrait || null, side: enemy ? 'right' : 'left', narrator: who === 'narrator', voice: who === 'voice' };
}

export const unitName = (unit, profile) => (unit.id === 'hero' ? profile.name : fill(unit.name, profile));

// The surname on a named officer's war banner. Rank-and-file troops,
// villagers and refugees carry none.
export function bannerOf(unit, profile) {
  const template = UNITS[unit.id];
  if (!template || template.generic || template.cls === 'civilian' || /^(yt_|refugee|paper_)/.test(unit.id)) return null;
  return unit.id === 'hero' ? (profile?.name || DEFAULT_PROFILE.name)[0] : template.name[0];
}
export function spriteOf(unit, profile) {
  const sprite = UNITS[unit.id]?.sprite || unit.id;
  return sprite === 'hero' ? heroArt(profile) : sprite;
}
export function portraitOf(unit, profile) {
  const portrait = UNITS[unit.id]?.portrait || 'villager';
  return portrait === 'hero' ? heroArt(profile) : portrait;
}

export function Portrait({ id, mirrored = false, className = '', alt = '' }) {
  if (!id) return null;
  return <img className={`sb-portrait ${mirrored ? 'is-mirrored' : ''} ${className}`} src={`${IMG}/portraits/${id}.webp`} alt={alt} draggable="false"/>;
}

// Reveals text a few characters at a time; `done` flips when it is all out.
export function useTypewriter(text, speed = 26) {
  const full = text || '';
  const instant = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
  const [progress, setProgress] = useState({ text: full, count: instant ? full.length : 0 });
  // A new line starts from nothing, even on the render before the effect runs.
  const count = progress.text === full ? progress.count : (instant ? full.length : 0);
  useEffect(() => {
    if (instant || !full) { setProgress({ text: full, count: full.length }); return undefined; }
    let shown = 0;
    setProgress({ text: full, count: 0 });
    const timer = setInterval(() => {
      shown += 1;
      setProgress(previous => (previous.text === full ? { text: full, count: Math.max(previous.count, shown) } : previous));
      if (shown >= full.length) clearInterval(timer);
    }, speed);
    return () => clearInterval(timer);
  }, [full, speed, instant]);
  return { shown: full.slice(0, count), done: count >= full.length, finish: () => setProgress({ text: full, count: full.length }) };
}

// Calls `handler` for Space / Enter while mounted (ignoring typing in inputs).
export function useAdvanceKey(handler, active = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return undefined;
    const onKey = event => {
      if (event.target?.closest?.('input, textarea, button, select, summary')) return;
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); ref.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}

export const SPEED_LABEL = { 1: '一般', 2: '快', 3: '極快' };
