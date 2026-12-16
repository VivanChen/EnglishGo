import { aiReady, aiModels, requestLesson } from '../lib/aiClient.js';
import { refreshHanlinCards } from '../data/refreshHanlinCards.js';
import { HERE_WE_GO_DECKS, getHereWeGoCards, getHereWeGoDeck } from '../data/hanlinHereWeGoWords.js';
import HereWeGoBrowser from '../components/HereWeGoBrowser.jsx';
import { HOORAY_DECKS, HOORAY_SOURCE, getHoorayCards } from '../data/hanlinHoorayWords.js';
import { readSrsSession } from '../data/cardSpeaking.js';
import { practiceText } from './handwriting/practice.js';
import { normalizeCardExample } from '../data/vocabularyCardText.js';
import { preloadWordIllustrationImages, primeWordIllustrations, useWordIllustrationState, WordIllustrationGallery } from '../components/WordIllustrations.jsx';
import { serviceErrorMessage } from '../lib/serviceErrors.js';
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  VOCABULARY_TOPIC_TARGET,
  VOCABULARY_TOPICS,
  countWeakVocabularyCards,
  filterCardsByTopic,
  getCardTopic,
  getVocabularyTopicCatalog,
  mergeUniqueWordCards,
  selectVocabularyTopicRound,
} from "../data/vocabularyTopics.js";
import { KANG_HSUAN_ELEMENTARY_GRADES, getKangHsuanCardsForGrade } from "../data/kangHsuanElementaryWords.js";

const HANLIN_DECKS = [...HOORAY_DECKS.map(deck=>({...deck,series:'Hooray'})), ...HERE_WE_GO_DECKS];
const getHanlinDeck = id => getHereWeGoDeck(id) || HANLIN_DECKS.find(item=>item.id===id);
const getHanlinCards = id => id.startsWith('hanlin-here-we-go-') ? getHereWeGoCards(id) : getHoorayCards(id);
const _kidDictCache = new Map();
const KID_DICT_CACHE_VERSION = 2;
const HAS_CJK = /[\u3400-\u9fff]/;
const HAS_LATIN = /[a-z]/i;


function yahooDictionaryUrl(word){
  return `https://tw.dictionary.search.yahoo.com/search?p=${encodeURIComponent(String(word||"").trim())}`;
}

