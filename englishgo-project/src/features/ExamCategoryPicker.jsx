import { useEffect, useMemo, useRef, useState } from 'react';
import { HOORAY_DECKS, getHoorayCards } from '../data/hanlinHoorayWords.js';
import { getKangHsuanCardsForGrade } from '../data/kangHsuanElementaryWords.js';
import { EXAM_THEMES, HERE_WE_GO_BOOKS, KANG_HSUAN_BOOKS, examThemeCards, examThemePool, hereWeGoUnits, kangHsuanBookWords } from '../data/examCategories.js';
import { examWordKey } from '../data/examPlanner.js';

const SOURCES = [['hwg', '📗 翰林 Here We Go'], ['hooray', '📚 翰林 Hooray'], ['kh', '📘 康軒'], ['theme', '🐾 主題分類']];
const unique = items => { const seen = new Set(); return items.filter(item => { const key = examWordKey(item.w); if (!key || seen.has(key)) return false; seen.add(key); return true; }); };
const toggle = (list, value) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];

// Builds a range from a textbook unit or a word theme, then hands the words to the planner like a pasted list.
export default function ExamCategoryPicker({ lv, loadPool, hasText, disabled, onUse }) {
  const textbooks = lv === 'elementary';
  const [source, setSource] = useState(textbooks ? 'hwg' : 'theme'), [book, setBook] = useState(1), [units, setUnits] = useState([]);
  const [hooray, setHooray] = useState(null), [khBooks, setKhBooks] = useState([]), [themes, setThemes] = useState([]), [excluded, setExcluded] = useState([]);
  const [pool, setPool] = useState(null), [poolFailed, setPoolFailed] = useState(false);
  const needsPool = source === 'kh' || source === 'theme', loader = useRef(loadPool);
  loader.current = loadPool;
  useEffect(() => {
    if (!needsPool || pool) return undefined;
    let active = true;
    Promise.resolve(loader.current?.()).then(cards => { if (active) setPool(examThemePool(lv, cards)); }, () => { if (active) { setPoolFailed(true); setPool(examThemePool(lv, [])); } });
    return () => { active = false; };
  }, [needsPool, pool, lv]);
  const bookUnits = useMemo(() => textbooks ? hereWeGoUnits(book) : [], [textbooks, book]);
  const themeCounts = useMemo(() => Object.fromEntries(EXAM_THEMES.map(theme => [theme.id, pool ? examThemeCards(pool, theme.id).length : null])), [pool]);
  const khMeanings = useMemo(() => {
    if (!pool) return new Map();
    const grades = [...new Set(KANG_HSUAN_BOOKS.filter(item => khBooks.includes(item.id)).map(item => item.grade))];
    return new Map(grades.flatMap(grade => getKangHsuanCardsForGrade(pool, grade)).map(card => [examWordKey(card.w), card.m]));
  }, [pool, khBooks]);
  const choice = useMemo(() => {
    if (source === 'hwg') {
      const chosen = bookUnits.filter(unit => units.includes(unit.id)), all = chosen.length && chosen.length === bookUnits.filter(unit => unit.id !== '人名').length && !units.includes('人名');
      return { items: unique(chosen.flatMap(unit => unit.cards)), picks: [`hwg:${book}`], label: `翰林 Here We Go 第 ${book} 冊 · ${all ? '整冊' : chosen.map(unit => unit.label).join('、')}` };
    }
    if (source === 'hooray') {
      const deck = HOORAY_DECKS.find(item => item.id === hooray);
      return { items: deck ? getHoorayCards(deck.id) : [], picks: ['hooray'], label: `翰林 Hooray · ${deck?.label || ''}` };
    }
    if (source === 'kh') {
      const chosen = KANG_HSUAN_BOOKS.filter(item => khBooks.includes(item.id));
      return { items: unique(chosen.flatMap(item => kangHsuanBookWords(item.id).map(w => ({ w, m: khMeanings.get(examWordKey(w)) || '' })))), picks: [...new Set(chosen.map(item => `kh:${item.grade}`))], label: `康軒 ${chosen.map(item => item.id).join('、')}` };
    }
    const chosen = EXAM_THEMES.filter(theme => themes.includes(theme.id));
    return { items: pool ? unique(chosen.flatMap(theme => examThemeCards(pool, theme.id))) : [], picks: chosen.map(theme => `theme:${theme.id}`), label: `主題：${chosen.map(theme => theme.label).join('、')}` };
  }, [source, bookUnits, units, book, hooray, khBooks, khMeanings, themes, pool]);
  const entries = choice.items.filter(item => !excluded.includes(examWordKey(item.w))).map(item => item.w);
  const use = mode => entries.length && onUse?.({ entries, phrases: entries.filter(word => word.includes(' ')).map(examWordKey), picks: choice.picks, label: choice.label.slice(0, 50) }, mode);
  return <div className="exam-category">
    {textbooks && <div className="practice-choice-row exam-category-sources" role="group" aria-label="範圍來源">{SOURCES.map(([id, label]) => <button key={id} aria-pressed={source === id} onClick={() => setSource(id)}>{label}</button>)}</div>}
    {source === 'hwg' && <>
      <div className="exam-category-books" role="group" aria-label="Here We Go 冊別">{HERE_WE_GO_BOOKS.map(item => <button key={item.book} aria-pressed={book === item.book} onClick={() => { setBook(item.book); setUnits([]); }}>{item.icon} {item.label}</button>)}</div>
      <p>點選要考的單元，可以複選。公開資料只標出部分單元；沒有標單元的課本字詞放在「本冊其他字詞」。</p>
      <div className="exam-category-options" role="group" aria-label={`第 ${book} 冊單元`}>{bookUnits.map(unit => <button key={unit.id} aria-pressed={units.includes(unit.id)} onClick={() => setUnits(toggle(units, unit.id))}><b>{unit.label}</b><small>{unit.cards.length} 字{unit.categories.length ? ` · ${unit.categories.join('、')}` : ''}</small></button>)}</div>
      <button className="exam-category-all" onClick={() => setUnits(bookUnits.filter(unit => unit.id !== '人名').map(unit => unit.id))}>整冊（不含人名）</button>
    </>}
    {source === 'hooray' && <div className="exam-category-options" role="group" aria-label="Hooray 字母範圍">{HOORAY_DECKS.map(deck => <button key={deck.id} aria-pressed={hooray === deck.id} onClick={() => setHooray(deck.id)}><b>{deck.icon} {deck.label}</b><small>{deck.end - deck.start} 字</small></button>)}</div>}
    {source === 'kh' && <><p>點選要考的課本，可以複選。</p><div className="exam-category-options" role="group" aria-label="康軒課本">{KANG_HSUAN_BOOKS.map(item => <button key={item.id} aria-pressed={khBooks.includes(item.id)} onClick={() => setKhBooks(toggle(khBooks, item.id))}><b>{item.id}</b><small>{item.grade} 年級{item.semester} · {kangHsuanBookWords(item.id).length} 字</small></button>)}</div></>}
    {source === 'theme' && <><p>點選主題，可以複選；再點下面的單字，就能拿掉不考的字。</p><div className="exam-category-options" role="group" aria-label="單字主題">{EXAM_THEMES.map(theme => <button key={theme.id} aria-pressed={themes.includes(theme.id)} disabled={themeCounts[theme.id] === 0} onClick={() => setThemes(toggle(themes, theme.id))}><b>{theme.icon} {theme.label}</b><small>{themeCounts[theme.id] === null ? '整理中…' : `${themeCounts[theme.id]} 字`}</small></button>)}</div>{poolFailed && <p className="practice-hint" role="status">完整字庫暫時沒有載入，先列出離線字庫裡的單字。</p>}</>}
    {choice.items.length > 0 && <div className="exam-category-preview">
      <p><b>已選 {entries.length} / {choice.items.length} 個字</b>{entries.length > 80 ? ' · 每份最多 80 個，放入後會先整理前 80 個，其餘留在輸入框。' : ''}</p>
      <div className="exam-word-chips" aria-label="分類裡的單字">{choice.items.map(item => { const key = examWordKey(item.w), on = !excluded.includes(key); return <button key={key} aria-pressed={on} onClick={() => setExcluded(toggle(excluded, key))}><span lang="en">{item.w}</span>{item.m && <small>{item.m}</small>}</button>; })}</div>
      <div className="practice-actions"><button className="practice-primary" disabled={disabled || !entries.length} onClick={() => use('replace')}>用這 {entries.length} 個字當範圍</button>{hasText && <button disabled={disabled || !entries.length} onClick={() => use('append')}>加入目前範圍</button>}</div>
    </div>}
  </div>;
}
