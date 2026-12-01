/* Enhancement layer over the supplied HTML: its story, scenes and vocabulary remain intact. */
(() => {
  let run = 0, loading = false, watchdog, turnTimer, sheetTimer, turning = false, exact = false;
  let preparingArt=false, active=true;
  // Progress arrives from the EnglishGo host; a standalone page simply starts fresh.
  let stars=new Set(), resumePage=0, completed=false, swipeHintShown=false;
  const QUEST_LIST=typeof QUESTS!=='undefined'&&Array.isArray(QUESTS)?QUESTS:[];
  const body=document.body;
  const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function post(type,data={}){try{parent.postMessage({...data,type},location.origin);}catch{/* Standalone or detached page. */}}
  const isReading=()=>$('coverOv').classList.contains('hide')&&$('endOv').classList.contains('hide');

  const artCache=new Map();
  function loadArt(src){
    if(artCache.has(src))return artCache.get(src);
    const job=new Promise((resolve,reject)=>{
      const img=new Image();
      const timer=setTimeout(()=>reject(new Error('Illustration timeout')),20000);
      img.onload=async()=>{try{await img.decode();clearTimeout(timer);resolve(img);}catch(error){clearTimeout(timer);reject(error);}};
      img.onerror=()=>{clearTimeout(timer);reject(new Error('Illustration unavailable'));};
      img.src=src;
    }).catch(error=>{artCache.delete(src);throw error;});
    artCache.set(src,job);return job;
  }
  function prepareArt(index){
    if(!PAGES[index])return Promise.resolve();
    const scene=PAGES[index].s;
    const markup=BACK[scene]()+POPS[scene].map(o=>o.h).join('');
    const urls=[...new Set([...markup.matchAll(/<image[^>]*href="([^"]+)"/g)].map(m=>m[1]))];
    return Promise.all(urls.map(loadArt));
  }
  async function readyToTurn(index){
    preparingArt=true;$('app').setAttribute('aria-busy','true');
    const notice=setTimeout(()=>toast('插畫準備中，請稍候…'),250);
    try{await prepareArt(index);return active;}
    catch{if(active)toast('插畫尚未載入，請再點一次翻頁重試');return false;}
    finally{clearTimeout(notice);preparingArt=false;$('app').removeAttribute('aria-busy');}
  }
  const extra = { tree:['🌳','樹'], bush:['🌿','灌木'], rock:['🪨','岩石'], garden:['🌷','花園'], sky:['🌌','天空'] };
  Object.assign(VOCAB, extra);

  /* ---------- narration: the learner's own voice settings, with recordings as a fallback ---------- */
  const oldButtons = setPlayBtn;
  setPlayBtn = function() { oldButtons(); if (loading) { $('playIcon').textContent='■'; $('playTxt').textContent='Cancel loading'; } };
  stopRead = function() { run++; clearTimeout(watchdog); S?.cancel(); loading=false; playing=false; paused=false; clearHl(); setPlayBtn(); };
  // Pages and words both use the speech service, voice and speed chosen in Settings, so read-aloud
  // and tapped words always sound alike. A failed cloud request comes back here (not to a system
  // voice) and the book plays its prerecorded file instead.
  function utterance(text, recording='') {
    const u=new SpeechSynthesisUtterance(text); u.lang='en-US'; u.rate=.9;
    u.__englishGoApiTts=true; u.__englishGoRequireApi=true; u.__englishGoTrackWords=true; u.__englishGoUseGlobalSpeed=true; u.__englishGoPlaybackRate=1;
    u.__englishGoLongForm=true;
    if(recording)u.__englishGoAudioUrl=recording;
    return u;
  }
  const wordItem=text=>window.PIP_WORD_AUDIO_ITEMS?.[String(text).toLowerCase().replace(/^'|'$/g,'')];
  say = function(text, cb, useRecording=false) {
    stopRead(); if (!S || !sound) return;
    const item=wordItem(text),recording=useRecording?item?.audioUrl:'';
    if(useRecording&&!recording){toast('語音暫時無法播放，請再試一次。');return;}
    const u=utterance(item?.text||String(text),recording); u.onend=cb;
    u.onerror=()=>{if(!useRecording&&item?.audioUrl){say(text,cb,true);return;}toast('語音暫時無法播放，請再試一次。');};
    S.speak(u); return u;
  };
  startRead = function() { readPage(false); };
  function readPage(useRecording) {
    stopRead(); if (!S || !sound) { toast('請開啟聲音，或選擇自己讀。'); return; }
    if (!isReading()) return;
    $('vocab').classList.remove('show');
    const id=run; exact=false; loading=true; setPlayBtn();
    const recording=window.PIP_AUDIO_ITEMS?.[page]?.audioUrl||'';
    const u=utterance(PAGES[page].x,useRecording?recording:''); utter=u;
    const valid=()=>run===id;
    const failed=()=>{
      if(!valid())return;
      if(!useRecording&&recording){readPage(true);return;}
      stopRead();toast('聲音準備較久，請再按一次播放。');
    };
    watchdog=setTimeout(failed,useRecording?25000:20000);
    u.onstart=()=>{if(!valid())return;clearTimeout(watchdog);loading=false;playing=true;setPlayBtn();hl(0);};
    u.onboundary=e=>{if(!valid()||paused||(e.name&&e.name!=='word'))return;exact=true;const t=tokens.find(t=>e.charIndex>=t.start&&e.charIndex<t.end);if(t)hl(t.i);};
    u.onprogress=e=>{
      if(!valid()||!playing||paused||exact||!(e.duration>0))return;
      // Cloud narration uses an approximate word guide based on real playback time.
      const weights=tokens.map(t=>Math.max(2,t.w.length)), total=weights.reduce((a,b)=>a+b,0);
      let at=Math.min(1,e.currentTime/e.duration)*total, sum=0;
      const index=weights.findIndex(w=>(sum+=w)>at);hl(index<0?tokens.length-1:index);
    };
    u.onend=()=>{
      if(!valid())return;clearTimeout(watchdog);playing=false;loading=false;paused=false;clearHl();setPlayBtn();
      // The page's "find it" challenge follows the story, so listening comes first.
      if(quest.state==='idle'){const at=page;setTimeout(()=>{if(page===at&&isReading())startQuest();},450);return;}
      if(quest.state==='active')return; // The search is still on; the chip already says what to find.
      if(missionNext(500))return; // the page's mission comes next
      nudgeNext(true);
      toast(page===PAGES.length-1?'Tap → to finish the book':'Tap → to turn the page');
    };
    u.onerror=failed;
    S.speak(u);
  };
  $('play').onclick=()=>{
    if(loading){stopRead();return;}
    if(playing&&!paused){S.pause();paused=true;setPlayBtn();return;}
    if(paused){S.resume();paused=false;setPlayBtn();return;}
    startRead();
  };

  // Audio in the chosen voice is fetched as the story needs it: this page and its key words come
  // from the shared voice cache when someone has heard them before, and the next page is prepared
  // while this one is being read.
  let nextPageTimer;
  function warmAudio(index,{words=true}={}){
    const tts=window.EnglishGoTTS;if(typeof tts?.preloadMany!=='function'||!PAGES[index])return;
    if(tts.getSettings?.().provider==='device')return;
    const keys=new Set();
    if(words){
      (PAGES[index].x.match(/[A-Za-z']+/g)||[]).forEach(w=>{const key=w.toLowerCase().replace(/^'|'$/g,'');if(VOCAB[key])keys.add(key);});
      if(QUEST_LIST[index])keys.add(QUEST_LIST[index]);
    }
    // Story-act lines are looked up too, so an object answers at once when it was heard before.
    const lines=words?Object.values(ACT_BOOK?.pages?.[index]?.acts||{}).flat().flatMap(beat=>beat.line?[{text:beat.line,lang:'en-US'}]:[]):[];
    const list=[{text:PAGES[index].x,lang:'en-US',longForm:true},...[...keys].map(key=>({text:wordItem(key)?.text||key,lang:'en-US'})),...lines];
    Promise.resolve(tts.preloadMany(list,{limit:28,concurrency:2})).catch(()=>{});
    clearTimeout(nextPageTimer);
    if(PAGES[index+1]&&typeof tts.getAudioUrl==='function')nextPageTimer=setTimeout(()=>{
      if(page===index&&isReading())Promise.resolve(tts.getAudioUrl(PAGES[index+1].x,{lang:'en-US',longForm:true})).catch(()=>{});
    },1500);
  }

  /* ---------- vocabulary card ---------- */
  // Keep vocabulary readable until the learner dismisses it; place it near the tapped word.
  const vocabBox=$('vocab');
  vocabBox.setAttribute('role','dialog');vocabBox.setAttribute('aria-label','單字卡');
  const close=document.createElement('button');close.type='button';close.className='vocab-close';close.textContent='×';close.setAttribute('aria-label','關閉單字卡');
  close.onclick=e=>{e.stopPropagation();vocabBox.classList.remove('show');};vocabBox.append(close);
  const vocabActions=document.createElement('div');vocabActions.className='vocab-actions';
  const repeat=document.createElement('button');repeat.type='button';repeat.className='vocab-repeat';repeat.textContent='🔈 再聽';
  repeat.onclick=e=>{e.stopPropagation();say(vocabBox.querySelector('.en').textContent);};
  const review=document.createElement('button');review.type='button';review.className='vocab-review';
  review.onclick=e=>{
    e.stopPropagation();const word=vocabBox.dataset.key;if(!word||review.disabled)return;
    post('pip:review',{word});review.textContent='✓ 已加入';review.disabled=true;toast('已加入弱點單字複習');
  };
  vocabActions.append(repeat,review);vocabBox.append(vocabActions);
  showVocab=function(key,anchor,word){
    say(word||key);clearTimeout(vocabBox._t);
    const entry=VOCAB[key];if(!entry){vocabBox.classList.remove('show');return;}
    vocabBox.dataset.key=key;review.textContent='＋ 加入複習';review.disabled=false;
    vocabBox.querySelector('.pic').textContent=entry[0];vocabBox.querySelector('.en').textContent=word||key;vocabBox.querySelector('.zh').textContent=entry[1];
    const app=$('app'), width=230, height=300;
    if(body.classList.contains('immersive')&&innerWidth<=600){
      // On a phone the card floats over the pop-up scene, leaving the story text readable.
      vocabBox.style.left=Math.max(8,(app.offsetWidth-width)/2)+'px';vocabBox.style.top='58px';vocabBox.classList.add('show');return;
    }
    const rect=app.getBoundingClientRect(), scale=rect.width/app.offsetWidth;
    const target=anchor||document.querySelector('.w[data-w="'+key+'"]')||$('card');
    const point=target.getBoundingClientRect();
    let left=Math.max(12,Math.min(app.offsetWidth-width-12,(point.left-rect.left)/scale));
    let top=Math.max(isReading()?100:70,Math.min(app.scrollHeight-height-12,(point.top-rect.top)/scale-height-12));
    if(innerWidth>600&&!anchor&&isReading()){
      // On the wide canvas a story word's card opens beside the text card, never over the sentence.
      const card=$('card').getBoundingClientRect();
      left=Math.min(app.offsetWidth-width-12,(card.right-rect.left)/scale+16);
      top=Math.max(90,Math.min(app.offsetHeight-height-12,(point.top-rect.top)/scale-120));
    }
    vocabBox.style.left=left+'px';vocabBox.style.top=top+'px';vocabBox.classList.add('show');
    if(innerWidth<=600&&isReading())requestAnimationFrame(()=>vocabBox.scrollIntoView({block:'nearest',behavior:'smooth'}));
  };
  const originalHighlight=hl;
  hl=function(index){
    originalHighlight(index);
    if(playing)cueWord(tokens[index]?.w);
    const card=$('card'),word=card.querySelector('.w.hl');
    if(word&&card.scrollHeight>card.clientHeight){
      const box=card.getBoundingClientRect(),point=word.getBoundingClientRect();
      const scale=box.height/card.offsetHeight;
      if(point.bottom>box.bottom-20)card.scrollTop+=(point.bottom-box.bottom+40)/scale;
      else if(point.top<box.top+20)card.scrollTop-=(box.top-point.top+40)/scale;
    }
  };

  /* ---------- stars: one per page, earned in the "find it" challenge ---------- */
  drawStars=function(){
    [...sr.children].forEach((el,i)=>{el.classList.toggle('on',stars.has(i));el.classList.toggle('now',isReading()&&i===page);});
    sr.setAttribute('aria-label',`已收集 ${stars.size} / ${PAGES.length} 顆星星`);
  };
  sr.setAttribute('role','img');
  const questChip=document.createElement('button');questChip.id='quest';questChip.type='button';questChip.hidden=true;$('app').append(questChip);
  let quest={page:-1,target:'',state:'none',missed:false};
  function questTarget(index){
    const word=QUEST_LIST[index];if(!word||!PAGES[index])return '';
    return POPS[PAGES[index].s].filter(o=>o.tag===word).length===1?word:'';
  }
  function setQuest(state){
    quest.state=state;
    body.classList.toggle('quest-on',state==='active');
    body.classList.toggle('quest-hint',state==='active'&&quest.missed);
    const word=quest.target;
    questChip.hidden=!word||state==='none';questChip.className='quest-'+state;
    if(state==='idle'){questChip.innerHTML='<span class="q-star" aria-hidden="true">★</span><span>找找看</span>';questChip.setAttribute('aria-label','開始找找看：聽單字，找出圖中的東西');}
    else if(state==='active'){questChip.innerHTML=`<span class="q-ear" aria-hidden="true">🔈</span><span lang="en">Find the <b>${word}</b></span>`;questChip.setAttribute('aria-label',`再聽一次 ${word}，然後在圖中找到它`);}
    else if(state==='done'){questChip.innerHTML=`<span class="q-star" aria-hidden="true">★</span><span lang="en">${word}</span><span class="q-ok" aria-hidden="true">✓</span>`;questChip.setAttribute('aria-label',`已找到 ${word}，再聽一次`);}
    syncChips();
  }
  function prepareQuest(){
    quest={page,target:questTarget(page),state:'none',missed:false};
    setQuest(!quest.target?'none':stars.has(page)?'done':'idle');
  }
  function startQuest(){
    if(!quest.target||quest.state!=='idle'||!isReading())return;
    $('vocab').classList.remove('show');setQuest('active');say(quest.target);
  }
  questChip.onclick=e=>{e.stopPropagation();if(quest.state==='idle')startQuest();else if(quest.target)say(quest.target);};
  function popEntry(pop){const index=[...$('pops').children].indexOf(pop);return POPS[PAGES[page].s][index]||{};}
  function animateArt(pop,frames,duration){
    if(reduceMotion())return;const art=pop.querySelector('svg');if(!art||typeof art.animate!=='function')return;
    art.getAnimations().forEach(a=>a.cancel());art.animate(frames,{duration,easing:'ease-in-out'});
  }
  // Sound effects are small Web Audio sketches, so they cost no downloads and follow the 🔊 switch.
  function audioContext(){
    const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return null;
    const ctx=audioContext.ctx||(audioContext.ctx=new Context());
    if(ctx.state==='suspended')ctx.resume().catch?.(()=>{});
    return ctx;
  }
  function chime(){
    if(!sound)return;
    try{
      const ctx=audioContext();if(!ctx)return;const t=ctx.currentTime;
      [880,1318.5,1760].forEach((freq,i)=>{
        const o=ctx.createOscillator(),g=ctx.createGain(),at=t+i*.09;
        o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.16,at+.02);g.gain.exponentialRampToValueAtTime(.0001,at+.55);
        o.connect(g).connect(ctx.destination);o.start(at);o.stop(at+.6);
      });
    }catch{/* A chime is decoration only. */}
  }
  // A soft paper swish: band-passed noise that sweeps down as the sheet lands.
  function pageSound(){
    if(!sound)return;
    try{
      const ctx=audioContext();if(!ctx)return;
      const t=ctx.currentTime,length=Math.floor(ctx.sampleRate*.34),buffer=ctx.createBuffer(1,length,ctx.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<length;i++){const p=i/length;data[i]=(Math.random()*2-1)*Math.min(1,p*12)*Math.pow(1-p,1.8);}
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      source.buffer=buffer;filter.type='bandpass';filter.Q.value=.7;
      filter.frequency.setValueAtTime(2400,t);filter.frequency.exponentialRampToValueAtTime(650,t+.3);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.11,t+.05);gain.gain.exponentialRampToValueAtTime(.0001,t+.34);
      source.connect(filter).connect(gain).connect(ctx.destination);source.start(t);source.stop(t+.36);
    }catch{/* The swish is decoration only. */}
  }

  /* ---------- a living scene: idle motion and tap reactions by kind of pop-up ---------- */
  const KINDS={
    hop:['fox','otter','duck','frog','mother','triceratops','prince','ruby','grandpa','nova'],
    sway:['tree','reeds','fern','bush','garden','grass'],
    rock:['boat','basket'],
    drift:['fish','cloud','wind','sky','echo','signal'],
    glow:['lantern','moon','beam','battery','lighthouse'],
    pop:['notebook','radio','toolbox','footprints','house','home','stone','rock','rocks','top'],
  };
  const kindOf=tag=>Object.keys(KINDS).find(kind=>KINDS[kind].includes(String(tag||'').toLowerCase()))||'';
  // Unlabelled scenery is recognised by its artwork file, e.g. tree-paper.webp.
  const artName=pop=>(pop.querySelector('image')?.getAttribute('href')||'').match(/([a-z-]+?)(?:-paper)?\.webp$/)?.[1]||'';
  const PAPER='drop-shadow(1px 1px 0 #f9f0d8) drop-shadow(-1px -1px 0 #f9f0d8) drop-shadow(2px 6px 4px #1d191d55)';
  const REACTIONS={
    hop:[[{transform:'translateY(0) scale(1)'},{transform:'translateY(3px) scale(1.06,.9)',offset:.16},{transform:'translateY(-32px) scale(.96,1.06)',offset:.48},{transform:'translateY(2px) scale(1.05,.93)',offset:.8},{transform:'translateY(0) scale(1)'}],780],
    sway:[[{transform:'rotate(0)'},{transform:'rotate(-8deg)'},{transform:'rotate(6deg)'},{transform:'rotate(-2deg)'},{transform:'rotate(0)'}],950],
    rock:[[{transform:'rotate(0)'},{transform:'translateY(-8px) rotate(-6deg)'},{transform:'translateY(-3px) rotate(5deg)'},{transform:'translateY(-1px) rotate(-2deg)'},{transform:'rotate(0)'}],1050],
    drift:[[{transform:'translate(0,0)'},{transform:'translate(-16px,-7px) rotate(-4deg)'},{transform:'translate(14px,4px) rotate(3deg)'},{transform:'translate(0,0)'}],950],
    glow:[[{transform:'scale(1)',filter:PAPER},{transform:'scale(1.1)',filter:PAPER+' drop-shadow(0 0 16px #ffe58a) brightness(1.25)',offset:.4},{transform:'scale(1)',filter:PAPER}],1100],
    pop:[[{transform:'scale(1)'},{transform:'translateY(-10px) scale(1.12)',offset:.35},{transform:'scale(.97)',offset:.7},{transform:'scale(1)'}],620],
  };
  // Idle motion stays small so the page reads as paper on stands, not cartoons.
  const IDLE={hop:'idle-breathe',sway:'idle-sway',rock:'idle-rock',drift:'idle-drift'};
  function reaction(tag){
    const key=String(tag||'').toLowerCase();
    if(key==='breathe')return [[{transform:'scale(1)'},{transform:'scale(1.2)'},{transform:'scale(1)'}],3600];
    if(['castle','blocks','bridge'].includes(key))return [[{transform:'translateY(0)'},{transform:'translateY(-12px) rotate(-3deg)'},{transform:'translateY(0)'}],850];
    if(['star','lamp'].includes(key))return [[{transform:'rotate(0)'},{transform:'translateY(-30px) rotate(180deg)'},{transform:'rotate(360deg)'}],850];
    if(key==='owl')return [[{transform:'translate(0,0)'},{transform:'translate(-25px,-45px) rotate(-12deg)'},{transform:'translate(0,0)'}],850];
    if(key==='anger')return [[{transform:'translateX(0)'},{transform:'translateX(-7px) rotate(-3deg)'},{transform:'translateX(7px) rotate(3deg)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(0)'}],520];
    return REACTIONS[kindOf(key)]||[[{transform:'rotate(0)'},{transform:'rotate(-10deg)'},{transform:'rotate(10deg)'},{transform:'rotate(0)'}],850];
  }

  /* ---------- after a page is done, the next arrow glows so young readers know where to go ---------- */
  const nextBtn=$('next');
  function nudgeNext(on){nextBtn.classList.toggle('nudge',on===true&&isReading());}
  function celebrate(pop){
    if(reduceMotion())return;
    const app=$('app'),rect=app.getBoundingClientRect(),scale=rect.width/app.offsetWidth||1;
    const from=pop.getBoundingClientRect(),slot=sr.children[page]?.getBoundingClientRect();
    const x=(from.left+from.width/2-rect.left)/scale,y=(from.top+from.height/3-rect.top)/scale;
    for(let i=0;i<10;i++){
      const d=document.createElement('div');d.className='sp';
      d.style.left=(x+Math.cos(i/10*Math.PI*2)*36)+'px';d.style.top=(y+Math.sin(i/10*Math.PI*2)*30)+'px';
      app.appendChild(d);setTimeout(()=>d.remove(),900);
    }
    if(!slot)return;
    const star=document.createElement('div');star.className='quest-burst';star.style.left=x+'px';star.style.top=y+'px';app.appendChild(star);
    const tx=(slot.left+slot.width/2-rect.left)/scale-x,ty=(slot.top+slot.height/2-rect.top)/scale-y;
    star.animate([{transform:'translate(0,0) scale(.4) rotate(0)',opacity:0},{transform:'translate(0,-30px) scale(1.5) rotate(90deg)',opacity:1,offset:.3},{transform:`translate(${tx}px,${ty}px) scale(.55) rotate(360deg)`,opacity:1}],{duration:900,easing:'cubic-bezier(.5,0,.3,1)'}).finished.finally(()=>star.remove());
  }
  function checkPick(pop){
    const tag=popEntry(pop).tag||'';
    if(tag===quest.target){
      const firstTry=!quest.missed,isNew=!stars.has(page);
      stars.add(page);setQuest('done');celebrate(pop);chime();
      animateArt(pop,[{transform:'translateY(0) scale(1)'},{transform:'translateY(-26px) scale(1.12)'},{transform:'translateY(0) scale(1)'}],700);
      const at=page;
      setTimeout(()=>{drawStars();say(quest.target);if(page===at&&!missionNext())nudgeNext(true);},isNew&&!reduceMotion()?850:0);
      if(isNew)post('pip:star',{page,word:quest.target,firstTry});
      toast(firstTry?`★ You found the ${quest.target}!`:`★ Found it! ${quest.target} 已加入複習`);
      return;
    }
    animateArt(pop,[{transform:'translateX(0)'},{transform:'translateX(-9px) rotate(-4deg)'},{transform:'translateX(9px) rotate(4deg)'},{transform:'translateX(0)'}],380);
    if(!quest.missed){quest.missed=true;post('pip:miss',{page,word:quest.target});setQuest('active');}
    toast(tag?`That is the ${tag}. 再找找 ${quest.target}！`:`再找找 ${quest.target}！看看標籤提示`);
  }
  // During a challenge, a tap on the scene answers it instead of opening the word card.
  $('pops').addEventListener('pointerdown',e=>{
    if(quest.state!=='active')return;const pop=e.target.closest('.pop');if(!pop)return;
    e.stopImmediatePropagation();e.preventDefault();checkPick(pop);
  },true);
  $('pops').addEventListener('keydown',e=>{
    if(quest.state!=='active'||!(e.key==='Enter'||e.key===' '))return;const pop=e.target.closest('.pop');if(!pop)return;
    e.preventDefault();e.stopImmediatePropagation();checkPick(pop);
  },true);

  /* ---------- story acts: every object has its own lines and reactions on every page ---------- */
  // ACTS comes from src/data/storybookActs.js through the book build. Each tap plays an object's
  // next beat, so repeated taps tell a little more of the story instead of repeating one wiggle.
  const ACT_BOOK=typeof ACTS!=='undefined'&&ACTS&&Array.isArray(ACTS.pages)?ACTS:null;
  const pageActs=()=>ACT_BOOK?.pages?.[page]||null;
  const lookOf=pop=>pop?.dataset.look||'';
  const beatsFor=pop=>pageActs()?.acts?.[lookOf(pop)]||null;
  const popByLook=key=>[...$('pops').children].find(pop=>lookOf(pop)===key);
  const MOTIONS={
    hop:REACTIONS.hop,
    bigHop:[[{transform:'translateY(0) scale(1)'},{transform:'translateY(4px) scale(1.08,.88)',offset:.12},{transform:'translateY(-64px) scale(.95,1.08) rotate(-6deg)',offset:.45},{transform:'translateY(3px) scale(1.07,.92)',offset:.82},{transform:'translateY(0) scale(1)'}],980],
    bounce:[[{transform:'translateY(0)'},{transform:'translateY(-22px)',offset:.17},{transform:'translateY(0) scale(1.05,.95)',offset:.33},{transform:'translateY(-16px)',offset:.5},{transform:'translateY(0) scale(1.04,.96)',offset:.67},{transform:'translateY(-9px)',offset:.83},{transform:'translateY(0)'}],1150],
    wave:[[{transform:'rotate(0)'},{transform:'rotate(-9deg)',offset:.2},{transform:'rotate(8deg)',offset:.4},{transform:'rotate(-7deg)',offset:.6},{transform:'rotate(6deg)',offset:.8},{transform:'rotate(0)'}],1150],
    nod:[[{transform:'rotate(0) scale(1)'},{transform:'rotate(5deg) scale(1,.95)',offset:.25},{transform:'rotate(0)',offset:.5},{transform:'rotate(5deg) scale(1,.95)',offset:.75},{transform:'rotate(0)'}],950],
    shake:[[{transform:'translateX(0)'},{transform:'translateX(-9px) rotate(-3deg)'},{transform:'translateX(9px) rotate(3deg)'},{transform:'translateX(-7px)'},{transform:'translateX(7px)'},{transform:'translateX(0)'}],560],
    tremble:[[...Array.from({length:9},(_,i)=>({transform:`translateX(${i%2?3:-3}px) rotate(${i%2?.8:-.8}deg)`})),{transform:'translateX(0)'}],950],
    flip:[[{transform:'scaleX(1)'},{transform:'scaleX(-1)',offset:.18},{transform:'scaleX(-1) translateY(-6px)',offset:.6},{transform:'scaleX(1)'}],1350],
    grow:[[{transform:'scale(1)'},{transform:'scale(1.2)',offset:.4},{transform:'scale(.96)',offset:.75},{transform:'scale(1)'}],780],
    spin:[[{transform:'rotateY(0)'},{transform:'rotateY(360deg) translateY(-14px)',offset:.7},{transform:'rotateY(360deg)'}],950],
    swing:[[{transform:'rotate(0)'},{transform:'rotate(13deg)',offset:.2},{transform:'rotate(-10deg)',offset:.45},{transform:'rotate(6deg)',offset:.7},{transform:'rotate(-3deg)',offset:.87},{transform:'rotate(0)'}],1400],
    rock:REACTIONS.rock,sway:REACTIONS.sway,drift:REACTIONS.drift,
    stomp:[[{transform:'translateY(0) scale(1)'},{transform:'translateY(-20px) scale(.97,1.05)',offset:.35},{transform:'translateY(2px) scale(1.13,.85)',offset:.55},{transform:'translateY(0) scale(1)'}],720],
    inhale:[[{transform:'scale(1)'},{transform:'scale(1.16)',offset:.6},{transform:'scale(1.16)',offset:.85},{transform:'scale(1)'}],2600],
    exhale:[[{transform:'scale(1.08)'},{transform:'scale(.88,.92)',offset:.6},{transform:'scale(1)'}],2400],
    dance:[[{transform:'rotate(0)'},{transform:'translateY(-16px) rotate(-10deg)',offset:.2},{transform:'translateY(0) rotate(0)',offset:.4},{transform:'translateY(-16px) rotate(10deg)',offset:.6},{transform:'translateY(0) rotate(0)',offset:.8},{transform:'translateY(-8px) scale(1.06)',offset:.9},{transform:'rotate(0)'}],1500],
    sweep:[[{transform:'rotate(0)'},{transform:'rotate(-9deg)',offset:.3},{transform:'rotate(9deg)',offset:.7},{transform:'rotate(0)'}],2400],
    swim:[[{transform:'translate(0,0)'},{transform:'translate(-60px,-8px)',offset:.3},{transform:'translate(-60px,-8px) scaleX(-1)',offset:.36},{transform:'translate(60px,4px) scaleX(-1)',offset:.7},{transform:'translate(60px,4px)',offset:.76},{transform:'translate(0,0)'}],1900],
  };
  // Particle recipes: emoji or drawn shapes, released around the object in the flat canvas above the book.
  const FX={
    hearts:{chars:['❤️','💕','💖'],n:5,mode:'rise'},
    tears:{chars:['💧'],n:3,mode:'fall',at:.28,small:1},
    sparkles:{chars:['✨'],n:6,mode:'burst'},
    stars:{chars:['⭐','🌟'],n:6,mode:'burst'},
    notes:{chars:['🎵','🎶'],n:4,mode:'rise'},
    zzz:{chars:['💤'],n:2,mode:'rise',slow:1},
    question:{chars:['❓'],n:1,mode:'pop'},
    exclaim:{chars:['❗'],n:1,mode:'pop'},
    leaves:{chars:['🍃','🌿'],n:4,mode:'fall',at:.05},
    drops:{chars:['💧'],n:5,mode:'fall',at:0,small:1},
    bubbles:{shape:'fx-bubble',n:7,mode:'rise'},
    ripples:{shape:'fx-ring',n:3,mode:'ring'},
    anger:{chars:['💢'],n:2,mode:'pop'},
    steam:{chars:['💨'],n:3,mode:'rise'},
    storm:{chars:['⛈️','⚡','⚡'],n:3,mode:'pop'},
    glow:{shape:'fx-glowball',n:1,mode:'glow'},
    puff:{chars:['💨'],n:3,mode:'side',at:.85},
    echo:{shape:'fx-echo',n:3,mode:'echo'},
    zap:{chars:['⚡'],n:3,mode:'burst'},
    splash:{chars:['💦'],n:4,mode:'burst',at:.8},
    crash:{chars:['💥','✨','✨','✨'],n:4,mode:'burst'},
    wind:{chars:['💨'],n:4,mode:'side',at:.4},
  };
  function appBox(el){
    const app=$('app'),r=app.getBoundingClientRect(),s=r.width/app.offsetWidth||1,b=el.getBoundingClientRect();
    return {x:(b.left-r.left)/s,y:(b.top-r.top)/s,w:b.width/s,h:b.height/s};
  }
  function particles(name,pop){
    const recipe=FX[name];if(!recipe||reduceMotion()||!pop.isConnected)return;
    const box=appBox(pop.querySelector('.pop-art')||pop),cx=box.x+box.w/2,top=box.y,base=box.y+box.h;
    for(let i=0;i<recipe.n;i++){
      const p=document.createElement('span');p.className='fx-p'+(recipe.small?' small':'')+(recipe.shape?' '+recipe.shape:'');p.setAttribute('aria-hidden','true');
      if(recipe.chars)p.textContent=recipe.chars[i%recipe.chars.length];
      const spread=(i-(recipe.n-1)/2)*Math.min(26,box.w/(recipe.n+1)),jitter=(Math.random()-.5)*18;
      let x=cx+spread*.6,y=top+box.h*(recipe.at??.15),frames,duration=1300,delay=i*140;
      if(recipe.mode==='rise')frames=[{transform:'translate(0,0) scale(.5)',opacity:0},{transform:`translate(${jitter*.5}px,-24px) scale(1)`,opacity:1,offset:.2},{transform:`translate(${jitter+spread*.4}px,-${recipe.slow?70:96}px) scale(1.1)`,opacity:0}],duration=recipe.slow?2400:1400;
      else if(recipe.mode==='fall'){x=cx+spread+jitter*.4;frames=[{transform:'translate(0,0) scale(.6)',opacity:0},{transform:'translate(0,6px) scale(1)',opacity:1,offset:.2},{transform:`translate(${jitter}px,${60+Math.random()*30}px) scale(.8)`,opacity:0}];duration=1150;delay=i*220;}
      else if(recipe.mode==='burst'){const a=i/recipe.n*Math.PI*2-Math.PI/2,r=56+Math.random()*24;x=cx;y=top+box.h*(recipe.at??.4);frames=[{transform:'translate(0,0) scale(.3)',opacity:0},{transform:`translate(${Math.cos(a)*r*.6}px,${Math.sin(a)*r*.6}px) scale(1.1)`,opacity:1,offset:.35},{transform:`translate(${Math.cos(a)*r}px,${Math.sin(a)*r}px) scale(.6)`,opacity:0}];duration=900;delay=i*30;}
      else if(recipe.mode==='pop'){x=cx+(recipe.n>1?(i-(recipe.n-1)/2)*34:box.w*.22);y=top-6;frames=[{transform:'scale(0) rotate(-20deg)',opacity:0},{transform:'scale(1.4) rotate(8deg)',opacity:1,offset:.22},{transform:'scale(1) rotate(0)',opacity:1,offset:.4},{transform:'translateY(-8px) scale(1)',opacity:1,offset:.8},{transform:'translateY(-14px) scale(.9)',opacity:0}];duration=1400;delay=i*160;}
      else if(recipe.mode==='ring'){x=cx;y=base-6;frames=[{transform:'scale(.3)',opacity:.9},{transform:'scale(2.6)',opacity:0}];duration=1300;delay=i*320;}
      else if(recipe.mode==='echo'){x=cx;y=top+box.h*.4;frames=[{transform:'scale(.2)',opacity:.85},{transform:'scale(2.4)',opacity:0}];duration=1500;delay=i*380;}
      else if(recipe.mode==='glow'){x=cx;y=top+box.h*.4;frames=[{transform:'scale(.3)',opacity:0},{transform:'scale(1.25)',opacity:1,offset:.35},{transform:'scale(1.7)',opacity:0}];duration=1200;}
      else if(recipe.mode==='side'){const dir=i%2?1:-1;x=cx+dir*box.w*.3;y=top+box.h*(recipe.at??.5)+spread*.3;frames=[{transform:'translate(0,0) scale(.6)',opacity:0},{transform:`translate(${dir*24}px,-4px) scale(1)`,opacity:1,offset:.3},{transform:`translate(${dir*110}px,-14px) scale(1.2)`,opacity:0}];duration=1250;delay=i*120;}
      p.style.left=x+'px';p.style.top=y+'px';$('app').append(p);
      if(typeof p.animate!=='function'){p.remove();continue;}
      p.animate(frames,{duration,delay,easing:'ease-out',fill:'both'}).finished.then(()=>p.remove(),()=>p.remove());
    }
  }
  // A look that lasts for the page: a lit lantern, a sleeping fox, a moon still below the reeds.
  function setState(pop,state){
    [...pop.classList].filter(name=>name.startsWith('st-')).forEach(name=>pop.classList.remove(name));
    if(state&&state!=='normal')pop.classList.add('st-'+state);
  }
  // Jump across the page to another object (a duckling into the boat) and stay there.
  function travel(pop,key,reach=1){
    const target=popByLook(key),layer=pop.querySelector('.pop-move');if(!target||!layer||pop.dataset.at===key)return;
    pop.dataset.at=key;
    const dx=((target.offsetLeft+target.offsetWidth/2)-(pop.offsetLeft+pop.offsetWidth/2))*reach,dy=-Math.min(36,target.offsetHeight*.18);
    const end=`translate(${dx}px,${dy}px)`;layer.style.transform=end;
    if(reduceMotion()||typeof layer.animate!=='function')return 'placed';
    layer.animate([{transform:'translate(0,0)'},{transform:`translate(${dx/2}px,${dy-80}px)`,offset:.45},{transform:end}],{duration:950,easing:'cubic-bezier(.3,.6,.4,1)'});
    return 'animated';
  }
  const ambients=new Set();
  function setAmbient(pop,name){
    clearInterval(pop._ambient);ambients.delete(pop._ambient);pop._ambient=null;
    if(!name)return;
    const at=page,tick=()=>{if(page!==at||!pop.isConnected){clearInterval(pop._ambient);return;}if(!pop.classList.contains('down')&&isReading())particles(name,pop);};
    pop._ambient=setInterval(tick,2600);ambients.add(pop._ambient);setTimeout(tick,900);
  }
  const SCENE_PREFIX='scene-';
  function setScene(name,on){
    if(name==='flash'){const flash=skyFx.querySelector('.fx-flash');if(!reduceMotion()&&typeof flash.animate==='function')flash.animate([{opacity:0},{opacity:.9,offset:.1},{opacity:0,offset:.3},{opacity:.6,offset:.45},{opacity:0}],{duration:900});return;}
    $('book').classList.toggle(SCENE_PREFIX+name,on);
  }
  // Atmosphere layers sit over the backdrop and the floor: dusk, darkness, lamplight, rain, mist…
  const skyFx=document.createElement('div');skyFx.id='skyFx';skyFx.setAttribute('aria-hidden','true');
  skyFx.innerHTML='<i class="fx-dusk"></i><i class="fx-dark"></i><i class="fx-sun"></i><i class="fx-glow"></i><i class="fx-stars">'+Array.from({length:22},(_,i)=>`<b style="left:${(i*37+11)%96+2}%;top:${(i*53+7)%58+3}%;animation-delay:${-(i*.37)%3}s"></b>`).join('')+'</i><i class="fx-mist"></i><i class="fx-rain"></i><i class="fx-beam"></i><i class="fx-flash"></i>';
  $('backdrop').after(skyFx);
  const floorFx=document.createElement('div');floorFx.id='floorFx';floorFx.setAttribute('aria-hidden','true');
  floorFx.innerHTML='<i class="fx-dusk"></i><i class="fx-dark"></i><i class="fx-sun"></i><i class="fx-glow"></i><i class="fx-shine"></i><i class="fx-mist"></i><i class="fx-rain"></i>';
  $('floor').after(floorFx);

  let bubble=null,bubbleTimer;
  function hideBubble(){clearTimeout(bubbleTimer);bubble?.remove();bubble=null;}
  function showBubble(pop,beat){
    hideBubble();
    const el=document.createElement('button'),en=document.createElement('span');
    el.type='button';el.className='story-bubble';en.className='en';en.lang='en';en.textContent=beat.line;el.append(en);
    if(beat.zh&&$('zh').classList.contains('show')){const zh=document.createElement('span');zh.className='zh';zh.textContent=beat.zh;el.append(zh);}
    el.setAttribute('aria-label',`${beat.line}，點一下再聽一次`);
    el.onclick=e=>{e.stopPropagation();speakLine(beat.line,beat.word||lookOf(pop));};
    $('app').append(el);bubble=el;
    const app=$('app'),box=appBox(pop.querySelector('.pop-art')||pop),w=el.offsetWidth,h=el.offsetHeight;
    const left=Math.max(8,Math.min(app.offsetWidth-w-8,box.x+box.w/2-w/2)),top=Math.max(body.classList.contains('immersive')?50:58,box.y-h-12);
    el.style.left=left+'px';el.style.top=top+'px';el.style.setProperty('--tail',`${Math.max(18,Math.min(w-18,box.x+box.w/2-left))}px`);
    bubbleTimer=setTimeout(hideBubble,2800+beat.line.length*60);
  }
  // Lines use the learner's voice; offline, the object's story word is heard from its recording.
  // A line never cuts the narration short: while the page is being read, the bubble alone appears.
  function speakLine(line,word){
    if(!S||!sound||playing||loading)return;
    stopRead();
    const u=utterance(line);
    u.onerror=()=>{if(wordItem(word)?.audioUrl)say(word,null,true);};
    S.speak(u);
  }
  function runBeat(pop,beat,{speak=false,talk=speak}={}){
    if(!beat||!pop.isConnected)return;
    if(beat.state)setState(pop,beat.state);
    const jumped=beat.to&&travel(pop,beat.to,beat.reach);
    if(beat.move&&MOTIONS[beat.move])animateArt(pop,...MOTIONS[beat.move]);
    if(beat.fx)particles(beat.fx,pop);
    if('ambient' in beat)setAmbient(pop,beat.ambient);
    (beat.scene||[]).forEach(name=>setScene(name,true));(beat.clear||[]).forEach(name=>setScene(name,false));
    // After a jump, the bubble waits for the landing so it appears over the object's new place.
    if(beat.line&&talk){if(jumped==='animated'){const at=page;setTimeout(()=>{if(page===at)showBubble(pop,beat);},960);}else showBubble(pop,beat);}
    // A creature call is heard as tones instead of a voice reading "Hooo! Hoo! Hoo!".
    if(beat.call)playCall(beat.call,beat.soft===true);
    else if(beat.line&&speak)speakLine(beat.line,beat.word||lookOf(pop));
    if(beat.cue){const [key,cueBeat,delay=650]=beat.cue,other=popByLook(key),at=page;if(other)setTimeout(()=>{if(page===at)runBeat(other,cueBeat);},delay);}
  }
  function playAct(pop){
    if(missionTap(pop))return true;
    const beats=beatsFor(pop);if(!beats)return false;
    const n=Number(pop.dataset.beat)||0;pop.dataset.beat=String(n+1);pop.classList.add('played');
    $('vocab').classList.remove('show');
    runBeat(pop,beats[n%beats.length],{speak:true});
    return true;
  }
  // The narration cues each object once per page, the first time its word is read aloud.
  function cueWord(word){
    if(!ACT_BOOK||!word)return;
    const pop=popByLook(ACT_BOOK.names?.[word]||word);
    if(!pop||pop.dataset.cued||pop.classList.contains('down'))return;
    const beats=beatsFor(pop);if(!beats)return;
    // The page's mission object only stirs, so lighting the lantern is left to the reader.
    const beat=beats[0],owned=lookOf(pop)===missionFor(page)?.what;
    pop.dataset.cued='1';runBeat(pop,owned||beat.to?{move:beat.move,fx:beat.fx}:beat);
  }
  function startActs(){
    hideBubble();ambients.forEach(clearInterval);ambients.clear();
    [...$('book').classList].filter(name=>name.startsWith(SCENE_PREFIX)).forEach(name=>$('book').classList.remove(name));
    const acts=pageActs();if(!acts)return;
    const start=acts.start||{};
    (start.scene||[]).forEach(name=>setScene(name,true));
    [...$('pops').children].forEach(pop=>{
      const key=lookOf(pop);
      if(acts.acts?.[key])pop.classList.add('has-act');
      if(start.states?.[key])setState(pop,start.states[key]);
      if(start.ambient?.[key])setAmbient(pop,start.ambient[key]);
    });
  }
  // A tap on a scripted object plays its next beat; its label still opens the word card.
  $('pops').addEventListener('pointerdown',e=>{
    const pop=e.target.closest('.pop');if(!pop||e.target.closest('.tag')||!beatsFor(pop)||missionOwns(pop))return;
    e.stopPropagation();e.preventDefault();playAct(pop);
  },true);

  /* ---------- story missions: one hands-on task per page — drag, hold, a rhythm call, counting ---------- */
  // After the find-it star, the page asks the reader to act the story out: carry the duckling to
  // its mother, breathe with Milo, make Dori's call. Each mission is offered once and never blocks a page.
  const MISSION_LIST=Array.isArray(ACT_BOOK?.missions)?ACT_BOOK.missions:[];
  const missionFor=index=>PAGES[index]&&MISSION_LIST[index]||null;
  const MISSION_ICON={tap:'👆',count:'🔢',drag:'✋',hold:'🫳',rhythm:'🎵'};
  let missionsDone=new Set(),mission={page:-1,def:null,state:'none',progress:0,seq:''},gesture=null,ownedGesture=false;
  const missionChip=document.createElement('button');missionChip.id='mission';missionChip.type='button';missionChip.hidden=true;$('app').append(missionChip);
  const hand=document.createElement('div');hand.className='mission-hand';hand.textContent='👆';hand.setAttribute('aria-hidden','true');hand.hidden=true;$('app').append(hand);
  let handTimer,rhythmTimer;
  const missionPop=()=>mission.def?popByLook(mission.def.what):null;
  const missionCount=()=>PAGES.filter((_,i)=>missionFor(i)).length;
  const missionTotal=def=>def.type==='count'?def.steps.length:def.type==='hold'?(def.count||1):def.type==='rhythm'?def.pattern.length:1;
  function missionOwns(pop){return mission.state==='active'&&['drag','hold','rhythm'].includes(mission.def.type)&&lookOf(pop)===mission.def.what;}
  // The mission chip takes the find-it chip's place once the page star is settled.
  function syncChips(){
    const show=!!mission.def&&mission.state!=='none'&&(quest.state==='done'||quest.state==='none');
    body.classList.toggle('mission-on',show);missionChip.hidden=!show;
    [...$('pops').children].forEach(pop=>pop.classList.toggle('mission-what',mission.state==='active'&&lookOf(pop)===mission.def?.what));
  }
  function setMission(state){
    mission.state=state;const def=mission.def;
    missionChip.className='mission-'+state+(def?' type-'+def.type:'');missionChip.replaceChildren();
    if(def){
      const icon=document.createElement('span');icon.className='m-icon';icon.setAttribute('aria-hidden','true');
      const text=document.createElement('span');text.className='m-text';
      if(state==='idle'){icon.textContent='🎯';text.textContent='故事任務';missionChip.setAttribute('aria-label','開始故事任務');}
      else if(state==='done'){icon.textContent='🏅';text.lang='en';text.textContent='Great job!';missionChip.setAttribute('aria-label',`故事任務完成：${def.zh}`);}
      else{
        icon.textContent=MISSION_ICON[def.type];
        const en=document.createElement('span');en.lang='en';en.textContent=def.say;text.append(en);
        if($('zh').classList.contains('show')){const zh=document.createElement('small');zh.textContent=def.zh;text.append(zh);}
        missionChip.setAttribute('aria-label',`${def.say} ${def.zh}，點一下再聽一次`);
      }
      missionChip.append(icon,text);
      if(state==='active'){
        const meter=document.createElement('span');meter.className='m-progress';meter.setAttribute('aria-hidden','true');
        if(def.type==='rhythm')[...def.pattern].forEach((beat,i)=>{const slot=document.createElement('i');slot.className=(beat==='L'?'long':'short')+(i<mission.seq.length?' on':'');meter.append(slot);});
        else if(missionTotal(def)>1)meter.textContent=`${mission.progress}/${missionTotal(def)}`;
        if(meter.childNodes.length)missionChip.append(meter);
      }
      if(state==='done'){const ok=document.createElement('span');ok.className='q-ok';ok.setAttribute('aria-hidden','true');ok.textContent='✓';missionChip.append(ok);}
    }
    syncChips();
  }
  function endGesture(){
    removeEventListener('pointermove',moveDrag);removeEventListener('pointerup',endDrag);removeEventListener('pointercancel',endDrag);
    removeEventListener('pointerup',endHold);removeEventListener('pointercancel',endHold);
    if(gesture){gesture.grow?.cancel();gesture.pop.classList.remove('dragging','holding');const layer=gesture.pop.querySelector('.pop-move');if(layer)layer.style.transition='';}
    gesture=null;callTone(false);
  }
  function prepareMission(){
    endGesture();hideHand();clearTimeout(rhythmTimer);
    const def=missionFor(page);
    mission={page,def,state:'none',progress:0,seq:''};
    setMission(!def?'none':missionsDone.has(page)?'done':'idle');
  }
  function startMission(){
    if(!mission.def||mission.state!=='idle'||!isReading()||quest.state==='active')return;
    setMission('active');speakLine(mission.def.say,mission.def.word||mission.def.what);showHand();
  }
  // Called when the find-it star settles or the narration ends: true while a mission still waits.
  function missionNext(delay=1500){
    if(mission.state==='idle'){const at=page;setTimeout(()=>{if(page===at)startMission();},delay);return true;}
    return mission.state==='active';
  }
  function completeMission(){
    if(mission.state!=='active')return;
    const def=mission.def,pop=missionPop(),isNew=!missionsDone.has(page),at=page;
    missionsDone.add(page);endGesture();hideHand();clearTimeout(rhythmTimer);setMission('done');chime();
    if(pop){particles('stars',pop);if(def.done)setTimeout(()=>{if(page===at)runBeat(pop,def.done,{speak:true});},250);}
    if(isNew)post('pip:mission',{page});
    toast(isNew?'🏅 故事任務完成！':'🏅 Great job!');updateCover();
    setTimeout(()=>{if(page===at)nudgeNext(true);},1300);
  }
  missionChip.onclick=e=>{
    e.stopPropagation();
    if(mission.state==='idle')startMission();
    else if(mission.state==='active'){speakLine(mission.def.say,mission.def.word||mission.def.what);showHand();}
    else if(mission.state==='done'&&mission.def.done){const pop=missionPop();if(pop)runBeat(pop,mission.def.done,{speak:true});}
  };

  // A pointing hand shows what to do: carry the object over, press and hold, or tap.
  function hideHand(){clearTimeout(handTimer);hand.hidden=true;hand.getAnimations?.().forEach(a=>a.cancel());}
  function showHand(){
    hideHand();if(mission.state!=='active')return;
    const def=mission.def,pop=missionPop();if(!pop)return;
    const from=appBox(pop.querySelector('.pop-art')||pop),x=from.x+from.w/2,y=from.y+from.h*.5;
    hand.style.left=x+'px';hand.style.top=y+'px';hand.hidden=false;
    handTimer=setTimeout(showHand,9000); // a gentle reminder while the reader is still deciding
    if(reduceMotion()||typeof hand.animate!=='function')return;
    let frames;
    if(def.type==='drag'){
      const target=popByLook(def.to);if(!target)return;
      const to=appBox(target.querySelector('.pop-art')||target),dx=to.x+to.w/2-x,dy=to.y+to.h*.45-y;
      frames=[{transform:'translate(0,0) scale(1)',opacity:0},{transform:'translate(0,0) scale(.82)',opacity:1,offset:.15},{transform:`translate(${dx}px,${dy}px) scale(.82)`,opacity:1,offset:.7},{transform:`translate(${dx}px,${dy}px) scale(1)`,opacity:0}];
    }else if(def.type==='hold'||def.type==='rhythm')frames=[{transform:'scale(1.1)',opacity:0},{transform:'scale(.82)',opacity:1,offset:.2},{transform:'scale(.82)',opacity:1,offset:.75},{transform:'scale(1.1)',opacity:0}];
    else frames=[{transform:'scale(1)',opacity:0},{transform:'scale(.8)',opacity:1,offset:.3},{transform:'scale(1)',opacity:1,offset:.5},{transform:'scale(.8)',opacity:1,offset:.7},{transform:'scale(1)',opacity:0}];
    hand.animate(frames,{duration:def.type==='drag'?1800:1400,iterations:3,easing:'ease-in-out'}).finished.then(()=>{hand.hidden=true;},()=>{});
  }

  // Tap and count missions arrive through the object's story acts.
  function missionTap(pop){
    if(mission.state!=='active'||!['tap','count'].includes(mission.def.type)||lookOf(pop)!==mission.def.what)return false;
    const def=mission.def;pop.classList.add('played');$('vocab').classList.remove('show');hideHand();
    if(def.type==='count'){
      const [line,zh]=def.steps[mission.progress];mission.progress++;
      runBeat(pop,{line,zh,word:def.word||def.what,move:def.move||'hop',fx:def.fx||'sparkles'},{speak:true});
      if(mission.progress>=def.steps.length)setTimeout(()=>{if(mission.def===def)completeMission();},900);else setMission('active');
      return true;
    }
    if(!def.done){const beats=beatsFor(pop);if(beats){const n=Number(pop.dataset.beat)||0;pop.dataset.beat=String(n+1);runBeat(pop,beats[n%beats.length],{speak:true});}}
    completeMission();return true;
  }

  // Drag: the object follows the finger in its own plane and settles on the target when dropped there.
  document.addEventListener('pointerdown',()=>{ownedGesture=false;},true);
  $('pops').addEventListener('pointerdown',e=>{
    const pop=e.target.closest('.pop');if(!pop||gesture||!missionOwns(pop))return;
    e.stopImmediatePropagation();e.preventDefault();ownedGesture=true;hideHand();hideBubble();
    (mission.def.type==='drag'?startDrag:startHold)(pop,e);
  },true);
  const offsetOf=layer=>{const m=/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(layer.style.transform||'');return m?{x:+m[1],y:+m[2]}:{x:0,y:0};};
  function startDrag(pop,e){
    const layer=pop.querySelector('.pop-move'),box=pop.getBoundingClientRect();
    gesture={pop,layer,x:e.clientX,y:e.clientY,scale:box.width/pop.offsetWidth||1,base:offsetOf(layer),moved:false,id:e.pointerId};
    layer.style.transition='none';pop.classList.add('dragging');$('vocab').classList.remove('show');
    addEventListener('pointermove',moveDrag);addEventListener('pointerup',endDrag);addEventListener('pointercancel',endDrag);
  }
  function overlaps(pop,target){
    const a=(pop.querySelector('.pop-art')||pop).getBoundingClientRect(),b=(target.querySelector('.pop-art')||target).getBoundingClientRect();
    const cx=a.left+a.width/2,cy=a.top+a.height/2,padX=b.width*.2+24,padY=b.height*.2+24;
    return cx>b.left-padX&&cx<b.right+padX&&cy>b.top-padY&&cy<b.bottom+padY;
  }
  function moveDrag(e){
    if(!gesture||e.pointerId!==gesture.id)return;
    const dx=(e.clientX-gesture.x)/gesture.scale,dy=(e.clientY-gesture.y)/gesture.scale;
    if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>8)gesture.moved=true;
    gesture.layer.style.transform=`translate(${gesture.base.x+dx}px,${gesture.base.y+dy}px) scale(1.08)`;
    const target=popByLook(mission.def?.to);target?.classList.toggle('drop-ready',gesture.moved&&overlaps(gesture.pop,target));
  }
  function endDrag(e){
    if(!gesture||e.pointerId!==gesture.id)return;
    const {pop,layer,base,moved}=gesture,def=mission.def,target=popByLook(def?.to);
    endGesture();target?.classList.remove('drop-ready');
    if(mission.state==='active'&&moved&&target&&e.type==='pointerup'&&overlaps(pop,target)){
      const reach=def.reach??1,dx=((target.offsetLeft+target.offsetWidth/2)-(pop.offsetLeft+pop.offsetWidth/2))*reach,dy=-Math.min(36,target.offsetHeight*.18);
      layer.style.transform=`translate(${dx}px,${dy}px)`;pop.dataset.at=def.to;
      completeMission();return;
    }
    layer.style.transform=base.x||base.y?`translate(${base.x}px,${base.y}px)`:'';
    if(!moved){const beats=beatsFor(pop);if(beats){const n=Number(pop.dataset.beat)||0;pop.dataset.beat=String(n+1);pop.classList.add('played');runBeat(pop,beats[n%beats.length],{speak:true});}}
    else toast(`拖到 ${def.to} 那裡試試看！`);
    showHand();
  }

  // Hold: the object swells while pressed. Rhythm: each press is a long or short call.
  function startHold(pop,e){
    const def=mission.def;gesture={pop,at:performance.now(),id:e.pointerId};pop.classList.add('holding');
    clearTimeout(rhythmTimer);
    if(def.type==='rhythm'){callTone(true);animateArt(pop,...MOTIONS.inhale);}
    else{const art=pop.querySelector('svg');if(art&&typeof art.animate==='function'&&!reduceMotion()){art.getAnimations().forEach(a=>a.cancel());gesture.grow=art.animate([{transform:'scale(1)'},{transform:'scale(1.24)'}],{duration:def.ms||1600,easing:'ease-out',fill:'forwards'});}}
    addEventListener('pointerup',endHold);addEventListener('pointercancel',endHold);
  }
  function endHold(e){
    if(!gesture||e.pointerId!==gesture.id)return;
    const {pop,at}=gesture,held=performance.now()-at,def=mission.def;
    endGesture();
    if(mission.state!=='active')return;
    if(def.type==='rhythm'){rhythmPress(pop,held);return;}
    if(held<(def.ms||1600)*.75){animateArt(pop,...MOTIONS.shake);toast('再按久一點喔！ Hold a little longer.');showHand();return;}
    mission.progress++;
    const step=def.steps?.[mission.progress-1],last=mission.progress>=missionTotal(def);
    if(step)runBeat(pop,{line:step[0],zh:step[1],word:def.word||def.what,move:'exhale',fx:'puff'},{speak:true});
    if(last)setTimeout(()=>{if(mission.def===def)completeMission();},step?1500:0);else{setMission('active');showHand();}
  }
  function rhythmPress(pop,held){
    const def=mission.def,kind=held>=520?'L':'S',next=mission.seq+kind,expected=def.pattern[mission.seq.length];
    particles(kind==='L'?'echo':'notes',pop);
    if(!def.pattern.startsWith(next)){
      mission.seq='';setMission('active');animateArt(pop,...MOTIONS.shake);
      toast(expected==='L'?'先長按一次（長），再短按兩下（短、短）！':'這次要短按一下就放開！');showHand();return;
    }
    mission.seq=next;setMission('active');
    if(next===def.pattern){completeMission();return;}
    rhythmTimer=setTimeout(()=>{if(mission.state==='active'&&mission.seq){mission.seq='';setMission('active');toast('再試一次：一長、兩短');showHand();}},3500);
  }

  // Creature calls are short Web Audio tones: held while pressed, or played from a pattern.
  let tone=null;
  function callTone(on){
    if(!on){
      if(tone){try{const {ctx,gain,osc,lfo}=tone,t=ctx.currentTime;gain.gain.cancelScheduledValues(t);gain.gain.setValueAtTime(Math.max(.0001,gain.gain.value),t);gain.gain.exponentialRampToValueAtTime(.0001,t+.16);osc.stop(t+.18);lfo.stop(t+.18);}catch{/* already stopped */}}
      tone=null;return;
    }
    if(!sound)return;
    try{
      const ctx=audioContext();if(!ctx)return;
      const t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(220,t);osc.frequency.linearRampToValueAtTime(290,t+.3);
      lfo.frequency.value=6;depth.gain.value=9;lfo.connect(depth).connect(osc.frequency);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.2,t+.05);
      osc.connect(gain).connect(ctx.destination);osc.start(t);lfo.start(t);osc.stop(t+5);lfo.stop(t+5);tone={ctx,gain,osc,lfo};
    }catch{/* The call is decoration only. */}
  }
  function playCall(pattern,soft=false){
    if(!sound)return;
    try{
      const ctx=audioContext();if(!ctx)return;let t=ctx.currentTime+.05;
      for(const beat of pattern){
        const length=beat==='L'?.7:.2,osc=ctx.createOscillator(),gain=ctx.createGain(),peak=soft?.05:.18;
        osc.type='triangle';osc.frequency.setValueAtTime(soft?250:220,t);osc.frequency.linearRampToValueAtTime(soft?310:290,t+Math.min(.3,length));
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(peak,t+.04);gain.gain.setValueAtTime(peak,t+length-.06);gain.gain.exponentialRampToValueAtTime(.0001,t+length);
        osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+length+.02);t+=length+.22;
      }
    }catch{/* The call is decoration only. */}
  }

  /* ---------- pages ---------- */
  const originalRender=render;
  render=function(dir){
    originalRender(dir);
    $('card').scrollTop=0;nudgeNext(false);
    document.querySelectorAll('.w').forEach(w=>{w.tabIndex=0;w.setAttribute('role','button');w.setAttribute('aria-label','發音 '+w.textContent);});
    document.querySelectorAll('.pop').forEach((pop,i)=>{
      const entry=POPS[PAGES[page].s][i];
      if(Number.isFinite(entry.tagTop)&&pop.querySelector('.tag'))pop.querySelector('.tag').style.top=entry.tagTop+'px';
      if(entry.float)pop.querySelector('.shadow')?.remove(); // light and sky pieces cast no floor shadow
      pop.tabIndex=0;pop.setAttribute('role','button');pop.setAttribute('aria-label',entry.tag||'故事插畫');
      // Three layers, so a journey across the page, idle motion and a tap reaction never fight over
      // one transform: .pop-move (travel, page states) › .pop-art (idle motion) › svg (reactions).
      const move=document.createElement('div'),art=document.createElement('div');move.className='pop-move';art.className='pop-art';
      [...pop.childNodes].forEach(node=>(node.classList?.contains('shadow')||node.classList?.contains('tag')?move:art).append(node));
      move.prepend(art);pop.append(move);
      const look=entry.tag||artName(pop),idle=!entry.bob&&IDLE[kindOf(look)];
      pop.dataset.look=String(look).toLowerCase();
      if(idle){art.classList.add(idle);art.style.animationDelay=`${-(i*1.7+page*.6)%5}s`;}
      function respond(){const [frames,duration]=reaction(look);animateArt(pop,frames,duration);}
      pop.addEventListener('pointerdown',respond);
      pop.addEventListener('click',e=>e.stopPropagation());
      pop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(playAct(pop))return;respond();if(entry.tag)showVocab(entry.tag,pop);}});
    });
    startActs();prepareQuest();prepareMission();drawStars();
    if(isReading()){resumePage=page;post('pip:page',{page});warmAudio(page);}
    fit();
  };
  go=async function(n,dir){
    if(preparingArt||turning||!isReading()||n<0)return;
    stopRead();$('vocab').classList.remove('show');
    if(n>=PAGES.length){showEnd();return;}
    if(!await readyToTurn(n))return;
    turning=true;nudgeNext(false);hideBubble();endGesture();hideHand();setMission('none');pageSound();clearTimeout(sheetTimer);$('sheet').className='sheet';void $('sheet').offsetWidth;$('sheet').className='sheet go'+(dir<0?' back':'');sheetTimer=setTimeout(()=>{$('sheet').className='sheet';},950);$('card').classList.add('hide');
    setQuest('none');
    document.querySelectorAll('.pop').forEach(p=>p.classList.add('down'));
    turnTimer=setTimeout(()=>{page=n;render(dir);turning=false;prepareArt(page+1).catch(()=>{});if(mode==='read'&&autoRead)startRead();},480);
  };
  document.querySelector('#text').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const w=e.target.closest('.w');if(w){e.preventDefault();e.stopPropagation();showVocab(w.dataset.w,null,w.textContent);}}});
  // Block book shortcuts while an overlay or native button owns the keystroke.
  // One speed control, shared with the rest of EnglishGo: slow, normal, fast.
  const SPEEDS=[{value:.8,icon:'🐢',label:'慢速'},{value:1,icon:'1×',label:'正常'},{value:1.2,icon:'🐇',label:'快速'}];
  function currentSpeed(){
    const speed=Number(window.EnglishGoTTS?.getSettings?.().speed)||1;
    return SPEEDS.reduce((best,option)=>Math.abs(option.value-speed)<Math.abs(best.value-speed)?option:best);
  }
  function showSpeed(){
    const speed=currentSpeed(),button=$('btnSlow');
    button.textContent=speed.icon;button.classList.remove('off');button.classList.toggle('speed-normal',speed.value===1);
    button.title=`朗讀速度：${speed.label} ${speed.value}×`;button.setAttribute('aria-label',`朗讀速度：${speed.label} ${speed.value}×，點一下切換`);
  }
  $('btnSlow').onclick=()=>{
    const resume=playing||loading;stopRead();
    const next=SPEEDS[(SPEEDS.indexOf(currentSpeed())+1)%SPEEDS.length];
    window.EnglishGoTTS?.setSettings?.({speed:next.value});showSpeed();toast(`朗讀速度：${next.label} ${next.value}×`);
    if(resume)startRead();
  };
  addEventListener('englishgo:tts-settings-changed',showSpeed);addEventListener('englishgo:tts-installed',showSpeed);
  // "Read to me" names the big button; the mode switch says what each mode does.
  $('mRead').textContent='🎧 自動朗讀';$('mSelf').textContent='📖 自己讀';

  // Swipe across the scene or the story card to turn the page on touch screens.
  let touch=null;
  ['stage','card'].forEach(id=>{
    $(id).addEventListener('touchstart',e=>{const t=e.touches[0];touch=e.touches.length===1&&!ownedGesture?{x:t.clientX,y:t.clientY,at:Date.now()}:null;},{passive:true});
    $(id).addEventListener('touchend',e=>{
      if(!touch||!isReading())return;
      const t=e.changedTouches[0],dx=t.clientX-touch.x,dy=t.clientY-touch.y,quick=Date.now()-touch.at<700;touch=null;
      if(quick&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.6)go(page+(dx<0?1:-1),dx<0?1:-1);
    },{passive:true});
  });

  /* ---------- layout: desktop canvas, phone reflow, phone full screen ---------- */
  const originalFit=fit;
  function sizeBook(){
    // The tilted book is about 665px tall at scale 1; its near edge may run past the sides.
    const stage=$('stage'),scale=Math.min((innerWidth-12)/640,(stage.clientHeight-8)/665);
    $('app').style.setProperty('--book-scale',Math.max(.3,scale).toFixed(3));
  }
  fit=function(){
    const narrow=innerWidth<=600,immersive=body.classList.contains('immersive');
    if(narrow){$('app').style.transform='none';if(immersive)sizeBook();}else originalFit();
    if(immersive)return; // The host sizes a full-screen book.
    const report=()=>post('pip:height',{height:narrow?$('app').scrollHeight:Math.min(760,innerWidth*660/1040)});
    // Report now, and again after the next paint has settled late layout changes.
    report();requestAnimationFrame(report);
  };
  addEventListener('resize',fit);
  new ResizeObserver(fit).observe($('card'));

  /* ---------- cover, close and ending ---------- */
  const cover=$('coverOv').querySelector('.cover'),openBtn=$('openBook');
  const coverProgress=document.createElement('div');coverProgress.className='cover-progress';cover.querySelector('.zh').after(coverProgress);
  const restart=document.createElement('button');restart.type='button';restart.className='start-over';restart.textContent='從頭開始';restart.hidden=true;cover.append(restart);
  function updateCover(){
    const resume=resumePage>0;
    openBtn.textContent=resume?'Keep reading ✨':completed?'Read again ✨':'Open the book ✨';
    openBtn.setAttribute('aria-label',resume?`從第 ${resumePage+1} 頁繼續閱讀`:completed?'再讀一次':'打開書本');
    restart.hidden=!resume;cover.classList.toggle('has-resume',resume);
    const medals=missionsDone.size?` · 🏅 ${missionsDone.size} / ${missionCount()}`:'';
    coverProgress.textContent=resume?`★ ${stars.size} / ${PAGES.length}${medals} · 讀到第 ${resumePage+1} 頁`:completed?`★ ${stars.size} / ${PAGES.length}${medals} · 已讀完`:stars.size||missionsDone.size?`★ ${stars.size} / ${PAGES.length}${medals}`:'';
  }
  function setReading(open){
    body.classList.toggle('reading',open);post('pip:reading',{open});fit();
  }
  async function openStory(start=0){
    if(preparingArt||turning)return;
    stopRead();if(!await readyToTurn(start))return;
    $('coverOv').classList.add('hide');$('endOv').classList.add('hide');page=start;
    setReading(true);render(1);prepareArt(page+1).catch(()=>{});
    // The host confirms full screen a moment after opening; teach the swipe once it has.
    setTimeout(()=>{if(body.classList.contains('immersive')&&isReading()&&!swipeHintShown){swipeHintShown=true;toast('左右滑動就能翻頁');}},900);
    if(mode==='read')startRead();
  }
  function closeBook(){
    stopRead();setQuest('none');setMission('none');endGesture();hideHand();nudgeNext(false);hideBubble();$('vocab').classList.remove('show');
    if(!$('endOv').classList.contains('hide'))resumePage=0;
    $('endOv').classList.add('hide');$('coverOv').classList.remove('hide');$('card').classList.add('hide');
    drawStars();updateCover();setReading(false);
  }
  openBtn.onclick=()=>openStory(resumePage);
  restart.onclick=e=>{e.stopPropagation();resumePage=0;openStory(0);};
  const closeBtn=document.createElement('button');closeBtn.id='closeBook';closeBtn.type='button';closeBtn.textContent='✕';closeBtn.setAttribute('aria-label','收起書本');
  closeBtn.onclick=e=>{e.stopPropagation();closeBook();};$('app').append(closeBtn);

  const end=$('endOv').querySelector('.end'),again=$('again');
  const endStars=document.createElement('div');endStars.className='end-stars';
  const endSummary=document.createElement('p');endSummary.className='end-summary';
  const endMissions=document.createElement('p');endMissions.className='end-missions';
  const endReward=document.createElement('p');endReward.className='end-reward';endReward.setAttribute('role','status');
  const endActions=document.createElement('div');endActions.className='end-actions';
  const endGuide=document.createElement('button');endGuide.type='button';endGuide.className='end-btn';endGuide.textContent='✍️ 讀後探索';
  const endNext=document.createElement('button');endNext.type='button';endNext.className='end-btn';endNext.textContent='下一本 →';
  // The words the child searched for come back as a small collection to hear once more.
  const endWords=document.createElement('div');endWords.className='end-words';endWords.setAttribute('role','group');endWords.setAttribute('aria-label','這本書的找找看單字，點一下聽發音');
  again.replaceWith(endActions);endActions.append(again,endGuide,endNext);
  end.insertBefore(endSummary,endActions);end.insertBefore(endMissions,endActions);end.insertBefore(endReward,endActions);end.insertBefore(endWords,endActions);end.insertBefore(endStars,endSummary);
  function questWords(){
    const words=new Map();
    PAGES.forEach((_,i)=>{const word=questTarget(i);if(word)words.set(word,words.get(word)===true||stars.has(i));});
    return [...words];
  }
  function drawEndWords(){
    endWords.replaceChildren(...questWords().map(([word,found])=>{
      const button=document.createElement('button'),icon=document.createElement('span'),label=document.createElement('b');
      button.type='button';button.className='end-word'+(found?' found':'');button.lang='en';
      icon.setAttribute('aria-hidden','true');icon.textContent=VOCAB[word]?.[0]||'★';label.textContent=word;
      button.append(icon,label);
      button.setAttribute('aria-label',`${word} ${VOCAB[word]?.[1]||''}，${found?'已找到':'下次再找找看'}，點一下聽發音`);
      button.onclick=e=>{e.stopPropagation();say(word);};
      return button;
    }));
  }
  function showEnd(){
    setQuest('none');setMission('none');endGesture();hideHand();nudgeNext(false);hideBubble();$('endOv').classList.remove('hide');
    endStars.innerHTML=PAGES.map((_,i)=>`<i class="${stars.has(i)?'on':''}"></i>`).join('');
    endStars.setAttribute('aria-label',`找到 ${stars.size} / ${PAGES.length} 顆星星`);endStars.setAttribute('role','img');
    endSummary.textContent=stars.size===PAGES.length?`全部 ${PAGES.length} 顆星星都找到了！`:`你找到 ${stars.size} / ${PAGES.length} 顆星星`;
    endMissions.textContent=missionCount()?`🏅 故事任務 ${missionsDone.size} / ${missionCount()}${missionsDone.size===missionCount()?' · 全部完成！':''}`:'';
    drawEndWords();
    endReward.textContent='';
    completed=true;resumePage=0;drawStars();post('pip:finish');fit();
  }
  again.onclick=()=>openStory(0);
  endGuide.onclick=e=>{e.stopPropagation();post('pip:guide');if(body.classList.contains('immersive'))closeBook();};
  endNext.onclick=e=>{e.stopPropagation();stopRead();post('pip:next-book');};

  addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(vocabBox.classList.contains('show')){vocabBox.classList.remove('show');return;}
    if(body.classList.contains('immersive')&&body.classList.contains('reading'))closeBook();
  });
  addEventListener('pagehide',()=>{active=false;clearTimeout(turnTimer);clearTimeout(sheetTimer);clearTimeout(nextPageTimer);ambients.forEach(clearInterval);stopRead();});
  addEventListener('message',e=>{
    if(e.source!==parent||e.origin!==location.origin)return;
    const data=e.data||{};
    if(data.type==='pip:stop')stopRead();
    if(data.type==='pip:word'&&typeof data.word==='string'&&VOCAB[data.word])showVocab(data.word);
    if(data.type==='pip:immersive'){body.classList.toggle('immersive',data.active===true);fit();}
    if(data.type==='pip:reward'&&!$('endOv').classList.contains('hide')){
      endReward.textContent=data.xp>0?`+${data.xp} XP${data.first?' · 第一次讀完這本書！':''}`:data.first===false&&data.missing>0?`還有 ${data.missing} 頁沒讀過，讀完每一頁就能領取獎勵`:'';
    }
    if(data.type==='pip:init'){
      const valid=n=>Number.isInteger(n)&&n>=0&&n<PAGES.length;
      stars=new Set(Array.isArray(data.stars)?data.stars.filter(valid):[]);
      missionsDone=new Set(Array.isArray(data.missions)?data.missions.filter(n=>valid(n)&&missionFor(n)):[]);
      resumePage=valid(data.page)?data.page:0;completed=data.completed===true;
      drawStars();updateCover();
      if(data.autoOpen===true&&!isReading())openStory(0);
    }
  });

  /* ---------- offline audio pack ---------- */
  const status=document.createElement('button');status.id='audioStatus';status.type='button';status.setAttribute('aria-label','下載預錄朗讀，離線或連線不穩時使用');$('app').append(status);
  const pageItems=()=>window.PIP_AUDIO_ITEMS||[],wordList=()=>Object.values(window.PIP_WORD_AUDIO_ITEMS||{});
  async function refreshAudioStatus(){
    status.textContent='↓ 下載離線備用朗讀';
    try{
      const cache=await caches.open('storybook-audio-v1');
      const saved=new Set((await cache.keys()).map(request=>new URL(request.url).pathname));
      const all=[...pageItems(),...wordList()];
      if(all.length&&all.every(item=>saved.has(item.audioUrl))){status.textContent='✓ 離線備用朗讀已備妥';status.classList.add('ready');}
    }catch{/* Cache Storage is optional. */}
  }
  let downloading=false;
  async function preload(){
    if(downloading||typeof window.EnglishGoTTS?.preloadMany!=='function')return;
    downloading=true;status.disabled=true;status.classList.remove('ready');status.textContent=`↓ 正在下載 ${PAGES.length} 頁預錄朗讀與單字…`;
    const pages=pageItems(),words=wordList();
    let pageReady=0,wordReady=0;
    const show=()=>{status.textContent=`↓ 文章 ${pageReady}/${pages.length} · 單字 ${wordReady}/${words.length}`;};
    try{
      pageReady=await window.EnglishGoTTS.preloadMany(pages,{limit:pages.length,concurrency:3,onProgress:n=>{pageReady=n;show();}});
      wordReady=await window.EnglishGoTTS.preloadMany(words,{limit:words.length,concurrency:3,onProgress:n=>{wordReady=n;show();}});
      const done=pageReady===pages.length&&wordReady===words.length;
      status.textContent=done?'✓ 離線備用朗讀已備妥':`↓ 點此重試 · 文章 ${pageReady}/${pages.length} · 單字 ${wordReady}/${words.length}`;status.classList.toggle('ready',done);
    }catch{status.textContent='音檔下載未完成 · 點此重試';}
    finally{downloading=false;status.disabled=false;}
  }
  status.onclick=e=>{e.stopPropagation();preload();};

  coverArt();render(1);$('card').classList.add('hide');updateCover();showSpeed();fit();prepareArt(0).catch(()=>{});
  warmAudio(0,{words:false});refreshAudioStatus();
  post('pip:ready');
})();
