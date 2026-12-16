import { useEffect, useRef, useState } from 'react';

// Photos and vector strokes must not consume the small localStorage budget
// used by text drafts. The database is scoped to this origin and device.
let opening;
function openDatabase() {
  if (!opening) opening = new Promise((resolve, reject) => {
    const request = indexedDB.open('englishgo-essay-pages', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('notebooks');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => { opening = null; throw error; });
  return opening;
}

const emptyBook = () => ({ ink: [], photo: [] });

export function storedPages(book) {
  return {
    ink: book.ink.map(({ redo, ...page }) => page),
    photo: book.photo.filter(page => page.keep),
  };
}

async function access(key, value) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('notebooks', value ? 'readwrite' : 'readonly');
    const store = tx.objectStore('notebooks');
    const request = !value ? store.get(key) :
      value.ink.length || value.photo.length ? store.put(value, key) : store.delete(key);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}

export default function useManuscripts(key) {
  const [book, setBook] = useState(emptyBook);
  const [status, setStatus] = useState(typeof indexedDB === 'undefined' ? 'unavailable' : 'loading');
  const generation = useRef(0);
  const queued = useRef(null);

  useEffect(() => {
    if (typeof indexedDB === 'undefined') return;
    let mounted = true;
    access(key).then(value => {
      if (!mounted || generation.current) return;
      if (Array.isArray(value?.ink) && Array.isArray(value?.photo)) setBook(value);
      setStatus('saved');
    }).catch(() => { if (mounted && !generation.current) setStatus('unavailable'); });
    function flush() { queued.current?.(); }
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      mounted = false;
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
      flush();
    };
  }, [key]);

  function write(next, immediately = false) {
    const token = ++generation.current;
    setBook(next);
    if (typeof indexedDB === 'undefined') return;
    setStatus('saving');
    // Serialize after pen-up, never on pointermove. Coalesce short strokes and
    // text corrections. Flush on topic change or when the page goes away.
    const flush = () => {
      if (queued.current !== flush) return;
      queued.current = null;
      access(key, storedPages(next))
        .then(() => { if (generation.current === token) setStatus('saved'); })
        .catch(() => { if (generation.current === token) setStatus('unavailable'); });
    };
    queued.current = flush;
    if (immediately) flush();
    else setTimeout(flush, 220);
  }
  return {
    book, status, write,
    clear: () => write(emptyBook(), true),
    hasPages: Boolean(book.ink.length || book.photo.length),
  };
}