function extractJson(text){
  let s=String(text||"").trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```\s*$/,"");
  const a=s.indexOf("{");const b=s.lastIndexOf("}");
  if(a>=0&&b>a)s=s.slice(a,b+1);
  return JSON.parse(s);
}

function partOfSpeechToZh(pos){
  const labels={n:"名詞",noun:"名詞",v:"動詞",verb:"動詞",adj:"形容詞",adjective:"形容詞",adv:"副詞",adverb:"副詞",prep:"介系詞",preposition:"介系詞",conj:"連接詞",conjunction:"連接詞",pron:"代名詞",pronoun:"代名詞",interj:"感嘆詞",int:"感嘆詞",num:"數詞",det:"限定詞"};
  const parts=String(pos||"").toLowerCase().split(/[^a-z]+/).map(part=>labels[part]).filter(Boolean);
  return [...new Set(parts)].join("／")||"單字";
}

export function normalizeKidDictionary(raw={},word,meaning,pos){
  const pickArr=v=>Array.isArray(v)?v.filter(Boolean).slice(0,6):[];
  return {
    word:raw.word||word,
    headlineZh:raw.headlineZh||meaning,
    shortMeaning:raw.shortMeaning||meaning,
    kidExplanation:raw.kidExplanation||`${word} 的意思是「${meaning}」。`,
    partOfSpeechZh:raw.partOfSpeechZh||partOfSpeechToZh(pos),
    forms:pickArr(raw.forms).map(x=>({word:x.word||"",note:x.note||x.zh||""})).filter(x=>x.word||x.note),
    collocations:pickArr(raw.collocations).map(x=>({phrase:x.phrase||"",zh:x.zh||x.note||""})).filter(x=>x.phrase||x.zh),
    examples:pickArr(raw.examples).map(x=>({en:x.en||"",zh:x.zh||""})).filter(x=>x.en||x.zh).slice(0,3),
    synonyms:pickArr(raw.synonyms).map(x=>({word:x.word||"",zh:x.zh||""})).filter(x=>x.word||x.zh).slice(0,5),
    tips:pickArr(raw.tips).map(String).slice(0,3),
  };
}

export function validateKidDictionary(data){
  if(!data||typeof data!=="object")return false;
  const requiredZh=[data.headlineZh,data.shortMeaning,data.kidExplanation,data.partOfSpeechZh];
  if(requiredZh.some(value=>!HAS_CJK.test(String(value||""))))return false;
  if(!HAS_LATIN.test(String(data.word||"")))return false;
  const arrays=["forms","collocations","examples","synonyms","tips"];
  if(arrays.some(key=>!Array.isArray(data[key])))return false;
  if(data.forms.some(item=>item?.note&&!HAS_CJK.test(String(item.note))))return false;
  if(data.collocations.some(item=>!HAS_LATIN.test(String(item?.phrase||""))||(item?.zh&&!HAS_CJK.test(String(item.zh)))))return false;
  if(data.examples.some(item=>!HAS_LATIN.test(String(item?.en||""))||!HAS_CJK.test(String(item?.zh||""))))return false;
  if(data.synonyms.some(item=>!HAS_LATIN.test(String(item?.word||""))||(item?.zh&&!HAS_CJK.test(String(item.zh)))))return false;
  if(data.tips.some(item=>!HAS_CJK.test(String(item||""))))return false;
  return true;
}

async function generateKidDictionary(word,meaning,pos,level,apiKey,provider){
  const cleanKey=String(word||"").trim().toLowerCase();
  const key=`v${KID_DICT_CACHE_VERSION}:${level}:${cleanKey}`;
  const storageKey=`kid_dict_v${KID_DICT_CACHE_VERSION}_${encodeURIComponent(`${level}:${cleanKey}`)}`;
  if(!cleanKey||!aiReady(provider,apiKey))return null;
  if(_kidDictCache.has(key)){
    const cached=_kidDictCache.get(key);
    if(validateKidDictionary(cached))return cached;
    _kidDictCache.delete(key);
  }
  try{
    const cached=localStorage.getItem(storageKey);
    if(cached){
      const obj=JSON.parse(cached);
      if(validateKidDictionary(obj)){
        _kidDictCache.set(key,obj);
        return obj;
      }
      localStorage.removeItem(storageKey);
    }
  }catch{}
  const levelName=level==="elementary"?"國小":level==="junior"?"國中":"高中";
  const prompt=`你是台灣英文老師。請為 ${levelName} 學生製作小朋友友善的英漢字典卡。

單字: ${word}
目前中文釋義: ${meaning}
詞性: ${pos}

要求:
- 所有 headlineZh、shortMeaning、kidExplanation、partOfSpeechZh、note、zh、tips 欄位都必須使用台灣繁體中文。
- 除英文單字、搭配與例句外，不得出現葡萄牙文、西班牙文或其他語言。
- 語氣簡單清楚，適合學生自學。
- 不要給太艱深、宗教、成人或太抽象的解釋。
- 英文例句要短、自然、生活化。
- 常見搭配要像 Yahoo 字典一樣實用。
- 只回傳 JSON，不要 markdown。

JSON 格式:
{
  "word": "${word}",
  "headlineZh": "最常用中文意思",
  "shortMeaning": "一句話中文意思",
  "kidExplanation": "用小朋友懂的方式解釋",
  "partOfSpeechZh": "名詞/動詞/形容詞...",
  "forms": [{"word":"變化形","note":"中文說明"}],
  "collocations": [{"phrase":"英文搭配","zh":"中文意思"}],
  "examples": [{"en":"English sentence.","zh":"中文翻譯"}],
  "synonyms": [{"word":"similar word","zh":"中文意思"}],
  "tips": ["學習提醒"]
}`;
  let lastError;
  const models=aiModels(provider);
  for(const model of models){
    try{
      const {text}=await requestLesson("dictionary",{provider,apiKey,model},prompt,{maxOutputTokens:900,temperature:0.25,responseMimeType:"application/json"});
      if(!text)continue;
      const parsed=normalizeKidDictionary(extractJson(text),word,meaning,pos);
      if(!validateKidDictionary(parsed))continue;
      _kidDictCache.set(key,parsed);
      try{localStorage.setItem(storageKey,JSON.stringify(parsed))}catch{}
      return parsed;
    }catch(error){lastError=error;if(error.noRetry)throw error;}
  }
  throw lastError || new Error("AI dictionary generation failed");
}

const RATING_STATS=[["again","🌱","再看看","#E24B4A"],["hard","🤔","有點難","#BA7517"],["good","😊","記住了","#1D9E75"],["easy","🌟","很熟悉","#185FA5"]];
const weakCountFor=(weakWords,word)=>{const key=String(word||"").trim().toLowerCase();return Math.max(0,...(Array.isArray(weakWords)?weakWords:[]).filter(item=>String(item?.w||"").trim().toLowerCase()===key).map(item=>Number(item?.n)||0))};

// Floating sparkles on card background
function CardSparkles({color}){
  const ps=useMemo(()=>Array.from({length:6},(_,i)=>({
    id:i,x:15+Math.random()*70,y:10+Math.random()*80,
    s:Math.random()*8+4,d:Math.random()*3+2,
    dl:Math.random()*2,
    em:["✨","⭐","🌟","💫","🌸","🦋"][i%6]
  })),[]);
  return(<div style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"hidden",borderRadius:16}}>
    {ps.map(p=><div key={p.id} style={{position:"absolute",left:`${p.x}%`,top:`${p.y}%`,fontSize:p.s,animation:`sparkleFloat ${p.d}s ${p.dl}s ease-in-out infinite`,opacity:.3}}>{p.em}</div>)}
  </div>);
}

// Mascot reaction
function Mascot({mood}){
  const faces={idle:"🐝",happy:"🐝✨",great:"🐝🎉",sad:"🐝💧",think:"🐝🤔"};
  return(<div style={{position:"absolute",top:8,right:12,fontSize:22,animation:mood==="happy"||mood==="great"?"mascotJump .5s ease-out":"mascotIdle 2s ease-in-out infinite",zIndex:1}}>{faces[mood]||faces.idle}</div>);
}

function VocabularyTopicPicker({lv,levelPools,poolSources,weakWords,onBack,onStart,onStartKangHsuan,onStartHanlin,LV,S,Hdr}){
  const c=LV[lv];
  const levelCards=levelPools[lv]||[];
  const catalog=getVocabularyTopicCatalog(levelCards).map(topic=>({
    ...topic,
    weakCount:countWeakVocabularyCards(filterCardsByTopic(levelCards,topic.id),weakWords),
  }));
  const gaps=catalog.filter(topic=>topic.id!=="all"&&topic.status!=="ready");
  const recommended=[...catalog].filter(topic=>topic.id!=="all"&&topic.weakCount>0).sort((a,b)=>b.weakCount-a.weakCount||b.count-a.count)[0]||null;
  const kangHsuanCatalog=lv==="elementary"?KANG_HSUAN_ELEMENTARY_GRADES.map(grade=>{
    const words=getKangHsuanCardsForGrade(levelCards,grade.grade);
    return{...grade,count:words.length,weakCount:countWeakVocabularyCards(words,weakWords)};
  }):[];
  const sourceLabel=poolSources?.[lv]==="hybrid"?"完整字庫已就緒":"離線字庫可使用";
  return(<div className="srs-topic-page" style={{"--topic-accent":c.cl,"--topic-accent-2":c.ac,"--topic-soft":c.bg,"--topic-card":S.bg1,"--topic-surface":S.bg2,"--topic-border":S.bd,"--topic-text":S.t1,"--topic-muted":S.t2,"--topic-faint":S.t3}}>
    <Hdr t="🃏 類型複習" onBack={onBack} cl={c.cl}/>
    <section className="srs-topic-overview" data-testid="srs-topic-overview" aria-labelledby="srs-topic-title">
      <div className="srs-topic-overview-main">
        <div className="srs-topic-overview-icon">🧭</div>
        <div className="srs-topic-overview-copy">
          <h2 id="srs-topic-title">今天想練哪一類？</h2>
          <div className="srs-topic-meta"><strong>{c.ic} {c.l}</strong><span>{levelCards.length} 個單字</span><span>每輪 {VOCABULARY_TOPIC_TARGET} 張</span><span>{sourceLabel}</span></div>
        </div>
      </div>
      {gaps.length===0?<p className="srs-topic-status-note is-good">✅ 所有主題都能開始練習，每一類都有至少 {VOCABULARY_TOPIC_TARGET} 個單字。</p>:<p className="srs-topic-status-note">📋 仍建議補充：{gaps.map(topic=>`${topic.label} ${topic.count} 字${topic.gap?`（缺 ${topic.gap}）`:""}`).join("、")}。</p>}
      {recommended&&<div className="srs-topic-focus"><p>🎯 建議先練：{recommended.label}（{recommended.weakCount} 個待加強），系統會優先排入本輪。</p><button type="button" onClick={()=>onStart(recommended.id)} aria-label={`開始複習推薦主題：${recommended.label}`}>立即練 {recommended.label} →</button></div>}
    </section>
    <div className="srs-topic-grid">
      {catalog.map(topic=>{const disabled=!topic.ready;const baseStatus=topic.id==="all"?"完整字庫":topic.status==="ready"?"數量充足":topic.status==="limited"?`可練習 · 尚缺 ${topic.gap} 字`:topic.count?`僅 ${topic.count} 字 · 待補`:"尚無單字 · 待補";const statusText=topic.weakCount?`🎯 ${topic.weakCount} 個待加強 · ${baseStatus}`:baseStatus;return <button type="button" key={topic.id} disabled={disabled} onClick={()=>onStart(topic.id)} className={`srs-topic-card is-${topic.status}${topic.weakCount?" has-weak":""}`} aria-label={`${topic.label}，${topic.count} 個單字${topic.weakCount?`，${topic.weakCount} 個待加強`:""}${disabled?"，目前單字不足":""}`}>
        <span className="srs-topic-icon">{topic.icon}</span>
        <span className="srs-topic-copy"><b>{topic.label}</b><small>{topic.description}</small></span>
        <span className="srs-topic-count"><strong>{topic.count}</strong><small>個單字</small></span>
        <span className="srs-topic-status">{statusText}</span>
      </button>})}
    </div>
    {lv==="elementary"&&<section className="srs-kanghsuan-section" aria-labelledby="srs-kanghsuan-title">
      <div className="srs-kanghsuan-heading"><div><h3 id="srs-kanghsuan-title">📚 康軒年級單字</h3><p>按年級練習公開整理的康軒版單字，每輪抽 {VOCABULARY_TOPIC_TARGET} 張。</p></div><span>1–6 年級</span></div>
      <div className="srs-kanghsuan-grid">{kangHsuanCatalog.map(grade=>{
        const disabled=grade.count===0;
        return <button type="button" key={grade.id} disabled={disabled} onClick={()=>onStartKangHsuan(grade.grade)} className={`srs-kanghsuan-card${grade.weakCount?" has-weak":""}`} aria-label={`開始康軒${grade.label}，${grade.count} 個單字${grade.weakCount?`，${grade.weakCount} 個待加強`:""}`}>
          <span className="srs-kanghsuan-icon">{grade.icon}</span><span className="srs-kanghsuan-copy"><b>康軒 · {grade.label}</b><small>{grade.books.join("、")}</small></span><span className="srs-kanghsuan-count"><strong>{grade.count}</strong><small>字</small></span><span className="srs-kanghsuan-status">{grade.weakCount?`🎯 ${grade.weakCount} 個待加強`:disabled?"尚無單字":"開始練習 →"}</span>
        </button>;
      })}</div>
      <p className="srs-kanghsuan-note">詞表依公開康軒教材資料整理；學校採用系列與學年度可能不同。卡片例句沿用 EnglishGo 詞庫或自編句。</p>
    </section>}
    {lv==="elementary"&&<section className="srs-kanghsuan-section" aria-labelledby="srs-hooray-title">
      <div className="srs-kanghsuan-heading"><div><h3 id="srs-hooray-title">📚 翰林 Hooray 單字</h3><p>Hooray 1–2 · ABC Review，52 個圖像單字，每輪抽 {VOCABULARY_TOPIC_TARGET} 張。</p></div><span>低年級</span></div>
      <div className="srs-kanghsuan-grid">{HOORAY_DECKS.map(meta=>{const words=getHoorayCards(meta.id);const weak=countWeakVocabularyCards(words,weakWords);return <button type="button" key={meta.id} className={`srs-kanghsuan-card${weak?" has-weak":""}`} onClick={()=>onStartHanlin(meta.id)} aria-label={`開始翰林 Hooray ${meta.label}，${words.length} 個單字`}>
        <span className="srs-kanghsuan-icon">{meta.icon}</span><span className="srs-kanghsuan-copy"><b>{meta.label}</b><small>圖片 · 英文例句 · 中文翻譯</small></span><span className="srs-kanghsuan-count"><strong>{words.length}</strong><small>字</small></span><span className="srs-kanghsuan-status">{weak?`🎯 ${weak} 個待加強`:"開始練習 →"}</span>
      </button>})}</div>
      <p className="srs-kanghsuan-note">依<a href={HOORAY_SOURCE} target="_blank" rel="noreferrer">公開 Hooray 1–2 ABC 複習詞表</a>整理，例句為 EnglishGo 自編。此區為 ABC 複習範圍，非全系列逐課詞表。圖片採用 EnglishGo 原創水彩情境插畫。</p>
    </section>}
    {lv==="elementary"&&<section className="srs-kanghsuan-section" aria-labelledby="srs-here-we-go-title">
      <div className="srs-kanghsuan-heading"><div><h3 id="srs-here-we-go-title">📚 翰林 Here We Go! 單字</h3><p>第 1–8 冊主題、發音與補充字詞，圖片搭配雙語例句，每輪抽 {VOCABULARY_TOPIC_TARGET} 張。</p></div><span>依冊次</span></div>
      <div className="srs-kanghsuan-grid">{HERE_WE_GO_DECKS.map(meta=>{const words=getHereWeGoCards(meta.id);const weak=countWeakVocabularyCards(words,weakWords);return <button type="button" key={meta.id} className={`srs-kanghsuan-card${weak?" has-weak":""}`} onClick={()=>onStartHanlin(meta.id)} aria-label={`開始翰林 Here We Go! ${meta.label}，${words.length} 個單字`}>
        <span className="srs-kanghsuan-icon">{meta.icon}</span><span className="srs-kanghsuan-copy"><b>Here We Go! · {meta.label}</b><small title={meta.description}>{meta.description}</small></span><span className="srs-kanghsuan-count"><strong>{words.length}</strong><small>字／片語</small></span><span className="srs-kanghsuan-status">{weak?`🎯 ${weak} 個待加強`:"開始練習 →"}</span>
      </button>})}</div>
      <HereWeGoBrowser onStart={onStartHanlin}/><p className="srs-kanghsuan-note">依跨年度公開詞表與學校課程計畫整理，已補充發音例字、認識字、數字及部分節慶文化字詞，例句沿用 EnglishGo 詞庫或自編。不是 115 學年度逐頁核定完整版；各校使用版本及進度可能不同。</p>
      <details className="srs-kanghsuan-note"><summary>查看收錄範圍與來源</summary>{HERE_WE_GO_DECKS.map(meta=><div key={meta.id}><p><a href={meta.source} target="_blank" rel="noreferrer">{meta.label} · {meta.scope}</a><br/>{meta.categories.join('、')}</p>{meta.supplementalSources.map(source=><p key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></p>)}</div>)}<p>第 1–4 冊補齊公開中譯表列出的應用、認識與音韻字彙（含人名）；第 5–8 冊依計畫中明列的字詞補充，節慶文化與課文延伸字仍可能有未列出的內容。人名以 EnglishGo 原創人物情境搭配例句，不代表教材官方角色造型。</p><p>圖片延續 EnglishGo 國小單字卡的水彩與鉛筆插畫風格，並與雙語例句對應。</p></details>
    </section>}
    <div className="srs-topic-legend"><span><i className="ready"/>20 字以上：充足</span><span><i className="limited"/>5–19 字：可練習，建議補充</span><span><i className="missing"/>少於 5 字：暫不開放</span></div>
    <style>{`
      .srs-topic-page{padding-bottom:20px;color:var(--topic-text)}
      .srs-topic-overview{padding:15px 16px;margin-bottom:12px;border:1px solid color-mix(in srgb,var(--topic-accent) 24%,var(--topic-border));border-radius:18px;background:linear-gradient(135deg,var(--topic-soft),var(--topic-card));box-shadow:0 12px 30px rgba(20,66,52,.07)}
      .srs-topic-overview-main{display:flex;align-items:center;gap:12px}.srs-topic-overview-icon{width:46px;height:46px;flex:0 0 46px;display:grid;place-items:center;border-radius:15px;background:color-mix(in srgb,var(--topic-accent) 12%,var(--topic-card));font-size:28px;line-height:1}.srs-topic-overview-copy{min-width:0}.srs-topic-overview h2{margin:0 0 7px;font-size:20px;color:var(--topic-text)}
      .srs-topic-meta{display:flex;flex-wrap:wrap;gap:6px}.srs-topic-meta span,.srs-topic-meta strong{padding:3px 8px;border-radius:999px;background:color-mix(in srgb,var(--topic-card) 82%,transparent);color:var(--topic-muted);font-size:11px;line-height:1.45}.srs-topic-meta strong{background:color-mix(in srgb,var(--topic-accent) 13%,var(--topic-card));color:var(--topic-accent);font-weight:900}
      .srs-topic-status-note{margin:10px 0 0;font-size:12px;line-height:1.65;color:color-mix(in srgb,#EF9F27 40%,var(--topic-text))}.srs-topic-status-note.is-good{color:color-mix(in srgb,var(--topic-accent) 30%,var(--topic-text))}
      .srs-topic-focus{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px;padding:9px 10px;border:1px solid color-mix(in srgb,#EF9F27 44%,var(--topic-border));border-radius:12px;background:color-mix(in srgb,#EF9F27 12%,var(--topic-card))}.srs-topic-focus p{margin:0;color:color-mix(in srgb,#EF9F27 72%,var(--topic-text));font-size:12px;line-height:1.55;font-weight:800}.srs-topic-focus button{flex:0 0 auto;min-height:38px;padding:7px 11px;border:0;border-radius:10px;background:color-mix(in srgb,#8A5A00 78%,var(--topic-accent));color:#fff;font:inherit;font-size:12px;font-weight:900;cursor:pointer}
      .srs-topic-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .srs-topic-card{position:relative;min-width:0;min-height:112px;padding:15px 14px 34px;border:1px solid var(--topic-border);border-radius:18px;background:var(--topic-card);color:var(--topic-text);font:inherit;text-align:left;cursor:pointer;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:11px;align-items:center;box-shadow:0 10px 24px rgba(20,66,52,.06);transition:transform .15s ease,border-color .15s ease,box-shadow .15s ease}
      .srs-topic-card:not(:disabled):hover{transform:translateY(-2px);border-color:var(--topic-accent);box-shadow:0 14px 30px rgba(20,66,52,.12)}
      .srs-topic-card:focus-visible,.srs-topic-focus button:focus-visible{outline:3px solid color-mix(in srgb,var(--topic-accent) 48%,transparent);outline-offset:3px}
      .srs-topic-card.has-weak{border-color:color-mix(in srgb,#EF9F27 58%,var(--topic-border))}.srs-topic-card.has-weak .srs-topic-status{background:#FFF3CD;color:#8A5A00}
      .srs-topic-card:disabled{cursor:not-allowed;opacity:.62;background:var(--topic-surface)}
      .srs-topic-icon{font-size:34px;line-height:1}.srs-topic-copy{min-width:0;display:flex;flex-direction:column;gap:4px}.srs-topic-copy b{font-size:16px}.srs-topic-copy small{font-size:11px;line-height:1.5;color:var(--topic-muted)}
      .srs-topic-count{text-align:right;display:flex;flex-direction:column}.srs-topic-count strong{font-size:24px;color:var(--topic-accent);line-height:1}.srs-topic-count small{margin-top:3px;font-size:10px;color:var(--topic-faint)}
      .srs-topic-status{position:absolute;left:14px;bottom:10px;border-radius:999px;padding:3px 8px;background:color-mix(in srgb,var(--topic-accent) 10%,var(--topic-card));color:var(--topic-accent);font-size:10px;font-weight:900}.srs-topic-card.is-limited .srs-topic-status{background:#FFF3CD;color:#8A5A00}.srs-topic-card.is-missing .srs-topic-status{background:#FCEBEB;color:#A12B2A}
      .srs-kanghsuan-section{margin-top:16px;padding:15px;border:1px solid color-mix(in srgb,var(--topic-accent) 24%,var(--topic-border));border-radius:18px;background:linear-gradient(145deg,var(--topic-soft),var(--topic-card))}.srs-kanghsuan-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:11px}.srs-kanghsuan-heading h3{margin:0;font-size:17px;color:var(--topic-text)}.srs-kanghsuan-heading p{margin:4px 0 0;font-size:12px;line-height:1.5;color:var(--topic-muted)}.srs-kanghsuan-heading>span{flex:0 0 auto;padding:4px 9px;border-radius:999px;background:color-mix(in srgb,var(--topic-accent) 12%,var(--topic-card));color:var(--topic-accent);font-size:11px;font-weight:900}.srs-kanghsuan-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.srs-kanghsuan-card{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:9px;min-width:0;min-height:92px;padding:12px 12px 32px;border:1px solid var(--topic-border);border-radius:14px;background:var(--topic-card);color:var(--topic-text);font:inherit;text-align:left;cursor:pointer;transition:transform .15s ease,border-color .15s ease}.srs-kanghsuan-card:not(:disabled):hover{transform:translateY(-2px);border-color:var(--topic-accent)}.srs-kanghsuan-card:focus-visible{outline:3px solid color-mix(in srgb,var(--topic-accent) 48%,transparent);outline-offset:2px}.srs-kanghsuan-card:disabled{cursor:not-allowed;opacity:.58}.srs-kanghsuan-card.has-weak{border-color:#EF9F27}.srs-kanghsuan-icon{font-size:26px}.srs-kanghsuan-copy{display:flex;min-width:0;flex-direction:column;gap:4px}.srs-kanghsuan-copy b{font-size:14px}.srs-kanghsuan-copy small{overflow:hidden;color:var(--topic-muted);font-size:10px;line-height:1.4;text-overflow:ellipsis;white-space:nowrap}.srs-kanghsuan-count{text-align:right}.srs-kanghsuan-count strong{display:block;color:var(--topic-accent);font-size:21px;line-height:1}.srs-kanghsuan-count small{font-size:10px;color:var(--topic-faint)}.srs-kanghsuan-status{position:absolute;left:11px;bottom:8px;color:var(--topic-accent);font-size:10px;font-weight:900}.srs-kanghsuan-card.has-weak .srs-kanghsuan-status{color:#8A5A00}.srs-kanghsuan-note{margin:10px 1px 0;color:var(--topic-faint);font-size:10px;line-height:1.55}
      .srs-topic-legend{display:flex;flex-wrap:wrap;gap:8px 14px;margin-top:12px;padding:0 3px;color:var(--topic-faint);font-size:11px}.srs-topic-legend span{display:flex;align-items:center;gap:5px}.srs-topic-legend i{width:8px;height:8px;border-radius:50%;background:#1D9E75}.srs-topic-legend i.limited{background:#EF9F27}.srs-topic-legend i.missing{background:#E24B4A}
      @media(max-width:900px){.srs-kanghsuan-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:620px){.srs-topic-overview{padding:13px}.srs-topic-overview-main{align-items:flex-start}.srs-topic-overview-icon{width:40px;height:40px;flex-basis:40px;border-radius:13px;font-size:24px}.srs-topic-overview h2{font-size:17px}.srs-topic-meta{gap:5px}.srs-topic-grid{grid-template-columns:1fr}.srs-topic-card{min-height:104px}.srs-topic-focus{align-items:stretch;flex-direction:column}.srs-topic-focus button{width:100%;min-height:44px}.srs-kanghsuan-section{padding:12px}.srs-kanghsuan-grid{grid-template-columns:1fr}.srs-kanghsuan-card{min-height:82px}}
    `}</style>
  </div>);
}

// ═══ SRS FLASHCARD (Gamified) ═══════════════════════════════════

function withSrsLearningCursor(deck){
  const validId=typeof deck.learningSessionId==="string"&&deck.learningSessionId.length>0&&deck.learningSessionId.length<=80;
  const learningSessionId=validId?deck.learningSessionId:(globalThis.crypto?.randomUUID?.()||`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  const attempts=Object.values(deck.stats||{}).reduce((total,value)=>total+(Number.isInteger(value)&&value>0?value:0),0);
  return {...deck,learningSessionId,learningCursor:Math.max(attempts,Number.isInteger(deck.learningCursor)&&deck.learningCursor>=0?deck.learningCursor:0)};
}

export default function SRS({lv,onBack,onXp,onDone,onLearningEvent,trackWeak,sharedWord,provider,apiKey,weakWords=[],customCards=null,customSource="",resumeSession=null,onSessionChange,onPracticeSpeaking,onPracticeWriting,onOpenSettings,doneAction=null,deps}){
  const {V,LV,S,fetchCloudVocab,fetchCloudVocabularyCatalog,fetchCloudWord,findAnyWord,loadExtraWords,enrichVocabularyCard=(card)=>card,shuffleCopy,sortCardsForStudy,createDeck:buildDeck,rateDeck,getWordImg,preloadImgs,isPlaceholderExample,exampleCache:_exampleCache,generateExample,preloadTts,speak,speakWebSpeech,regenerateSpeech,speechTimer,playSound,triggerRewardBurst,parseCSV,shareLine,Hdr,Confetti}=deps;
  const createDeck=items=>withSrsLearningCursor(buildDeck(items));
  const built=V[lv];const[cards,setCards]=useState([]);const[deck,setDeck]=useState(()=>createDeck([]));const[flip,setFlip]=useState(false);const[info,setInfo]=useState(false);const[loading,setLoading]=useState(true);const[src,setSrc]=useState("built-in");const c=LV[lv];const fr=useRef();const completedRef=useRef(false);
  const[levelPools,setLevelPools]=useState(()=>Object.fromEntries(Object.keys(V).map(level=>[level,mergeUniqueWordCards(V[level]||[])])));
  const[poolSources,setPoolSources]=useState(()=>Object.fromEntries(Object.keys(V).map(level=>[level,"local"])));
  const[selectedTopic,setSelectedTopic]=useState(null);
  const[combo,setCombo]=useState(0);const[maxCombo,setMaxCombo]=useState(0);const[comboAnim,setComboAnim]=useState(false);const[showConfetti,setShowConfetti]=useState(false);const[flipAnim,setFlipAnim]=useState(false);const[mascotMood,setMascotMood]=useState("idle");
  const[allowAutoExamples]=useState(provider!=="openai");
  const[requestedExample,setRequestedExample]=useState(null);
  const[dictProvider,setDictProvider]=useState(null);
  const[exampleError,setExampleError]=useState("");const[exampleRetry,setExampleRetry]=useState(0);const[dictRetry,setDictRetry]=useState(0);
  const requestDictionary=()=>{setDictProvider(provider);setDictRetry(n=>n+1)};
  const[undoStack,setUndoStack]=useState([]);
  const rewardedRef=useRef({sessionId:"",cards:new Set()}),undoRef=useRef(null);
  const[mediaError,setMediaError]=useState("");
  const[failedIllustrations,setFailedIllustrations]=useState([]);
  const[dictOpen,setDictOpen]=useState(false);
  const[dictData,setDictData]=useState(null);const[dictLoading,setDictLoading]=useState(false);const[dictError,setDictError]=useState("");
  const[aiExampleResult,setAiExampleResult]=useState(null);
  const[actionNotice,setActionNotice]=useState("");
  const dictionaryActionRef=useRef(null),dictionaryPanelRef=useRef(null);
  const[exampleLoading,setExampleLoading]=useState(false);
  useEffect(()=>{let active=true;(async()=>{setLoading(true);completedRef.current=false;setFlip(false);setFlipAnim(false);setCombo(0);setMaxCombo(0);setSelectedTopic(null);const extra=await loadExtraWords();if(!active)return;let pools=Object.fromEntries(Object.keys(V).map(level=>[level,mergeUniqueWordCards((V[level]||[]).map(card=>enrichVocabularyCard(card,level)),extra[level]||[])]));setLevelPools(pools);setPoolSources(Object.fromEntries(Object.keys(V).map(level=>[level,"local"])));const restored=readSrsSession(resumeSession,lv);if(restored){if(!customCards?.length&&!sharedWord&&typeof fetchCloudVocabularyCatalog==="function"){const cloud=await fetchCloudVocabularyCatalog(lv);if(!active)return;pools={...pools,[lv]:mergeUniqueWordCards(pools[lv]||[],cloud||[])};setLevelPools(pools);setPoolSources(sources=>({...sources,[lv]:cloud?.length?"hybrid":"local"}))}setCards(refreshHanlinCards(restored.cards,restored.selectedTopic).map(card=>enrichVocabularyCard(card,lv)));setDeck(restored.deck);setSelectedTopic(restored.selectedTopic);setSrc(restored.src||"單字複習");setFlip(restored.flip);setCombo(restored.combo);setMaxCombo(restored.maxCombo);completedRef.current=restored.deck.queue.length===0;setLoading(false);return}if(Array.isArray(customCards)&&customCards.length){const ordered=sortCardsForStudy(customCards.map(card=>enrichVocabularyCard(card,lv)),weakWords,sharedWord);setCards(ordered);setDeck(createDeck(ordered));setSelectedTopic("direct");setSrc(customSource||`考試範圍 (${ordered.length}字)`);setLoading(false);return}if(!sharedWord){const cloud=typeof fetchCloudVocabularyCatalog==="function"?await fetchCloudVocabularyCatalog(lv):null;if(!active)return;pools={...pools,[lv]:mergeUniqueWordCards(pools[lv]||[],cloud||[])};setLevelPools(pools);setPoolSources(sources=>({...sources,[lv]:cloud?.length?"hybrid":"local"}));setCards([]);setDeck(createDeck([]));setSrc(`${LV[lv].l}分類字庫`);setLoading(false);return}const cloud=await fetchCloudVocab(lv,20);if(!active)return;if(cloud&&cloud.length>0){
    // If sharedWord, put it first in the deck
    let ordered=cloud;
    if(sharedWord){const si=cloud.findIndex(w=>w.w.toLowerCase()===sharedWord.toLowerCase());if(si>0){ordered=[cloud[si],...cloud.slice(0,si),...cloud.slice(si+1)]}else if(si<0){
      // Word not in cloud batch, try to fetch it specifically
      const w=await fetchCloudWord(lv,sharedWord);
      if(!active)return;
      if(w)ordered=[w,...cloud.slice(0,19)];
      else{const local=await findAnyWord(lv,sharedWord);if(!active)return;if(local)ordered=[local,...cloud.slice(0,19)]}
    }}
    ordered=sortCardsForStudy(ordered,weakWords,sharedWord);
    setCards(ordered);setDeck(createDeck(ordered));setSelectedTopic("direct");setSrc(`cloud (${ordered.length}字)`);
  }else{let base=pools[lv]||built;const target=await findAnyWord(lv,sharedWord);if(!active)return;if(target){const key=String(target.w).toLowerCase();base=[target,...base.filter(w=>String(w.w).toLowerCase()!==key)]}const ordered=sortCardsForStudy(base.slice(0,20),weakWords,sharedWord);setCards(ordered);setDeck(createDeck(ordered));setSelectedTopic("direct");setSrc("built-in ("+ordered.length+"字)")}setLoading(false)})();return()=>{active=false}},[lv,sharedWord,customCards,customSource,resumeSession]);
  const topicCatalog=getVocabularyTopicCatalog(levelPools[lv]||[]);
  const selectedKangHsuanGrade=KANG_HSUAN_ELEMENTARY_GRADES.find(grade=>grade.id===selectedTopic);
  const selectedHanlinDeck=getHanlinDeck(selectedTopic);
  const selectedTopicMeta=VOCABULARY_TOPICS.find(topic=>topic.id===selectedTopic)||(selectedHanlinDeck?{...selectedHanlinDeck,label:`翰林 ${selectedHanlinDeck.series} · ${selectedHanlinDeck.label}`} : null)||(selectedKangHsuanGrade?{id:selectedKangHsuanGrade.id,icon:"📚",label:`康軒 · ${selectedKangHsuanGrade.label}`} : null);
  const studyActive=selectedTopic!==null;
  useEffect(()=>{
    if(loading)return;
    onSessionChange?.(studyActive?{version:1,level:lv,cards,deck,selectedTopic,src,flip,combo,maxCombo}:null);
  },[loading,studyActive,lv,cards,deck,selectedTopic,src,flip,combo,maxCombo,onSessionChange]);
  useEffect(()=>{if(typeof document==="undefined")return undefined;const reset=()=>{document.documentElement.scrollTop=0;document.body.scrollTop=0;if(typeof window!=="undefined"&&!/jsdom/i.test(window.navigator?.userAgent||""))window.scrollTo({top:0,left:0,behavior:"auto"})};reset();const frame=typeof requestAnimationFrame==="function"?requestAnimationFrame(reset):null;return()=>{if(frame!==null&&typeof cancelAnimationFrame==="function")cancelAnimationFrame(frame)}},[studyActive,lv,loading]);
  const startTopic=topicId=>{const option=topicCatalog.find(topic=>topic.id===topicId);if(!option?.ready)return;const matches=filterCardsByTopic(levelPools[lv]||[],topicId);const picked=selectVocabularyTopicRound(matches,{weakWords});const ordered=sortCardsForStudy(picked,weakWords,sharedWord);completedRef.current=false;setCards(ordered);setDeck(createDeck(ordered));setSelectedTopic(topicId);setSrc(`${LV[lv].l} · ${option.label} (${matches.length}字中抽 ${ordered.length}字)`);setFlip(false);setFlipAnim(false);setInfo(false);setCombo(0);setMaxCombo(0);setShowConfetti(false)};
  const startKangHsuanGrade=grade=>{const meta=KANG_HSUAN_ELEMENTARY_GRADES.find(item=>item.grade===Number(grade));if(!meta||lv!=="elementary")return;const matches=getKangHsuanCardsForGrade(levelPools.elementary||[],meta.grade);if(!matches.length)return;const picked=selectVocabularyTopicRound(matches,{weakWords});const ordered=sortCardsForStudy(picked,weakWords,sharedWord);completedRef.current=false;setCards(ordered);setDeck(createDeck(ordered));setSelectedTopic(meta.id);setSrc(`康軒 · ${meta.label}（${matches.length} 字中抽 ${ordered.length} 張）`);setFlip(false);setFlipAnim(false);setInfo(false);setCombo(0);setMaxCombo(0);setShowConfetti(false)};
  const startHanlin=(id,previousWords=[])=>{if(lv!=="elementary")return;const meta=getHanlinDeck(id);if(!meta)return;const matches=getHanlinCards(id).map(card=>enrichVocabularyCard(card,lv));if(!matches.length)return;const next=sortCardsForStudy(selectVocabularyTopicRound(matches,{weakWords,previousWords}),weakWords,sharedWord);completedRef.current=false;setCards(next);setDeck(createDeck(next));setSelectedTopic(id);setSrc(`翰林 ${meta.series} · ${meta.label}（${matches.length} 字中抽 ${next.length} 張）`);setFlip(false);setFlipAnim(false);setInfo(false);setCombo(0);setMaxCombo(0);setShowConfetti(false)};
  const leaveStudy=()=>{if(selectedTopicMeta||selectedKangHsuanGrade){setSelectedTopic(null);setCards([]);setDeck(createDeck([]));setFlip(false);setFlipAnim(false);setShowConfetti(false);completedRef.current=false;return}onBack()};
  const cur=deck.queue[0]!==undefined?cards[deck.queue[0]]:null;const left=deck.queue.length;const done=left===0;
  // Resolve the picture with the card itself so the next card never shows the previous one's image.
  const imgUrl=useMemo(()=>studyActive&&cur?.w?getWordImg(cur.w):null,[studyActive,cur?.w]);
  const undoEntry=undoStack.at(-1)?.sessionId===deck.learningSessionId?undoStack.at(-1):null;
  const exampleKey=JSON.stringify([lv,cur?.w,cur?.m,cur?.p,cur?.ex,cur?.ez]);
  const aiExample=aiExampleResult?.key===exampleKey?aiExampleResult:null;
  useEffect(()=>{if(!loading&&studyActive&&cur&&typeof window!=="undefined"&&!/jsdom/i.test(window.navigator?.userAgent||""))window.scrollTo({top:0,left:0,behavior:"auto"})},[exampleKey,loading,studyActive]);
  useEffect(()=>{setDictOpen(false);setDictData(null);setDictError("")},[cur?.w]);
  const closeDictionary=()=>{setDictOpen(false);dictionaryActionRef.current?.focus()};
  useEffect(()=>{if(dictOpen&&flip)dictionaryPanelRef.current?.focus()},[dictOpen,flip]);
  const wordIllustrationState=useWordIllustrationState(lv,studyActive&&!cur?.illustration?cur?.w:null,deps.fetchWordIllustrations);
  const illustrations=cur?.illustration?[cur.illustration]:wordIllustrationState.items;
  const illustrationPending=!cur?.illustration&&wordIllustrationState.pending;
  // Look up the whole round's hand-drawn art at once so each card opens with its picture.
  useEffect(()=>{if(!studyActive||!cards.length)return;const words=cards.filter(card=>card&&!card.illustration).map(card=>card.w);primeWordIllustrations(lv,words,deps.fetchWordIllustrations,{preload:3})},[studyActive,lv,cards,deps.fetchWordIllustrations]);
  const [selectedIllustration,setSelectedIllustration]=useState(null);
  const selectIllustration=useCallback(item=>setSelectedIllustration(item?`${item.id}:${item.image_url}`:null),[]);
  const pictureExample=illustrations.find(item=>`${item.id}:${item.image_url}`===selectedIllustration&&item.example?.trim())||illustrations.find(item=>item.example?.trim());
  const spokenExample=pictureExample?.example||(cur?(aiExample?.en||(!isPlaceholderExample(cur.ex,cur.w)?cur.ex:"")):"");
  const spokenExampleZh=pictureExample?pictureExample.example_zh||"":spokenExample?(aiExample?.zh||cur?.ez||""):"";
  const spokenExampleRef=useRef(spokenExample);
  spokenExampleRef.current=spokenExample;
  useEffect(()=>{setMediaError("");setFailedIllustrations([])},[lv,cur?.w]);
  useEffect(()=>{let active=true;if(!studyActive||!dictOpen||!cur||dictProvider!==provider){setDictLoading(false);return()=>{active=false}}if(!aiReady(provider,apiKey)){setDictLoading(false);setDictData(null);setDictError("");return()=>{active=false}}setDictLoading(true);setDictError("");generateKidDictionary(cur.w,cur.m,cur.p,lv,apiKey,provider).then(data=>{if(!active)return;setDictData(data);setDictLoading(false)}).catch(error=>{if(!active)return;setDictData(null);setDictError(serviceErrorMessage(error,"AI 字典目前產生失敗，請稍後再試，或使用 Yahoo 查詢。"));setDictLoading(false)});return()=>{active=false}},[studyActive,dictOpen,cur?.w,dictProvider,provider,apiKey,lv,dictRetry]);
  // Use the illustration catalog, built-in images, or a small fallback icon.
  useEffect(()=>{if(studyActive&&cur){const upcoming=deck.queue.slice(0,4).map(i=>cards[i]).filter(Boolean);preloadImgs(upcoming,0,upcoming.length);preloadWordIllustrationImages(lv,upcoming.filter(card=>!card.illustration).map(card=>card.w),deps.fetchWordIllustrations)}},[studyActive,cur?.w,left,cards]);
  // Auto-detect bad examples and replace with AI-generated ones (when API key set)
  useEffect(()=>{
    let active=true;
    const setAiExample=example=>setAiExampleResult(example?{...example,key:exampleKey}:null);
    if(!studyActive||!cur){setAiExample(null);setExampleLoading(false);return()=>{active=false}};
    setAiExample(null);
    setExampleError("");
    setExampleLoading(false);
    if(pictureExample||illustrationPending||!isPlaceholderExample(cur.ex,cur.w)){return}// Prefer the visible illustration's example.
    // Check if we have a cached AI example
    const k=cur.w.toLowerCase();
    const memory=normalizeCardExample(_exampleCache[k],cur.w);
    if(memory){setAiExample(memory);return}
    delete _exampleCache[k];
    try{const cached=localStorage.getItem(`ex_${k}`);if(cached){const obj=normalizeCardExample(JSON.parse(cached),cur.w);if(obj){_exampleCache[k]=obj;setAiExample(obj);return}localStorage.removeItem(`ex_${k}`)}}catch{}
    // No cache - if API key available, generate
    if(aiReady(provider,apiKey)&&((allowAutoExamples&&provider!=="openai")||(requestedExample?.key===exampleKey&&requestedExample.provider===provider))){
      setExampleLoading(true);
      generateExample(cur.w,cur.m,cur.p,apiKey,provider).then(ex=>{
        const valid=normalizeCardExample(ex,cur.w);
        if(active){if(valid)setAiExample(valid);else setExampleError("AI 例句暫時無法產生，仍可繼續練習單字。");}
      }).catch(error=>{if(active)setExampleError(serviceErrorMessage(error)+" 仍可繼續練習單字。");}).finally(()=>{if(active)setExampleLoading(false)});
    }
    return()=>{active=false};
  },[studyActive,exampleKey,provider,apiKey,requestedExample,exampleRetry,pictureExample?.example,illustrationPending]);
  useEffect(()=>{
    if(!studyActive||!cur||loading)return;
    const upcoming=deck.queue.slice(0,5).map(i=>cards[i]?.w).filter(Boolean);
    preloadTts([cur.w,...upcoming],{limit:5,concurrency:2});
    if(!spokenExample)return;
    const timer=window.setTimeout(()=>preloadTts(spokenExample,{limit:1,concurrency:1}),300);
    return()=>window.clearTimeout(timer);
  },[studyActive,cur?.w,spokenExample,deck.queue,loading,cards]);
  useEffect(()=>{if(studyActive&&cur&&!flip&&!loading)speak(cur.w)},[studyActive,cur?.w,flip,loading]);
  const rateGuardRef=useRef(0), reactionTimers=useRef({});
  const scheduleReaction=useCallback((name,callback,delay)=>{
    clearTimeout(reactionTimers.current[name]);
    reactionTimers.current[name]=setTimeout(()=>{delete reactionTimers.current[name];callback()},delay);
  },[]);
  useEffect(()=>()=>{Object.values(reactionTimers.current).forEach(timer=>clearTimeout(timer));reactionTimers.current={}},[]);
  const rate=useCallback(a=>{
    if(!flip||dictOpen||!cur||!["again","hard","good","easy"].includes(a)||Date.now()-rateGuardRef.current<180)return;
    rateGuardRef.current=Date.now();setActionNotice("");
    const currentDeck=withSrsLearningCursor(deck),nextCursor=currentDeck.learningCursor+1,sessionId=currentDeck.learningSessionId,cardIndex=currentDeck.queue[0];
    const nextDeck={...rateDeck(currentDeck,a),learningSessionId:sessionId,learningCursor:nextCursor};
    // A card earns XP and coins once per round, even if the learner undoes and rates it again.
    if(rewardedRef.current.sessionId!==sessionId)rewardedRef.current={sessionId,cards:new Set()};
    const positive=a==="good"||a==="easy",rewardable=positive&&!rewardedRef.current.cards.has(cardIndex);
    if(rewardable)rewardedRef.current.cards.add(cardIndex);
    setUndoStack(stack=>[...stack.filter(entry=>entry.sessionId===sessionId).slice(-4),{sessionId,deck:currentDeck,combo,maxCombo,word:cur.w,weakBefore:weakCountFor(weakWords,cur.w)}]);
    setDeck(nextDeck);setFlip(false);setFlipAnim(false);
    onLearningEvent?.({id:`srs:${sessionId}:${nextCursor}`,sessionId,source:'srs',level:lv,contentId:cur.w,kind:'practice',outcome:'participated',rating:a,...(positive&&!rewardable?{reward:false}:{}),occurredAt:new Date().toISOString()});
    if(a==="again"||a==="hard")trackWeak(cur.w,1);
    else trackWeak(cur.w,a==="easy"?-2:-1);
    if(a==="easy"||a==="good"){
      if(rewardable)onXp();setMascotMood(a==="easy"?"great":"happy");
      const nextCombo=combo+1;
      setCombo(nextCombo);setMaxCombo(previous=>Math.max(previous,nextCombo));
      if(nextCombo>=3){
        playSound("combo");setComboAnim(true);scheduleReaction("combo",()=>setComboAnim(false),600);
        if(typeof triggerRewardBurst==="function"){
          triggerRewardBurst({text:nextCombo+" 次記住了！",fromX:window.innerWidth/2,fromY:"35%",textColor:"#527a45",textSize:28,duration:1000});
          if(nextCombo%5===0)triggerRewardBurst({emoji:"⭐",count:5,fromX:window.innerWidth/2,fromY:window.innerHeight*0.4,size:22,duration:1000});
        }
      }else playSound("good");
    }else if(a==="again"){
      setCombo(0);setMascotMood("think");playSound("flip");
    }else{setMascotMood("think");playSound("flip")}
    scheduleReaction("mascot",()=>setMascotMood("idle"),1500);
  },[onXp,onLearningEvent,lv,deck,cur,trackWeak,flip,combo,maxCombo,dictOpen,weakWords]);
  // A mistaken tap is easy on a phone: bring the last card back face up to rate it again.
  const undoLast=()=>{
    if(!undoEntry)return;
    const latest=withSrsLearningCursor(deck),weakNow=weakCountFor(weakWords,undoEntry.word);
    setUndoStack(stack=>stack.slice(0,-1));
    setDeck({...undoEntry.deck,learningSessionId:latest.learningSessionId,learningCursor:latest.learningCursor});
    setCombo(undoEntry.combo);setMaxCombo(undoEntry.maxCombo);
    setFlip(true);setFlipAnim(false);setDictOpen(false);setShowConfetti(false);
    if(undoEntry.weakBefore!==weakNow)trackWeak(undoEntry.word,undoEntry.weakBefore-weakNow);
    rateGuardRef.current=Date.now();setMascotMood("think");playSound("flip");scheduleReaction("mascot",()=>setMascotMood("idle"),1500);
    setActionNotice(`↩ 回到「${undoEntry.word}」，重新選一次就好。`);
  };
  undoRef.current=undoLast;
  useEffect(()=>{const h=e=>{if(dictOpen){if(e.key==="Escape"){e.preventDefault();closeDictionary()}return}if(!studyActive||done||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target?.closest?.("input,textarea,select,button,a,summary,[contenteditable=true],[role=dialog]"))return;if(e.code==="Space"){e.preventDefault();if(!flip){setFlip(true);setFlipAnim(true);playSound("flip");if(spokenExample)speechTimer(()=>{if(spokenExampleRef.current)speak(spokenExampleRef.current)},350)}else{setFlip(false);setFlipAnim(false)}}if(flip){if(e.key==="1")rate("again");if(e.key==="2")rate("hard");if(e.key==="3")rate("good");if(e.key==="4")rate("easy")}if(e.key==="Backspace"){e.preventDefault();undoRef.current?.()}if(e.key==="Enter"){e.preventDefault();if(cur)speak(flip?(spokenExample||cur.w):cur.w)}};window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h)},[studyActive,flip,done,cur,rate,spokenExample,dictOpen]);
  const handleCardTap=()=>{if(!flip){setFlip(true);setFlipAnim(true);playSound("flip");if(spokenExample)speechTimer(()=>{if(spokenExampleRef.current)speak(spokenExampleRef.current)},350)}};
  const handleCSV=e=>{const input=e.target,f=input.files[0];if(!f)return;const r=new FileReader();r.onload=ev=>{const p=parseCSV(ev.target.result);input.value="";if(!p.length){setActionNotice("沒有找到可匯入的單字，請確認 CSV 包含單字和中文意思。");return}completedRef.current=false;rateGuardRef.current=0;setCards(p);setDeck(createDeck(p));setSelectedTopic("imported");setSrc(`CSV 匯入（${p.length} 字）`);setFlip(false);setFlipAnim(false);setCombo(0);setMaxCombo(0);setDictOpen(false);setActionNotice(`已匯入 ${p.length} 個單字。`)};r.onerror=()=>{input.value="";setActionNotice("檔案讀取失敗，請重新選擇 CSV 檔案。")};r.readAsText(f,"utf-8")};
  const shareText=()=>{const url=`https://englishgo-vevan.netlify.app/?word=${encodeURIComponent(cur.w)}&lv=${lv}`;return{url,text:`📘 ${cur.w}${cur.ph?` ${cur.ph}`:""} — ${cur.m}${spokenExample?`\n📖 ${spokenExample}`:""}${spokenExampleZh?`\n   ${spokenExampleZh}`:""}\n${url}`}};
  const copyCard=async()=>{try{if(!navigator.clipboard?.writeText)throw Error("clipboard unavailable");await navigator.clipboard.writeText(shareText().text);setActionNotice("✅ 已複製單字與例句！")}catch{setActionNotice("目前無法複製，請允許剪貼簿權限後重試。")}};
  useEffect(()=>{if(studyActive&&done&&!loading&&!completedRef.current){completedRef.current=true;onDone();playSound("done");setShowConfetti(true);scheduleReaction("confetti",()=>setShowConfetti(false),3500)}},[studyActive,done,loading]);
  const startFocusRound=list=>{const next=list.filter(Boolean);if(!next.length)return;completedRef.current=false;rateGuardRef.current=0;setCards(next);setDeck(createDeck(next));setSrc(`🎯 加強練習（${next.length} 字）`);setFlip(false);setFlipAnim(false);setInfo(false);setDictOpen(false);setCombo(0);setMaxCombo(0);setShowConfetti(false);setActionNotice(`🎯 專心練這 ${next.length} 個單字，記住了就換下一張。`)};
  const restartRound=async()=>{setLoading(true);completedRef.current=false;setShowConfetti(false);setCombo(0);setMaxCombo(0);if(selectedHanlinDeck){startHanlin(selectedHanlinDeck.id,cards);setLoading(false);return}if(selectedKangHsuanGrade){const matches=getKangHsuanCardsForGrade(levelPools.elementary||[],selectedKangHsuanGrade.grade);const picked=selectVocabularyTopicRound(matches,{weakWords,previousWords:cards});const next=sortCardsForStudy(picked,weakWords,sharedWord);setCards(next);setDeck(createDeck(next));setFlip(false);setSrc(`康軒 · ${selectedKangHsuanGrade.label}（${matches.length} 字中抽 ${next.length} 張）`);setLoading(false);return}if(selectedTopicMeta){const matches=filterCardsByTopic(levelPools[lv]||[],selectedTopicMeta.id);const picked=selectVocabularyTopicRound(matches,{weakWords,previousWords:cards});const next=sortCardsForStudy(picked,weakWords,sharedWord);setCards(next);setDeck(createDeck(next));setFlip(false);setLoading(false);return}if(selectedTopic==="imported"){setDeck(createDeck(cards));setFlip(false);setLoading(false);return}if(Array.isArray(customCards)&&customCards.length){const next=sortCardsForStudy(customCards.map(card=>enrichVocabularyCard(card,lv)),weakWords,sharedWord);setCards(next);setDeck(createDeck(next));setFlip(false);setSrc(customSource||`考試範圍 (${next.length}字)`);setLoading(false);return}const cloud=await fetchCloudVocab(lv,20);const next=sortCardsForStudy(cloud?.length?cloud:cards,weakWords,sharedWord);setCards(next);setDeck(createDeck(next));setFlip(false);setLoading(false)};
  if(loading)return(<div><Hdr t="🃏 單字小花園" onBack={onBack} cl={c.cl}/><div style={{textAlign:"center",padding:"48px 16px",color:S.t3,fontSize:14}}><div style={{fontSize:40,animation:"emojiBounce 1s infinite"}}>📚</div><div style={{marginTop:8}}>正在準備{c.l}主題字庫...</div><div style={{width:120,height:4,background:S.bg2,borderRadius:2,margin:"12px auto",overflow:"hidden"}}><div style={{width:"60%",height:"100%",background:`linear-gradient(90deg,${c.cl},${c.ac})`,borderRadius:2,animation:"pulse 1s infinite"}}/></div></div></div>);
  if(!studyActive)return <VocabularyTopicPicker lv={lv} levelPools={levelPools} poolSources={poolSources} weakWords={weakWords} onBack={onBack} onStart={startTopic} onStartKangHsuan={startKangHsuanGrade} onStartHanlin={startHanlin} LV={LV} S={S} Hdr={Hdr}/>;
  if(done){const{stats,total}=deck;const attempts=stats.again+stats.hard+stats.good+stats.easy;const goodPct=attempts?Math.round(((stats.good+stats.easy)/attempts)*100):0;
    const reviewCards=Object.entries(deck.lapses||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).map(([index])=>cards[Number(index)]).filter(Boolean);
    const wordRow=(card,index)=><li key={`${index}:${card.w}`}><button type="button" onClick={()=>speak(card.w)} aria-label={`播放 ${card.w}`}>🔊</button><b>{card.w}</b><span>{card.m}</span></li>;
    return(<div className="srs-done-page" style={{"--srs-accent":c.cl,"--srs-soft":c.bg,"--srs-card":S.bg1,"--srs-surface":S.bg2,"--srs-border":S.bd,"--srs-text":S.t1,"--srs-muted":S.t2,"--srs-faint":S.t3}}>{showConfetti&&<Confetti/>}<Hdr t="🃏 單字小花園" onBack={leaveStudy} cl={c.cl}/><div style={{textAlign:"center",padding:"32px 16px"}}><div style={{fontSize:56,animation:"bounceIn .5s ease-out"}}>{goodPct>=80?"🏆":goodPct>=60?"🎉":"💪"}</div><h2 style={{fontSize:22,fontWeight:700,color:S.t1,marginTop:8}}>練習完成！共 {total} 張</h2>{selectedTopicMeta&&<div style={{fontSize:13,color:c.cl,fontWeight:800,marginTop:4}}>{selectedTopicMeta.icon} {selectedTopicMeta.label} · {LV[lv].l}</div>}{maxCombo>=3&&<div style={{fontSize:13,color:"#EF9F27",fontWeight:600,marginTop:4}}>🔥 最高 {maxCombo} 連擊！</div>}<div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,maxWidth:400,margin:"16px auto"}}>{[["🌱 再看看",stats.again,"#927044"],["🤔 有點難",stats.hard,"#A37D40"],["😊 記住了",stats.good,"#437650"],["🌟 很熟悉",stats.easy,"#547E9D"]].map(([l,v,cl])=>(<div key={l} style={{...S.card,padding:"12px 6px",textAlign:"center",borderTop:`3px solid ${cl}`}}><div style={{fontSize:26,fontWeight:700,color:cl}}>{v}</div><div style={{fontSize:11,color:S.t3,marginTop:2}}>{l}</div></div>))}</div><div style={{textAlign:"center",fontSize:13,color:S.t2,margin:"8px 0"}}>本輪記住率 {goodPct}% · 答題 {attempts} 次</div><div style={{fontSize:14,color:S.t2,marginBottom:14}}>{goodPct>=80?"太厲害了！🌟":goodPct>=60?"表現不錯！繼續加油 💪":"多練習幾次會更好！📖"}</div>
    <section className="srs-done-review" aria-labelledby="srs-done-review-title">
      <div className="srs-done-review-head"><h3 id="srs-done-review-title">{reviewCards.length?`🌱 要再加油的 ${reviewCards.length} 個單字`:"🌟 每個單字都記住了！"}</h3>{reviewCards.length>0&&<button type="button" className="srs-done-focus" onClick={()=>startFocusRound(reviewCards)}>🎯 只練這 {reviewCards.length} 個</button>}</div>
      {reviewCards.length>0?<ul className="srs-done-words">{reviewCards.map(wordRow)}</ul>:<p className="srs-done-review-note">這輪沒有按「再看看」或「有點難」的單字。</p>}
      <details className="srs-done-all"><summary>看看這輪的 {cards.length} 個單字</summary><ul className="srs-done-words is-compact">{cards.map(wordRow)}</ul></details>
    </section>
    {doneAction&&<button onClick={doneAction.onClick} style={{...S.btn,background:c.cl,color:"#fff",marginRight:8,fontSize:14}}>{doneAction.label}</button>}<button onClick={restartRound} style={{...S.btn,...(doneAction?{background:S.bg2,color:c.cl}:{background:c.cl,color:"#fff"}),marginRight:8,fontSize:14}}>{doneAction?"🔄 同一批再練一次":"🔄 新一輪"}</button>{selectedTopicMeta&&<button onClick={leaveStudy} style={{...S.btn,background:S.bg2,color:c.cl,marginRight:8,fontSize:14}}>🧭 換分類</button>}{!doneAction&&<button onClick={onBack} style={{...S.btn,background:S.bg2,color:S.t1,fontSize:14}}>休息一下，回首頁</button>}
    {undoEntry&&<div><button type="button" className="srs-done-undo" onClick={undoLast} aria-label={`回到最後一張 ${undoEntry.word}，重新評分`}>↩ 最後一張按錯了？改回來</button></div>}
    <style>{`
      .srs-done-review{max-width:440px;margin:4px auto 18px;padding:14px;border:1px solid color-mix(in srgb,var(--srs-accent) 24%,var(--srs-border));border-radius:18px;background:linear-gradient(145deg,color-mix(in srgb,var(--srs-accent) 12%,var(--srs-card)),var(--srs-card));text-align:left}
      .srs-done-review-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
      .srs-done-review h3{margin:0;font-size:16px;color:var(--srs-text)}
      .srs-done-focus{min-height:40px;padding:8px 13px;border:0;border-radius:12px;background:var(--srs-accent);color:#fff;font:inherit;font-size:13px;font-weight:900;cursor:pointer}
      .srs-done-review-note{margin:8px 0 0;font-size:12px;color:var(--srs-muted)}
      .srs-done-words{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}
      .srs-done-words li{display:grid;grid-template-columns:auto auto minmax(0,1fr);align-items:center;gap:8px;padding:6px 10px 6px 6px;border-radius:12px;background:var(--srs-card);border:1px solid var(--srs-border);font-size:14px;color:var(--srs-text)}
      .srs-done-words li button{width:34px;height:34px;border-radius:999px;border:1px solid var(--srs-border);background:var(--srs-surface);cursor:pointer;font-size:14px}
      .srs-done-words li b{font-size:16px}
      .srs-done-words li span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--srs-muted)}
      .srs-done-words.is-compact li{padding:3px 10px 3px 4px;font-size:13px}
      .srs-done-words.is-compact li button{width:30px;height:30px;font-size:12px}
      .srs-done-all{margin-top:10px;font-size:12px;color:var(--srs-muted)}
      .srs-done-all summary{cursor:pointer;min-height:36px;display:flex;align-items:center;font-weight:800}
      .srs-done-undo{margin-top:14px;min-height:40px;padding:6px 12px;border:0;background:transparent;color:var(--srs-muted);font:inherit;font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
    `}</style></div></div>)}
  const pct=Math.round(((deck.total-left)/deck.total)*100);
  const speakDict=speakWebSpeech||speak;
  const rateTooltip=deck.total-left===0?"第一張卡片！加油 💪":"";const comboLabel=combo>=10?"🔥🔥🔥 UNSTOPPABLE!":combo>=7?"🔥🔥 ON FIRE!":combo>=5?"🔥 COMBO x"+combo:combo>=3?"✨ "+combo+" 連擊！":"";
  const speakTiny=(text,label="播放英文發音")=>{const clean=String(text||"").trim();return clean?<button type="button" onClick={()=>speakDict(clean)} title={label} aria-label={label} style={{border:`1px solid ${S.bd}`,background:S.bg1,color:c.cl,borderRadius:999,width:24,height:24,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:12,cursor:"pointer",fontFamily:"inherit",verticalAlign:"middle",padding:0,flex:"0 0 auto"}}>🔊</button>:null};
  const practiceExample=(en,zh,label="練這句聽說 →")=>onPracticeSpeaking&&String(en||'').trim()?<button type="button" className="srs-speaking-link" onClick={event=>{event.stopPropagation();onPracticeSpeaking({word:cur.w,meaning:cur.m||'',en,zh:zh||'',type:'sentence'});}}>🎧 {label}</button>:null;
  const illustrationUrl=illustrations.flatMap(item=>[item.image_url,item.local_path]).find(url=>url&&!failedIllustrations.includes(url));
  const showImg=Boolean(imgUrl?.type!=="emoji"&&imgUrl?.value&&mediaError!==cur.w);
  const showEmoji=Boolean(imgUrl?.type==="emoji");
  const hasPicture=Boolean(illustrationUrl||showImg||showEmoji);
  // Without a picture, show a letter tile; a topic emoji there would read as a (wrong) picture of the word.
  const cardTopic=hasPicture?null:getCardTopic(cur,selectedTopicMeta?.id);
  const firstLetter=String(cur.w||"").trim().charAt(0),letterTile=/[a-z]/i.test(firstLetter)?`${firstLetter.toUpperCase()}${firstLetter.toLowerCase()}`:firstLetter||"?";
  return(<div className={`srs-page ${dictOpen&&flip?"has-dict":""}`} style={{"--srs-accent":c.cl,"--srs-accent-2":c.ac,"--srs-soft":c.bg,"--srs-card":S.bg1,"--srs-surface":S.bg2,"--srs-border":S.bd,"--srs-text":S.t1,"--srs-muted":S.t2,"--srs-faint":S.t3}}><Hdr t="🃏 單字小花園" onBack={leaveStudy} cl={c.cl} extra={<div style={{display:"flex",gap:4}}><button type="button" onClick={()=>setInfo(!info)} aria-label={info?"關閉操作說明":"開啟操作說明"} title="操作說明" style={{background:"none",border:`1px solid ${S.bd}`,borderRadius:8,padding:"2px 6px",fontSize:12,cursor:"pointer",color:S.t2,minWidth:44,minHeight:44}}>ⓘ</button><label aria-label="匯入 CSV 單字卡" title="匯入 CSV 單字卡" style={{background:"none",border:`1px solid ${S.bd}`,borderRadius:8,padding:"2px 6px",fontSize:12,cursor:"pointer",color:S.t2,minWidth:44,minHeight:44,display:"inline-flex",alignItems:"center",justifyContent:"center"}}>📥<input ref={fr} aria-label="選擇 CSV 單字卡檔案" type="file" accept=".csv" onChange={handleCSV} style={{display:"none"}}/></label></div>}/>
    {selectedTopicMeta&&<div style={{marginBottom:10,padding:"9px 12px",border:`1px solid ${c.cl}33`,background:c.bg,borderRadius:12,color:S.t2,fontSize:12,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}><b style={{color:c.cl}}>{selectedTopicMeta.icon} {LV[lv].l} · {selectedTopicMeta.label}</b><button type="button" onClick={leaveStudy} style={{border:"none",background:"transparent",color:c.cl,font: "inherit",fontSize:12,fontWeight:900,cursor:"pointer",minHeight:32,padding:"4px 7px"}}>換分類</button></div>}
    {info&&<div style={{...S.card,padding:"12px 16px",marginBottom:10,fontSize:13,color:S.t2,lineHeight:1.7}}>💻 <b>Space</b> 翻牌/翻回 · <b>Enter</b> 朗讀 · <b>1</b>Again <b>2</b>Hard <b>3</b>Good <b>4</b>Easy · <b>Backspace</b> 回上一張<br/>📱 <b>點擊</b>翻牌 · 點 <b>🔙翻回</b> · <b>按鈕</b>評分 · 按錯了點 <b>↩ 上一張</b><br/>🔎 <b>查字典</b>：翻到背面後點 <b>查字典</b>，可在右側查看小朋友版解釋、例句與常見搭配<div style={{marginTop:4,fontSize:11,color:S.t3}}>來源：{src}</div></div>}
    {actionNotice&&<div role="status" aria-live="polite" style={{padding:"10px 12px",marginBottom:10,color:S.t2,fontSize:13}}>{actionNotice}</div>}
    {comboLabel&&<div style={{textAlign:"center",fontSize:combo>=7?16:13,fontWeight:700,color:"#EF9F27",marginBottom:4,animation:comboAnim?"comboFlash .5s ease-out":"none"}}>{comboLabel}</div>}
    {Array.isArray(customCards)&&customCards.length>0&&<div style={{marginBottom:10,padding:"8px 11px",border:`1px solid ${c.cl}33`,background:c.bg,borderRadius:12,color:S.t2,fontSize:12,display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}><b style={{color:c.cl}}>{customSource==="每日小任務"?"🌱 每日小任務":"考試範圍模式"}</b><span>{customCards.length} 個單字</span><span style={{color:S.t3}}>{customSource==="每日小任務"?"聽一聽、想一想，再翻開答案。":"系統自動排序，輸入順序不會決定出題順序"}</span></div>}
    <style>{`
      .srs-page{padding-bottom:12px}
      .srs-progress-row{display:flex;align-items:center;gap:7px;margin-bottom:10px;font-size:12px}
      .srs-progress-track{flex:1;height:7px;background:var(--srs-surface);border-radius:999px;overflow:hidden;box-shadow:inset 0 1px 4px rgba(0,0,0,.06)}
      .srs-progress-fill{height:100%;background:linear-gradient(90deg,var(--srs-accent),var(--srs-accent-2));border-radius:999px;transition:width .3s ease}
      .srs-stat-list{display:inline-flex;gap:6px}
      .srs-stat-dot{display:inline-flex;align-items:center;gap:1px;font-weight:900;font-size:11px}
      .srs-stat-dot>span{font-size:12px}
      .srs-page{--srs-ink:color-mix(in srgb,var(--srs-accent) 55%,var(--srs-text))}
      .srs-undo-btn{flex:0 0 auto;min-height:34px;padding:4px 11px;border:1px solid color-mix(in srgb,var(--srs-accent) 40%,var(--srs-border));border-radius:999px;background:var(--srs-card);color:var(--srs-ink);font:inherit;font-size:12px;font-weight:900;cursor:pointer;animation:dictFadeIn .16s ease-out}
      .srs-undo-btn:focus-visible{outline:3px solid color-mix(in srgb,var(--srs-accent) 45%,transparent);outline-offset:2px}
      .srs-study-grid{display:grid;grid-template-columns:1fr;gap:14px;align-items:stretch}
      .srs-study-grid.is-dict-open{grid-template-columns:minmax(0,1fr) minmax(320px,430px)}
      .srs-card-shell{cursor:pointer;border-radius:22px;padding:30px 22px;text-align:center;min-height:350px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(145deg,var(--srs-card),color-mix(in srgb,var(--srs-soft) 34%,var(--srs-card)));border:1px solid color-mix(in srgb,var(--srs-accent) 18%,var(--srs-border));transition:box-shadow .2s ease,border-color .2s ease,background .2s ease;user-select:none;WebkitUserSelect:none;animation:none;position:relative;overflow:hidden;box-shadow:0 18px 42px rgba(20,66,52,.10)}
      .srs-card-shell.is-back{cursor:default;justify-content:flex-start;align-items:stretch;text-align:left;padding:18px;background:linear-gradient(135deg,var(--srs-soft),var(--color-background-primary,#fff));border:2px solid color-mix(in srgb,var(--srs-accent) 70%,var(--srs-border));min-height:360px}
      .srs-card-shell.is-dict-open{min-height:500px}
      .srs-front-media{position:relative;z-index:1;width:min(84%,292px);height:184px;margin:0 auto 12px;border-radius:20px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.85),transparent 36%),linear-gradient(135deg,var(--srs-soft),var(--srs-card));box-shadow:0 14px 30px rgba(0,0,0,.12)}
      .srs-front-media.is-illustration{width:min(84%,220px);height:auto;aspect-ratio:1}
      .srs-front-media img{width:100%;height:100%;object-fit:cover}
      .srs-front-emoji{font-size:110px;line-height:1;filter:drop-shadow(0 6px 16px rgba(0,0,0,.16))}
      .srs-media-badge{position:absolute;left:10px;top:10px;background:rgba(255,255,255,.82);border:1px solid color-mix(in srgb,var(--srs-accent) 22%,var(--srs-border));border-radius:999px;padding:4px 8px;color:var(--srs-accent);font-size:11px;font-weight:950;backdrop-filter:blur(10px)}
      .srs-media-loading{width:100%;height:100%;background:linear-gradient(110deg,transparent 30%,color-mix(in srgb,var(--srs-card) 70%,transparent) 50%,transparent 70%) 0 0/220% 100%,color-mix(in srgb,var(--srs-accent) 8%,var(--srs-card));animation:srsArtShimmer 1.3s ease-in-out infinite}
      @keyframes srsArtShimmer{from{background-position:120% 0,0 0}to{background-position:-120% 0,0 0}}
      .srs-front-media.is-wordmark{height:164px;background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--srs-accent) 10%,transparent),transparent 62%),linear-gradient(135deg,color-mix(in srgb,var(--srs-accent) 12%,var(--srs-card)),var(--srs-card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--srs-accent) 14%,transparent)}
      .srs-media-fallback{display:flex;flex-direction:column;align-items:center;gap:7px;color:var(--srs-muted);font-size:12px;font-weight:800}
      .srs-media-fallback strong{display:grid;place-items:center;min-width:78px;height:64px;padding:0 12px;border-radius:18px;background:var(--srs-card);border:2px solid color-mix(in srgb,var(--srs-accent) 26%,var(--srs-border));color:var(--srs-ink);font-size:38px;font-weight:950;line-height:1;letter-spacing:1px;box-shadow:0 8px 18px rgba(20,66,52,.10);animation:srsTileFloat 3s ease-in-out infinite}
      @keyframes srsTileFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
      .srs-media-fallback span{padding:3px 10px;border-radius:999px;background:color-mix(in srgb,var(--srs-accent) 14%,var(--srs-card));color:var(--srs-ink);font-weight:900}
      .srs-media-fallback small{font-size:11px;color:var(--srs-faint);font-weight:750}
      .srs-front-word{position:relative;z-index:1;font-size:42px;font-weight:950;color:var(--srs-text);letter-spacing:0;line-height:1.1;display:inline-flex;align-items:center;justify-content:center;gap:6px}
      .srs-sound-btn{background:rgba(255,255,255,.64);border:1px solid var(--srs-border);border-radius:999px;color:var(--srs-accent);cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;justify-content:center;min-width:36px;min-height:36px;padding:4px;font-size:20px}
      .srs-regenerate-btn{min-width:42px;padding:4px 6px;font-size:12px;font-weight:900}
      .srs-front-ph{position:relative;z-index:1;font-size:14px;color:var(--srs-faint);margin-top:5px}
      .srs-flow-hint{position:relative;z-index:1;margin-top:14px;display:inline-flex;align-items:center;gap:8px;padding:9px 18px;border-radius:999px;background:linear-gradient(135deg,var(--srs-accent),var(--srs-accent-2));color:#fff;font-size:13px;font-weight:900;box-shadow:0 10px 22px color-mix(in srgb,var(--srs-accent) 24%,transparent)}
      .srs-flow-hint span{font-size:11px;font-weight:750;opacity:.86}
      .srs-front-sub{position:relative;z-index:1;font-size:11px;color:var(--srs-faint);margin-top:6px}
      .srs-back-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;align-items:start;margin-bottom:12px}
      .srs-back-main{min-width:0}
      .srs-back-word{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:34px;font-weight:950;color:var(--srs-accent);line-height:1.1}
      .srs-back-pos{font-size:13px;font-weight:700;color:var(--srs-faint)}
      .srs-back-meaning{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:25px;font-weight:900;color:var(--srs-text);margin-top:7px}
      .srs-back-ph{font-size:13px;color:var(--srs-faint);margin-top:4px}
      .srs-back-thumb{width:92px;height:74px;border-radius:18px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:rgba(255,255,255,.62);border:1px solid color-mix(in srgb,var(--srs-accent) 20%,var(--srs-border));box-shadow:0 10px 22px rgba(20,66,52,.08)}
      .srs-back-thumb img{width:100%;height:100%;object-fit:cover}
      .srs-back-thumb.is-emoji{font-size:52px}
      .srs-card-actions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 12px}
      .srs-pill-btn{border:1px solid color-mix(in srgb,var(--srs-accent) 44%,var(--srs-border));background:var(--srs-card);color:var(--srs-accent);border-radius:999px;padding:8px 13px;font:inherit;font-size:13px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;gap:5px;min-height:38px}
      .srs-dict-cta{background:linear-gradient(135deg,var(--srs-accent),var(--srs-accent-2));color:#fff;border-color:transparent;box-shadow:0 8px 18px color-mix(in srgb,var(--srs-accent) 22%,transparent)}
      .srs-dict-cta small{font-size:10px;font-weight:850;opacity:.86}
      .srs-example-card{width:100%;padding:14px 16px;background:linear-gradient(135deg,var(--srs-card),color-mix(in srgb,var(--srs-soft) 60%,var(--srs-card)));border:1px solid color-mix(in srgb,var(--srs-accent) 20%,var(--srs-border));border-left:4px solid var(--srs-accent);border-radius:16px;color:var(--srs-text);line-height:1.65;box-shadow:0 10px 22px rgba(20,66,52,.06)}
      .srs-example-kicker{font-size:13px;color:var(--srs-accent);font-weight:900;margin-bottom:4px}
      .srs-speaking-link{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px;min-height:44px;width:100%;border:1px solid var(--srs-accent);border-radius:12px;background:var(--srs-soft);color:var(--srs-accent);padding:10px 14px;font:inherit;font-size:14px;font-weight:800;cursor:pointer}
      .srs-example-en{font-size:17px;font-weight:850;font-style:italic}
      .srs-example-zh{font-size:13px;color:var(--srs-muted);margin-top:5px}
      .srs-learning-details{margin-top:12px;border:1px solid color-mix(in srgb,var(--srs-accent) 18%,var(--srs-border));border-radius:16px;background:rgba(255,255,255,.48);padding:0;overflow:hidden}
      .srs-learning-details summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;font-size:13px;font-weight:950;color:var(--srs-text)}
      .srs-learning-details summary::-webkit-details-marker{display:none}
      .srs-learning-details summary small{font-size:11px;color:var(--srs-faint);font-weight:800}
      .srs-detail-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:0 12px 12px}
      .srs-detail-box{background:var(--srs-card);border:1px solid var(--srs-border);border-radius:13px;padding:10px 11px;color:var(--srs-muted);font-size:13px;line-height:1.55}
      .srs-detail-title{font-size:12px;font-weight:950;color:var(--srs-accent);margin-bottom:6px}
      .srs-detail-chip{display:inline-flex;margin:0 5px 5px 0;background:var(--srs-surface);border-radius:999px;padding:4px 8px;font-size:12px;color:var(--srs-muted)}
      .srs-support-actions{display:flex;justify-content:center;gap:8px;margin-top:8px;flex-wrap:wrap}
      .srs-support-actions button{min-height:42px}
      .srs-rating-bar{position:static;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:8px;padding:6px;border:1px solid var(--srs-border);border-radius:18px;background:color-mix(in srgb,var(--color-background-primary,#fff) 88%,transparent);box-shadow:0 18px 46px rgba(20,66,52,.16);backdrop-filter:blur(14px)}
      .srs-rate-btn{border:none;border-radius:15px;padding:8px 6px;font:inherit;font-size:14px;font-weight:950;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;min-height:58px;transition:transform .1s ease;WebkitTapHighlightColor:transparent}
      .srs-rate-btn span:first-child{font-size:25px;line-height:1}
      .srs-rate-btn small{font-size:10px;opacity:.55}
      .srs-dict-backdrop{display:none}
      .srs-dict-panel{padding:0!important;overflow:hidden!important;max-height:560px;display:flex!important;flex-direction:column;border:1px solid color-mix(in srgb,var(--srs-accent) 42%,var(--srs-border))!important;box-shadow:0 18px 48px rgba(20,66,52,.12)!important}
      .srs-dict-head{padding:14px 15px;border-bottom:1px solid var(--srs-border);background:linear-gradient(135deg,var(--srs-card),var(--srs-soft));display:flex;align-items:center;gap:8px}
      .srs-dict-title{font-size:12px;color:var(--srs-accent);font-weight:950}
      .srs-dict-word{font-size:22px;color:var(--srs-text);font-weight:950;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .srs-dict-hint{font-size:11px;color:var(--srs-faint);margin-top:3px;line-height:1.45}
      .srs-dict-body{padding:14px;overflow:auto;font-size:13px;line-height:1.58;color:var(--srs-muted)}
      .srs-dict-section{padding:10px 0;border-top:1px solid var(--srs-border)}
      .srs-dict-label{font-size:12px;color:var(--srs-accent);font-weight:950;margin-bottom:6px}
      .srs-dict-card{padding:12px;background:var(--srs-soft);border:1px solid color-mix(in srgb,var(--srs-accent) 25%,var(--srs-border));border-radius:14px;margin-bottom:12px}
      @media (max-width:900px){
        .srs-page{padding-bottom:150px}
        .srs-study-grid,.srs-study-grid.is-dict-open{grid-template-columns:1fr}
        .srs-card-shell{min-height:300px;padding:22px 14px;border-radius:20px}
        .srs-card-shell.is-back{min-height:0;padding:13px}
        .srs-front-media{height:150px;width:min(82%,260px);margin-bottom:10px}
        .srs-front-media.is-illustration{width:min(82%,190px);height:auto;aspect-ratio:1}
        .srs-front-emoji{font-size:88px}
        .srs-media-fallback strong{font-size:44px}
        .srs-front-word{font-size:35px}
        .srs-flow-hint{margin-top:12px;padding:8px 14px;font-size:12px}
        .srs-flow-hint span{display:none}
        .srs-back-top{grid-template-columns:1fr}
        .srs-back-thumb{display:flex;justify-self:center;width:min(100%,190px);height:auto;aspect-ratio:4/3;margin:6px 0}
        .srs-back-word{font-size:29px;justify-content:center;text-align:center}
        .srs-back-meaning{font-size:21px;justify-content:center;text-align:center}
        .srs-back-ph{text-align:center}
        .srs-card-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:14px 0 4px}
        .srs-card-actions .srs-pill-btn{justify-content:center;min-width:0;min-height:44px;padding:9px 6px;border-radius:12px;font-size:12px}
        .srs-card-actions .srs-pill-btn:only-child{grid-column:1/-1}
        .srs-card-actions .srs-dict-cta small{display:none}
        .srs-card-actions .srs-pill-btn:last-child:nth-child(3){grid-column:1/-1}
        .srs-sound-btn{min-width:44px;min-height:44px}
        .srs-regenerate-btn{font-size:11px;min-width:44px}
        .srs-example-card{padding:11px 13px}
        .srs-example-en{font-size:16px}
        .srs-learning-details{margin-top:8px}
        .srs-learning-details summary{padding:8px 10px}
        .srs-detail-body{grid-template-columns:1fr}
        .srs-support-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
        .srs-support-actions button{padding:9px 8px!important;font-size:12px!important}
        .srs-rating-bar{position:fixed;left:10px;right:10px;bottom:calc(8px + env(safe-area-inset-bottom,0px));grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:8px;border-radius:18px}
        .srs-rate-btn{min-height:54px;padding:7px 4px;font-size:12px;border-radius:12px}
        .srs-rate-btn small{display:none}
        .srs-rate-btn span:first-child{font-size:22px}
        .srs-page.has-dict .srs-rating-bar{display:none}
        .srs-dict-backdrop{display:block;position:fixed;inset:0;background:rgba(15,23,42,.22);z-index:68;border:0}
        .srs-dict-panel{position:fixed!important;left:10px;right:10px;bottom:calc(8px + env(safe-area-inset-bottom,0px));max-height:min(78vh,620px)!important;z-index:70;border-radius:22px!important;animation:dictFadeIn .16s ease-out}
      }
      @media (max-width:420px){.srs-stat-list{display:none}.srs-front-media.is-wordmark{height:150px}.srs-media-fallback strong{height:56px;min-width:70px;font-size:32px}}
      @media (hover:none){.srs-front-sub{display:none}}
      @media (prefers-reduced-motion:reduce){.srs-media-fallback strong,.srs-undo-btn,.srs-media-loading{animation:none}}
      .srs-card-shell.is-back{padding-top:48px}
      .srs-front-word{max-width:100%;flex-wrap:wrap}
      .srs-headword{min-width:0;max-width:100%;overflow-wrap:anywhere}
      .srs-headword.is-long{font-size:clamp(19px,5.4vw,1em)}
      @keyframes dictFadeIn{from{opacity:.72}to{opacity:1}}
    `}</style>
    <div className="srs-progress-row">
      <div className="srs-progress-track"><div className="srs-progress-fill" style={{width:`${pct}%`}}/></div>
      <span style={{color:S.t3}}>完成 {deck.total-left}/{deck.total}</span>
      <span className="srs-stat-list">{RATING_STATS.map(([key,emoji,label,cl])=><span className="srs-stat-dot" key={key} style={{color:cl}} title={label} aria-label={`${label} ${deck.stats[key]} 次`}><span aria-hidden="true">{emoji}</span>{deck.stats[key]}</span>)}</span>
      {undoEntry&&<button type="button" className="srs-undo-btn" onClick={undoLast} aria-label={`回到上一張 ${undoEntry.word}，重新評分`} title="按錯了？回到上一張重新選（Backspace）">↩ 上一張</button>}
    </div>
    <div className={`srs-study-grid ${dictOpen&&flip?"is-dict-open":""}`}>
      <section data-testid="srs-card" className={`srs-card-shell ${flip?"is-back":"is-front"} ${dictOpen?"is-dict-open":""}`} onClick={handleCardTap}>
        {!flip&&<CardSparkles color={c.cl}/>}
        <Mascot mood={mascotMood}/>
        {!flip?(<>
          <div className={`srs-front-media ${illustrationUrl||illustrationPending?"is-illustration":hasPicture?"":"is-wordmark"}`} data-testid="srs-front-media">
            {illustrationUrl&&<div className="srs-media-badge">手繪插畫</div>}
            {illustrationUrl?<img key={illustrationUrl} src={illustrationUrl} alt={cur.w} style={{objectFit:"contain"}} onError={()=>setFailedIllustrations(urls=>[...urls,illustrationUrl])}/>
            :illustrationPending?<div className="srs-media-loading" role="img" aria-label="手繪插畫載入中" data-testid="srs-media-loading"/>
            :showEmoji?<div className="srs-front-emoji">{imgUrl.value}</div>
            :showImg?<img key={imgUrl.value} src={imgUrl.value} alt={cur.w} onError={()=>setMediaError(cur.w)}/>
            :<div className="srs-media-fallback" data-testid="srs-media-fallback"><strong aria-hidden="true">{letterTile}</strong><span>{[cardTopic&&`${cardTopic.icon} ${cardTopic.label}`,partOfSpeechToZh(cur.p)].filter(Boolean).join(" · ")}</span><small>聽一聽，想想它的中文</small></div>}
          </div>
          <div className="srs-front-word"><span className={`srs-headword ${cur.w.length>12?"is-long":""}`}>{cur.w}</span><button className="srs-sound-btn" onClick={e=>{e.stopPropagation();speak(cur.w)}} aria-label={`播放單字 ${cur.w}`}>🔊</button></div>
          {cur.ph&&<div className="srs-front-ph">{cur.ph}</div>}
          <div className="srs-flow-hint" data-testid="srs-study-guidance"><button type="button" className="srs-reveal" onClick={e=>{e.stopPropagation();handleCardTap()}}>點卡片看答案</button><span>先在心裡想中文，再翻面確認</span></div>
          <div className="srs-front-sub">電腦可按 Space</div>
        </>):(<>
          <div className="srs-back-top" data-testid="srs-back-primary">
            <div className="srs-back-main">
              <div className="srs-back-word"><span className={`srs-headword ${cur.w.length>12?"is-long":""}`}>{cur.w}</span><span className="srs-back-pos">({cur.p})</span><button className="srs-sound-btn" onClick={e=>{e.stopPropagation();speak(cur.w)}} aria-label={`播放單字 ${cur.w}`}>🔊</button><button className="srs-sound-btn srs-regenerate-btn" onClick={e=>{e.stopPropagation();regenerateSpeech?.(cur.w)}} aria-label={`重新產生單字發音 ${cur.w}`} title="發音有誤？重新呼叫語音 API 並更新快取">重產</button></div>
              {cur.ph&&<div className="srs-back-ph">{cur.ph}</div>}
              <div className="srs-back-meaning">{cur.m}<button className="srs-sound-btn" onClick={e=>{e.stopPropagation();speak(cur.m,"zh-TW",0.9)}} aria-label={`播放中文 ${cur.m}`}>🔈</button></div>
              <div className="srs-card-actions">
                <button ref={dictionaryActionRef} data-testid="srs-dictionary-action" className="srs-pill-btn srs-dict-cta" onClick={e=>{e.stopPropagation();setDictProvider(provider==="openai"?null:provider);setDictData(null);setDictError("");setDictOpen(true)}}><span>🔎 查字典</span><small>小朋友字典</small></button>
                {!pictureExample&&spokenExample&&<button className="srs-pill-btn" onClick={e=>{e.stopPropagation();speak(spokenExample)}}>🔊 朗讀例句</button>}
                {onPracticeSpeaking&&<button type="button" className="srs-pill-btn" onClick={event=>{event.stopPropagation();onPracticeSpeaking({word:cur.w,meaning:cur.m||'',en:cur.w,zh:cur.m||'',type:'word'});}}>🎤 練單字發音</button>}
                {onPracticeWriting&&practiceText(cur.w)&&<button type="button" className="srs-pill-btn" onClick={event=>{event.stopPropagation();onPracticeWriting({word:cur.w,meaning:cur.m||'',en:cur.w,zh:cur.m||'',type:'word'});}}>✎ 手寫練習</button>}
              </div>
            </div>
            {!illustrations.length&&!illustrationPending&&!dictOpen&&(showEmoji||showImg)&&<div className={`srs-back-thumb ${showEmoji?"is-emoji":""}`} data-testid="srs-back-media">
              {showEmoji?imgUrl.value:<img src={imgUrl.value} alt={cur.w} onError={()=>setMediaError(cur.w)}/>}
            </div>}
          </div>
          <WordIllustrationGallery key={`${lv}:${cur.w}`} word={cur.w} items={illustrations} speak={speak} onActiveChange={selectIllustration} onPracticeExample={onPracticeSpeaking?(en,zh)=>onPracticeSpeaking({word:cur.w,meaning:cur.m||'',en,zh:zh||'',type:'sentence'}):undefined}/>
          {!pictureExample&&(()=>{
          // Decide which example to show
          const useAi=aiExample&&isPlaceholderExample(cur.ex,cur.w);
          const exEn=useAi?aiExample.en:cur.ex;
          const exZh=useAi?aiExample.zh:cur.ez;
          const isPlaceholder=isPlaceholderExample(cur.ex,cur.w);

          // Show AI-generated example
          if(useAi){
            return(<div className="srs-example-card">
              <div className="srs-example-kicker">✨ AI 生成例句</div>
              <div className="srs-example-en">"{exEn}" <button className="srs-sound-btn" onClick={e=>{e.stopPropagation();speak(exEn)}} aria-label="播放例句">🔊</button></div>
              {exZh&&<div className="srs-example-zh">{exZh} <button className="srs-sound-btn" onClick={e=>{e.stopPropagation();speak(exZh,"zh-TW",0.9)}} aria-label="播放中文例句">🔈</button></div>}
              {practiceExample(exEn,exZh)}
            </div>);
          }
          // Loading state
          if(isPlaceholder&&exampleLoading){
            return(<div className="srs-example-card" style={{textAlign:"center",color:S.t3,animation:"pulse 1s infinite"}}>
              ✨ AI 正在生成例句...
            </div>);
          }
          if(exampleError){return <div className="srs-example-card" role="status"><p>{exampleError}</p><div style={{display:"flex",flexWrap:"wrap",gap:8}}><button className="srs-pill-btn" onClick={e=>{e.stopPropagation();setExampleRetry(n=>n+1)}}>重試例句</button><button className="srs-pill-btn" onClick={e=>{e.stopPropagation();onOpenSettings?.()}}>API Key 設定</button></div></div>}
          // Missing optional generated example: keep the current word usable
          if(isPlaceholder&&aiReady(provider,apiKey)&&(!allowAutoExamples||provider==="openai"))return <div className="srs-example-card"><button className="srs-pill-btn" onClick={e=>{e.stopPropagation();setRequestedExample({key:exampleKey,provider})}}>用 {provider==="openai"?"OpenAI":"Gemini"} 產生例句</button></div>;
          if(isPlaceholder&&!aiReady(provider,apiKey)){
            return(<div className="srs-example-card" style={{textAlign:"center",color:S.t3}}>
              🌱 先記住這個單字的意思，就很棒了。<br/>
              <button className="srs-pill-btn" onClick={(e)=>{e.stopPropagation();onOpenSettings?.()}} style={{marginTop:8}}>請大人協助加入例句</button>
            </div>);
          }
          // Original example is good, show it
          if(cur.ex&&!isPlaceholder){
            return(<div className="srs-example-card">
              <div className="srs-example-kicker">📖 主要例句</div>
              <div className="srs-example-en">"{cur.ex}" <button className="srs-sound-btn" onClick={e=>{e.stopPropagation();speak(cur.ex)}} aria-label="播放例句">🔊</button></div>
              {cur.ez&&<div className="srs-example-zh">{cur.ez} <button className="srs-sound-btn" onClick={e=>{e.stopPropagation();speak(cur.ez,"zh-TW",0.9)}} aria-label="播放中文例句">🔈</button></div>}
              {practiceExample(cur.ex,cur.ez)}
            </div>);
          }
          return null;
        })()}
          <details data-testid="srs-learning-details" className="srs-learning-details">
            <summary><span>補充用法</span><small>詞性變化與常見搭配</small></summary>
            <div className="srs-detail-body">
              <div className="srs-detail-box">
                <div className="srs-detail-title">詞性變化</div>
                {cur.f?.length>0?cur.f.map((f,i)=><span className="srs-detail-chip" key={i}>{f.w} <span style={{color:S.t3,marginLeft:4}}>({f.p}) {f.n}</span></span>):<span style={{color:S.t3}}>這張卡沒有額外詞形。</span>}
              </div>
              <div className="srs-detail-box">
                <div className="srs-detail-title">常見搭配</div>
                {cur.c?.length>0?cur.c.map((x,i)=><div key={i} style={{padding:"2px 0"}}>・{x}</div>):<span style={{color:S.t3}}>先掌握例句，再查字典看更多搭配。</span>}
              </div>
            </div>
          </details>
      </>)}
      </section>
      {dictOpen&&flip&&cur&&<div className="srs-dict-backdrop" onClick={closeDictionary} aria-hidden="true"/>}
      {dictOpen&&flip&&cur&&<aside ref={dictionaryPanelRef} tabIndex={-1} className="srs-dict-panel" role="complementary" aria-label="Dictionary results" style={S.card}>
      <div className="srs-dict-head">
        <div style={{flex:1,minWidth:0}}>
          <div className="srs-dict-title">單字學習助手</div>
          <div className="srs-dict-word">{cur.w}</div>
          <div className="srs-dict-hint"><span>AI 字典留在頁面內</span>；Yahoo 會開新分頁查更多外部釋義與例句。</div>
        </div>
        <a href={yahooDictionaryUrl(cur.w)} target="_blank" rel="noreferrer" title="開新分頁到 Yahoo 字典查詢" aria-label={`開新分頁到 Yahoo 字典查詢 ${cur.w}`} style={{...S.btn,background:c.cl,color:"#fff",padding:"7px 10px",fontSize:12,textDecoration:"none",minHeight:34,display:"inline-flex",alignItems:"center",gap:4,boxShadow:`0 8px 18px ${c.cl}22`,whiteSpace:"nowrap"}}>Yahoo 外站 ↗</a>
        <button onClick={closeDictionary} aria-label="Close dictionary" style={{background:S.bg2,border:`1px solid ${S.bd}`,borderRadius:10,width:34,height:34,cursor:"pointer",color:S.t2,fontSize:16}}>×</button>
      </div>
      <div className="srs-dict-body">
        {(!aiReady(provider,apiKey)||dictError||dictProvider!==provider)&&<div data-testid="srs-local-dictionary" style={{padding:16,background:S.bg2,border:`1px solid ${S.bd}`,borderRadius:14,color:S.t2,lineHeight:1.8}}>
          <div style={{fontSize:12,color:c.cl,fontWeight:700}}>內建字典 · 直接學習</div>
          <h3 style={{fontSize:24,color:S.t1,margin:"8px 0"}}>{cur.m}</h3>
          <div>{partOfSpeechToZh(cur.p)} {cur.ph}</div>
          <button type="button" onClick={()=>speakDict(cur.w)} style={{...S.btn,background:c.cl,color:"#fff",padding:"8px 12px",fontSize:13,marginTop:10}}>播放單字</button>
          {spokenExample&&<div style={{paddingTop:14,marginTop:14,borderTop:`1px solid ${S.bd}`}}><b style={{color:S.t1}}>試著說一句</b><p style={{color:S.t1,margin:"8px 0"}}>{spokenExample} {speakTiny(spokenExample,"播放字典例句")}</p><p style={{margin:"4px 0",fontSize:14}}>{spokenExampleZh}</p></div>}
          {dictProvider!==provider&&aiReady(provider,apiKey)&&!dictError&&<button className="srs-pill-btn" onClick={requestDictionary}>用 {provider==="openai"?"OpenAI":"Gemini"} 補充解釋</button>}
          <details style={{fontSize:12,marginTop:16}}><summary style={{cursor:"pointer",minHeight:44,display:"flex",alignItems:"center"}}>給家長與老師：更多字典解釋</summary><p>設定 AI 後，可加入更多解釋與搭配詞。內建字典可以繼續使用。</p><button type="button" onClick={()=>onOpenSettings?.()} style={{...S.btn,background:S.bg1,color:c.cl,padding:"8px 12px",fontSize:12}}>前往 Key 設定</button></details>
        </div>}
        {aiReady(provider,apiKey)&&dictLoading&&<div style={{padding:"28px 0",textAlign:"center",color:S.t3}}>AI 正在整理小朋友版字典...</div>}
        {aiReady(provider,apiKey)&&!dictLoading&&dictError&&<div style={{padding:12,background:"#fff4f4",border:"1px solid #f2c7c7",borderRadius:12,color:"#9f2f2f"}} role="status">{dictError}<div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:8}}><button className="srs-pill-btn" onClick={requestDictionary}>重試 AI 字典</button><button className="srs-pill-btn" onClick={()=>onOpenSettings?.()}>API Key 設定</button></div></div>}
        {aiReady(provider,apiKey)&&dictProvider===provider&&!dictLoading&&!dictError&&!dictData&&<div style={{padding:12,background:S.bg2,border:`1px solid ${S.bd}`,borderRadius:12,color:S.t3}}>尚未產生字典內容，可重新點擊查字典或使用 Yahoo 查詢。</div>}
        {aiReady(provider,apiKey)&&!dictLoading&&dictData&&<>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,flexWrap:"wrap"}}>
            {cur.ph&&<span style={{background:S.bg2,border:`1px solid ${S.bd}`,borderRadius:999,padding:"4px 9px",fontWeight:700,color:S.t2}}>{cur.ph}</span>}
            <span style={{background:c.bg,border:`1px solid ${c.cl}33`,borderRadius:999,padding:"4px 9px",fontWeight:800,color:c.cl}}>{dictData.partOfSpeechZh||cur.p}</span>
            <button onClick={()=>speakDict(cur.w)} style={{...S.btn,background:c.cl,color:"#fff",padding:"6px 10px",fontSize:12}}>播放單字</button>
          </div>
          <div className="srs-dict-card">
            <div style={{fontSize:11,color:c.cl,fontWeight:900,marginBottom:3}}>小朋友版解釋</div>
            <div style={{fontSize:20,color:S.t1,fontWeight:900,marginBottom:4}}>{dictData.headlineZh||cur.m}</div>
            <div style={{color:S.t2,fontWeight:700,marginBottom:4}}>{dictData.shortMeaning}</div>
            <div style={{color:S.t2}}>{dictData.kidExplanation}</div>
          </div>
          {dictData.forms.length>0&&<div className="srs-dict-section">
            <div className="srs-dict-label">詞性變化</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{dictData.forms.map((f,i)=><span key={i} style={{background:S.bg2,border:`1px solid ${S.bd}`,borderRadius:999,padding:"4px 7px 4px 9px",color:S.t2,display:"inline-flex",alignItems:"center",gap:3}}><span>{f.word}{f.note?`：${f.note}`:""}</span>{speakTiny(f.word,`播放詞性變化 ${f.word}`)}</span>)}</div>
          </div>}
          {dictData.collocations.length>0&&<div className="srs-dict-section">
            <div className="srs-dict-label">常見搭配</div>
            {dictData.collocations.map((x,i)=><div key={i} style={{marginBottom:6,color:S.t1,display:"flex",alignItems:"center",gap:5,flexWrap:"wrap"}}><span>・<b>{x.phrase}</b>{x.zh?` - ${x.zh}`:""}</span>{speakTiny(x.phrase,`播放搭配 ${x.phrase}`)}</div>)}
          </div>}
          {dictData.examples.length>0&&<div className="srs-dict-section">
            <div className="srs-dict-label">例句</div>
            {dictData.examples.map((x,i)=><div key={i} style={{padding:"8px 10px",background:S.bg2,borderRadius:10,marginBottom:7}}>
              <div style={{color:S.t1,fontWeight:800,display:"flex",alignItems:"center",gap:6}}><span style={{flex:1,minWidth:0}}>{x.en}</span>{speakTiny(x.en,`播放例句 ${i+1}`)}</div>
              {x.zh&&<div style={{color:S.t3,marginTop:3}}>{x.zh}</div>}
            </div>)}
          </div>}
          {dictData.synonyms.length>0&&<div className="srs-dict-section">
            <div className="srs-dict-label">相似字</div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>{dictData.synonyms.map((s,i)=><span key={i} style={{background:S.bg2,border:`1px solid ${S.bd}`,borderRadius:999,padding:"3px 6px 3px 8px",fontSize:11,color:S.t2,display:"inline-flex",alignItems:"center",gap:3}}><span>{s.word}{s.zh?` ${s.zh}`:""}</span>{speakTiny(s.word,`播放相似字 ${s.word}`)}</span>)}</div>
          </div>}
          {dictData.tips.length>0&&<div className="srs-dict-section">
            <div className="srs-dict-label">學習提醒</div>
            {dictData.tips.map((t,i)=><div key={i} style={{color:S.t2,marginBottom:4}}>・{t}</div>)}
          </div>}
          <div style={{fontSize:11,color:S.t3,borderTop:`1px solid ${S.bd}`,paddingTop:9,marginTop:4}}>資料來源：AI 產生，已快取於本機 · Yahoo 可作外部查詢參考</div>
        </>}
      </div>
      </aside>}
    </div>
    {flip&&<>
      <div data-testid="srs-support-actions" className="srs-support-actions">
        <button onClick={()=>{setFlip(false);setFlipAnim(false)}} style={{background:S.bg2,border:`1px solid ${S.bd}`,borderRadius:14,padding:"10px 20px",fontSize:14,cursor:"pointer",color:S.t2,fontFamily:"inherit",minHeight:44}}>🔙 翻回</button>
        <button onClick={()=>{const {text,url}=shareText();shareLine(text,url)}} style={{background:"#06C755",border:"none",borderRadius:14,padding:"10px 16px",fontSize:14,cursor:"pointer",color:"#fff",fontFamily:"inherit",minHeight:44,fontWeight:600}}>📤 LINE</button>
        <button onClick={copyCard} style={{background:S.bg2,border:`1px solid ${S.bd}`,borderRadius:14,padding:"10px 16px",fontSize:14,cursor:"pointer",color:S.t2,fontFamily:"inherit",minHeight:44}}>📋 複製</button>
      </div>
      <div data-testid="srs-rating-bar" className="srs-rating-bar">{[{k:"again",l:"Again",n:"1",cl:"#E24B4A",bg:"#FCEBEB",em:"😅"},{k:"hard",l:"Hard",n:"2",cl:"#BA7517",bg:"#FAEEDA",em:"🤔"},{k:"good",l:"Good",n:"3",cl:"#0F6E56",bg:"#E1F5EE",em:"😊"},{k:"easy",l:"Easy",n:"4",cl:"#185FA5",bg:"#E6F1FB",em:"🤩"}].map(b=>(<button className="srs-rate-btn" key={b.k} disabled={dictOpen} title={dictOpen?"請先關閉字典再評分":undefined} onClick={()=>rate(b.k)} style={{background:b.bg,color:b.cl,opacity:dictOpen?0.45:1,cursor:dictOpen?"not-allowed":"pointer"}} onTouchStart={e=>e.currentTarget.style.transform="scale(0.93)"} onTouchEnd={e=>e.currentTarget.style.transform="scale(1)"} onMouseDown={e=>e.currentTarget.style.transform="scale(0.95)"} onMouseUp={e=>e.currentTarget.style.transform="scale(1)"}><span>{b.em}</span>{({again:"再看看",hard:"有點難",good:"記住了",easy:"很熟悉"})[b.k]}<small>{b.l} {b.n}</small></button>))}</div>
      
    </>}
  </div>);
}
// ═══ SPEAK PRACTICE (口說練習 - BeeSpeaker style) ══════════════════
function normalizeText(t){return t.toLowerCase().replace(/[^a-z0-9\s']/g,"").replace(/\s+/g," ").trim()}

// Levenshtein distance for fuzzy word matching
function editDist(a,b){
  if(a===b)return 0;
  if(!a.length)return b.length;
  if(!b.length)return a.length;
  const m=[];
  for(let i=0;i<=b.length;i++)m[i]=[i];
  for(let j=0;j<=a.length;j++)m[0][j]=j;
  for(let i=1;i<=b.length;i++)for(let j=1;j<=a.length;j++){
    m[i][j]=b[i-1]===a[j-1]?m[i-1][j-1]:Math.min(m[i-1][j-1]+1,m[i][j-1]+1,m[i-1][j]+1);
  }
  return m[b.length][a.length];
}

// Homophones and common misrecognitions (English)
