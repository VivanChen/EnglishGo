import { useEffect, useRef, useState } from 'react';
import { getLocalWordIllustrations, normalizeIllustrationWord, normalizeWordIllustrations } from '../data/wordIllustrations.js';
import './word-illustrations.css';

const ANIMATION_PLAY_COUNT = 3;
const autoplayedAnimations = new Set();
let manualPlaybackId = 0;

function IllustrationImage({ item }) {
  const [source, setSource] = useState(item.image_url);
  const [failed, setFailed] = useState(false);
  const [animationFailed, setAnimationFailed] = useState(false);
  const [playing, setPlaying] = useState(() => !autoplayedAnimations.has(item.animation_url) && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [playbackId, setPlaybackId] = useState(0);
  const [loadedPlaybackId, setLoadedPlaybackId] = useState(null);
  const hasAnimation = Boolean(item.animation_url && !animationFailed);
  const animated = hasAnimation && playing;
  const cycleDuration = Number(item.animation_duration_ms) > 0 ? Number(item.animation_duration_ms) : 1600;
  const animationSource = playbackId ? `${item.animation_url}${item.animation_url?.includes('?') ? '&' : '?'}play=${playbackId}` : item.animation_url;
  useEffect(() => {
    if (!animated || loadedPlaybackId !== playbackId) return undefined;
    const timer = window.setTimeout(() => setPlaying(false), cycleDuration * ANIMATION_PLAY_COUNT);
    return () => window.clearTimeout(timer);
  }, [animated, loadedPlaybackId, playbackId, cycleDuration]);
  const togglePlayback = event => {
    event.stopPropagation();
    if (playing) setPlaying(false);
    else {
      setPlaybackId(++manualPlaybackId);
      setLoadedPlaybackId(null);
      setPlaying(true);
    }
  };
  return failed ? <div className="word-art-unavailable" role="status">{item.alt_zh}<span>圖片暫時無法載入，可以先讀下面的例句。</span></div>
    : <><img src={animated ? animationSource : source} alt={item.alt_zh} width="1024" height="1024" decoding="async" data-media-kind={animated ? 'animation' : 'image'} onLoad={() => {
      if (animated) { autoplayedAnimations.add(item.animation_url); setLoadedPlaybackId(playbackId); }
    }} onError={() => {
      if (animated) { setAnimationFailed(true); setPlaying(false); return; }
      if (item.local_path && source !== item.local_path) setSource(item.local_path);
      else setFailed(true);
    }} />{hasAnimation && <div className="word-art-motion-controls"><button type="button" onClick={togglePlayback} aria-pressed={playing} aria-label={`${playing ? '暫停' : '播放'} ${item.word || ''} 動畫`}>{playing ? '⏸ 暫停動畫' : '▶ 播放動畫'}</button></div>}
    {animationFailed && <div className="word-art-motion-fallback" role="status">目前顯示原圖</div>}</>;
}

// Looked-up pictures per fetcher, so a card that was prefetched shows its art on the first frame.
const lookupCaches = new WeakMap();
const cacheFor = fetcher => {
  if (!lookupCaches.has(fetcher)) lookupCaches.set(fetcher, new Map());
  return lookupCaches.get(fetcher);
};
const illustrationKey = (level, word) => `${level}:${normalizeIllustrationWord(word)}`;
const resolvedItems = (rows, level, word) => {
  const valid = normalizeWordIllustrations(rows, level, word);
  return valid.length ? valid : getLocalWordIllustrations(level, word);
};
const preloadImage = item => {
  if (!item?.image_url || typeof Image === 'undefined' || /jsdom/i.test(globalThis.navigator?.userAgent || '')) return;
  const image = new Image();
  image.decoding = 'async';
  image.src = item.image_url;
};

// Look up a whole round in one request (fetcher.batch) and warm the first pictures.
export async function primeWordIllustrations(level, words, fetchIllustrations, { preload = 0 } = {}) {
  if (typeof fetchIllustrations !== 'function') return;
  const cache = cacheFor(fetchIllustrations);
  const pending = [...new Set((words || []).map(normalizeIllustrationWord).filter(Boolean))]
    .filter(word => !cache.has(illustrationKey(level, word)));
  if (pending.length && typeof fetchIllustrations.batch === 'function') {
    try {
      const rows = await fetchIllustrations.batch(level, pending);
      pending.forEach(word => cache.set(illustrationKey(level, word), resolvedItems(rows?.[word], level, word)));
    } catch { /* Each card still looks itself up when it is shown. */ }
  }
  (words || []).slice(0, preload).forEach(word => preloadImage(cache.get(illustrationKey(level, word))?.[0]));
}

export function preloadWordIllustrationImages(level, words, fetchIllustrations) {
  if (typeof fetchIllustrations !== 'function') return;
  const cache = cacheFor(fetchIllustrations);
  (words || []).forEach(word => preloadImage(cache.get(illustrationKey(level, word))?.[0]));
}

// items: the pictures to show now; pending: a lookup is still running and may bring hand-drawn art.
export function useWordIllustrationState(level, word, fetchIllustrations) {
  const [result, setResult] = useState(null);
  const key = illustrationKey(level, word);
  const canFetch = Boolean(word) && typeof fetchIllustrations === 'function';
  const cached = canFetch ? cacheFor(fetchIllustrations).get(key) : undefined;
  useEffect(() => {
    let current = true;
    setResult(null);
    if (canFetch && !cacheFor(fetchIllustrations).has(key)) {
      Promise.resolve().then(() => fetchIllustrations(level, word)).then(rows => {
        const items = resolvedItems(rows, level, word);
        cacheFor(fetchIllustrations).set(key, items);
        if (current) setResult({ key, items });
      }).catch(() => {
        // The bundled illustrations remain available offline.
        if (current) setResult({ key, items: getLocalWordIllustrations(level, word) });
      });
    }
    return () => { current = false; };
  }, [level, word, key, canFetch, fetchIllustrations]);
  if (cached) return { items: cached, pending: false };
  if (result?.key === key) return { items: result.items, pending: false };
  return { items: getLocalWordIllustrations(level, word), pending: canFetch };
}

export function useWordIllustrations(level, word, fetchIllustrations) {
  return useWordIllustrationState(level, word, fetchIllustrations).items;
}

export default function WordIllustrations({ level, word, fetchIllustrations, speak }) {
  const items = useWordIllustrations(level, word, fetchIllustrations);
  return <WordIllustrationGallery key={`${level}:${word}`} word={word} items={items} speak={speak}/>;
}

export function WordIllustrationGallery({ word, items, speak, onPracticeExample, onActiveChange }) {
  const [active, setActive] = useState(0);
  const track = useRef(null);
  const itemKeys = items.map(item => `${item.id}:${item.image_url}:${item.animation_url || ''}`).join('|');
  useEffect(() => {
    setActive(0);
    track.current?.scrollTo({ left: 0, behavior: 'auto' });
  }, [word, itemKeys]);
  useEffect(() => { onActiveChange?.(items[active] || items[0] || null); }, [active, items, onActiveChange]);
  if (!items.length) return null;
  const select = index => {
    const next = Math.max(0, Math.min(items.length - 1, index));
    setActive(next);
    const container = track.current;
    const figure = container?.children[next];
    if (figure) container.scrollTo({ left: figure.offsetLeft - container.children[0].offsetLeft, behavior: 'auto' });
  };
  return <section className="word-art" aria-label={`${word} 的繪本插畫`} data-testid="srs-back-illustrations">
    <div className="word-art-heading"><strong>看圖記單字</strong><span>{items.length > 1 ? '不同情境，相同意思' : '把畫面和意思連在一起'}</span></div>
    <div className="word-art-track" ref={track} style={{ '--art-count': items.length }} onScroll={() => {
      const container = track.current;
      if (!container || container.scrollWidth <= container.clientWidth + 1) return;
      const width = container.children[1]?.offsetLeft - container.children[0]?.offsetLeft;
      if (width > 0) setActive(Math.min(items.length - 1, Math.round(container.scrollLeft / width)));
    }}>
      {items.map(item => <figure className={`word-art-scene${item.animation_url ? ' has-animation' : ''}`} key={`${item.id}:${item.image_url}:${item.animation_url || ''}`}>
        <IllustrationImage item={item} />
        <figcaption><div className="word-art-en"><span>{item.example}</span>{speak && <button type="button" className="srs-sound-btn" aria-label={`朗讀插畫例句：${item.example}`} onClick={() => speak(item.example)}>🔊</button>}</div><p>{item.example_zh}</p>{onPracticeExample && item.example && <button type="button" className="srs-speaking-link" onClick={event => { event.stopPropagation(); onPracticeExample(item.example, item.example_zh); }} aria-label={`練插畫例句聽說：${item.example}`}>🎧 練這句聽說 →</button>}</figcaption>
      </figure>)}
    </div>
    {items.length > 1 && <nav className="word-art-navigation" aria-label="切換插畫">
      <button type="button" onClick={() => select(active - 1)} disabled={active === 0} aria-label="上一張插畫">←</button>
      <span aria-live="polite">{active + 1} / {items.length}</span>
      <button type="button" onClick={() => select(active + 1)} disabled={active === items.length - 1} aria-label="下一張插畫">→</button>
    </nav>}
  </section>;
}
