import { useEffect, useRef, useState } from 'react';
import { GEMINI_MODEL_OPTIONS, getGeminiModelPreference, saveGeminiModelPreference } from '../lib/geminiModels.js';
import './aiSettings.css';

export function useAiPreferences() {
  const [provider, setProvider] = useState(() => {
    try { return localStorage.getItem('eg_ai_provider') === 'gemini' ? 'gemini' : 'openai'; }
    catch { return 'openai'; }
  });
  const [gemKey, setGemKey] = useState(() => {
    try {
      const key = JSON.parse(localStorage.getItem('eg_gemkey'));
      return typeof key === 'string' ? key.trim() : '';
    } catch { return ''; }
  });
  function save(next, key) {
    const value = next === 'gemini' ? 'gemini' : 'openai';
    if (key !== undefined) setGemKey(key);
    setProvider(value);
    try {
      if (key === '') localStorage.removeItem('eg_gemkey');
      else if (key !== undefined) localStorage.setItem('eg_gemkey', JSON.stringify(key));
      localStorage.setItem('eg_ai_provider', value);
      return true;
    } catch { return false; }
  }
  return { provider, gemKey, save };
}

export function AiSettings({ preferences, showGoogle = false }) {
  const { provider, gemKey, save } = preferences;
  const [editGoogle, setEditGoogle] = useState(showGoogle || provider === 'gemini');
  const [input, setInput] = useState(gemKey);
  const [visible, setVisible] = useState(false);
  const [model, setModel] = useState(getGeminiModelPreference);
  const [notice, setNotice] = useState('');
  const field = useRef(null);
  const google = provider === 'gemini';
  const update = (next, key, message) => {
    setNotice(save(next, key) ? message : '目前只在本次開啟生效，無法更新瀏覽器儲存的設定。');
    setVisible(false);
  };
  function choose(next) {
    setEditGoogle(next === 'gemini');
    update(next, undefined, next === 'openai' ? '已選擇 OpenAI。' :
      gemKey ? '已選擇 Google Gemini，下一次請求會使用自己的 Key。' : '已選擇 Google Gemini，請先儲存自己的 Key。');
  }
  return <section className="eg-ai" aria-labelledby="eg-ai-heading">
    <h2 id="eg-ai-heading">AI 與外部服務設定</h2>
    <p>作文回饋、手寫與拍照辨識、家教、翻譯和故事共用。朗讀另行設定。</p>
    <div className="eg-ai-options" role="group" aria-label="選擇 AI 服務">
      <button type="button" aria-pressed={!google} onClick={() => choose('openai')}>
        <strong>OpenAI</strong><span>預設 · 本站免費提供</span>
      </button>
      <button type="button" aria-pressed={google} onClick={() => choose('gemini')}>
        <strong>Google Gemini</strong><span>使用自己的 API Key</span>
      </button>
    </div>
    {!google && <p>使用 OpenAI 不必填寫 Key。共用免費額度用完時會提醒你，系統不會自動改用 Google。</p>}
    <p>請勿輸入姓名、學校、住址或聯絡資料。圖片辨識前請先裁掉人臉和個資。AI 可能出錯，請與家長或老師一起確認。</p>
    {!editGoogle && gemKey && <button className="eg-ai-link" onClick={() => setEditGoogle(true)}>管理已儲存的 Google Key</button>}
    {editGoogle && <div className="eg-ai-key">
      <div className="eg-ai-row"><label htmlFor="eg-gemini-key">Gemini API Key</label>
        <small>{gemKey ? '已填入・未驗證' : '未填入'}</small></div>
      <p className="eg-ai-warning">限符合 <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noopener noreferrer">Google 使用條款</a> 的成人使用。Google 禁止在面向或可能由未滿 18 歲者使用的網站或應用程式串接 Gemini API，家長提供 Key 也不例外。</p>
      <div className="eg-ai-row">
        <input id="eg-gemini-key" ref={field} autoComplete="off" spellCheck={false} value={input} onChange={e => { setInput(e.target.value); setNotice(''); }} type={visible ? 'text' : 'password'} placeholder="貼上自己的 Google API Key"/>
        <button type="button" aria-pressed={visible} onClick={() => setVisible(v => !v)}>{visible ? '隱藏' : '顯示'}</button>
      </div>
      <div className="eg-ai-actions">
        <button className="eg-ai-primary" type="button" onClick={() => {
          const key = input.trim();
          if (!key || /\s/.test(key) || key.startsWith('sk-')) {
            setNotice('請貼上有效的 Google Gemini API Key，請勿輸入 OpenAI 金鑰。');
            field.current?.focus();
            return;
          }
          setInput(key);
          update('gemini', key, '已儲存並切換為 Google Gemini。');
        }}>{google ? '儲存 Gemini Key' : '儲存並改用 Google Gemini'}</button>
        <button type="button" onClick={() => { setInput(''); update(provider, '', '已清除 Google Key。'); }}>清除</button>
        <a href="/learn/api-keys.html#google" target="_blank" rel="noopener noreferrer">圖解申請教學</a>
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">AI Studio</a>
      </div>
      <p>Key 只儲存在這個瀏覽器，請勿在共用裝置留存。請求會直接傳給 Google，依個人專案額度和方案計費。</p>
      <label htmlFor="gemini-model">Gemini 模型</label>
      <select id="gemini-model" value={model} onChange={e => {
        const value = e.target.value;
        if (saveGeminiModelPreference(value)) { setModel(value); setNotice('已儲存，下一次 Gemini 請求生效。'); }
        else setNotice('無法儲存，請確認瀏覽器允許儲存網站資料。');
      }}>{GEMINI_MODEL_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
      <details><summary>模型、錄音與費用說明</summary>
        <p>自動模式會依功能選擇模型，失敗時可能嘗試另一個 Gemini 模型。指定模型時只會使用該模型。錄音檢查只支援已設定 Key 的 Gemini，使用 OpenAI 時可自行回聽。</p>
        <p>同一個 Google 專案的 Key 共用額度，切換模型不保證免費。免費服務的輸入與回覆可能用於改善產品，請勿提供個資。請先確認 <a href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noopener noreferrer">官方價格</a> 和專案設定。</p>
      </details>
    </div>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}

// Keep the active lesson mounted while the learner checks the shared settings.
export function AiDialog({ preferences, initial, onClose }) {
  const dialog = useRef(null);
  const [settings, setSettings] = useState(initial === 'settings');
  useEffect(() => {
    const el = dialog.current;
    if (el.showModal) el.showModal();
    else el.setAttribute('open', '');
    return () => el.close?.();
  }, []);
  useEffect(() => {
    if (settings) {
      dialog.current.scrollTop = 0;
      const target = dialog.current.querySelector(initial === 'quota' ? '#eg-gemini-key' : '[aria-pressed="true"]');
      target?.focus({ preventScroll: true });
      if (initial === 'quota') target?.scrollIntoView({ block: 'center' });
    }
  }, [settings, initial]);
  return <dialog className="eg-ai-dialog" aria-labelledby={settings ? 'eg-ai-heading' : 'quota-title'} ref={dialog} onCancel={onClose}>
    {settings ? <>
      <div className="eg-ai-bar"><strong>設定</strong><button type="button" onClick={onClose}>返回練習</button></div>
      <AiSettings preferences={preferences} showGoogle={initial === 'quota'}/>
    </> : <div className="eg-ai">
      <h2 id="quota-title">OpenAI 免費額度已用完</h2>
      <p>你可以繼續練習，稍後再試。符合 Google 使用條款的成人也可到設定輸入自己的 Gemini API Key。</p>
      <p>不會自動改用 Google 或重新送出內容。</p>
      <div className="eg-ai-actions">
        <button type="button" className="eg-ai-primary" onClick={() => setSettings(true)}>前往設定</button>
        <button type="button" onClick={onClose}>繼續練習</button>
      </div>
    </div>}
  </dialog>;
}
