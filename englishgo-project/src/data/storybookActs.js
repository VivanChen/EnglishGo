// Story acts: what each pop-up does when the reader taps it, page by page.
// A tap plays the object's next "beat" (taps cycle through them), so the same fox can
// count stars on one page, gasp at a falling star on the next, and fall asleep at the end.
// The narration also cues an object the first time its word is read aloud on a page.
//
// beat fields
//  line / zh  speech bubble (spoken in the learner's voice; zh shows with the 中 button)
//  word       a story word whose recording plays if the cloud voice is unavailable (defaults to the object)
//  move       motion of the artwork                      (ACT_MOTIONS)
//  fx         particles around the object                (ACT_FX)
//  state      a look that stays for the page             (ACT_STATES; 'normal' clears it)
//  to         jump over to another object on the page and stay there (reach: share of the way, default 1)
//  scene      page atmosphere to switch on / clear       (ACT_SCENES)
//  ambient    particles that keep repeating (null stops them)
//  cue        [object, beat, delay?] another object answers without a bubble
//  call       a creature call played as tones, 'L' long and 'S' short (soft: an echo); replaces the spoken line
export const ACT_MOTIONS = ['hop', 'bigHop', 'bounce', 'wave', 'nod', 'shake', 'tremble', 'flip', 'grow', 'spin', 'swing', 'rock', 'sway', 'drift', 'stomp', 'inhale', 'exhale', 'dance', 'sweep', 'swim'];
export const ACT_FX = ['hearts', 'tears', 'sparkles', 'stars', 'notes', 'zzz', 'question', 'exclaim', 'leaves', 'drops', 'bubbles', 'ripples', 'anger', 'steam', 'storm', 'glow', 'puff', 'echo', 'zap', 'splash', 'crash', 'wind'];
export const ACT_STATES = ['off', 'lit', 'sleep', 'low', 'gone', 'normal'];
export const ACT_SCENES = ['dark', 'dusk', 'glow', 'rain', 'mist', 'stars', 'beam', 'shine', 'sun', 'flash'];
export const ACT_MISSIONS = ['tap', 'count', 'drag', 'hold', 'rhythm'];

const say = (line, zh, extra = {}) => ({ line, zh, ...extra });
const sway = (word, fx = 'leaves') => [{ move: 'sway', fx, word }];

export const STORYBOOK_ACTS = {
  'pip-and-the-lost-star': {
    names: { pip: 'fox' },
    pages: [
      { start: { scene: ['stars'] }, acts: {
        fox: [say('One, two, three...', '一、二、三……', { word: 'three', move: 'nod', fx: 'stars' }), say('I love the stars!', '我好喜歡星星！', { word: 'stars', move: 'bigHop', fx: 'hearts' }), say('Every night, I count.', '每天晚上我都在數。', { word: 'counted', move: 'sway', fx: 'sparkles' })],
        house: [say('My small house by the hill.', '我在山丘旁的小房子。', { word: 'house', move: 'grow', state: 'lit', fx: 'sparkles' })],
        tree: sway('tree'), bush: [say('Rustle, rustle!', '沙沙、沙沙！', { word: 'bush', move: 'shake', fx: 'leaves' })],
      } },
      { acts: {
        star: [say('Plop!', '噗通！', { word: 'plop', move: 'bounce', fx: 'sparkles' }), say('I fell from the sky!', '我從天空掉下來了！', { word: 'fell', move: 'tremble', fx: 'stars' })],
        fox: [say('What was that?', '那是什麼？', { word: 'star', move: 'flip', fx: 'question' }), say('A star in my garden!', '我的花園裡有一顆星星！', { word: 'garden', move: 'bigHop', fx: 'exclaim' })],
        garden: [say('A soft landing.', '軟軟地降落。', { word: 'soft', move: 'sway', fx: 'sparkles' })],
        tree: sway('tree'), house: [say('Plop! Did you hear that?', '噗通！你聽到了嗎？', { word: 'plop', move: 'grow', state: 'lit' })],
      } },
      { start: { ambient: { star: 'tears' } }, acts: {
        fox: [say('Are you lost?', '你迷路了嗎？', { word: 'lost', move: 'nod', fx: 'question' }), say('Do not cry, little star.', '別哭，小星星。', { word: 'star', move: 'hop', fx: 'hearts', cue: ['star', { move: 'bounce', fx: 'sparkles', ambient: null }] })],
        star: [say('I cannot find my way home.', '我找不到回家的路。', { word: 'home', move: 'tremble', fx: 'tears' }), say('Blink, blink.', '眨眨眼。', { word: 'blinked', move: 'grow', fx: 'sparkles' })],
        tree: sway('tree'), bush: sway('bush'),
      } },
      { acts: {
        fox: [say('Over the hill we go!', '我們翻過山丘囉！', { word: 'hill', move: 'bounce' }), say('The grass is wet and cool.', '草地濕濕涼涼的。', { word: 'wet', move: 'tremble', fx: 'drops' })],
        basket: [say('The star is in the basket.', '星星在籃子裡。', { word: 'basket', move: 'rock', fx: 'sparkles' })],
        star: [say('Wheee!', '咻～！', { word: 'star', move: 'spin', fx: 'stars' })],
        grass: [say('Wet and cool!', '濕濕涼涼的！', { word: 'cool', move: 'sway', fx: 'drops' })],
        tree: sway('tree'),
      } },
      { start: { scene: ['dark'] }, acts: {
        lamp: [say('I shine like a little lamp.', '我像一盞小燈一樣發亮。', { word: 'lamp', move: 'grow', fx: 'glow', state: 'lit', scene: ['glow'], clear: ['dark'] }), say('Shine, shine!', '亮晶晶！', { word: 'shone', move: 'spin', fx: 'sparkles' })],
        owl: [say('Hoo! Who is there?', '呼！是誰在那裡？', { word: 'owl', move: 'flip', fx: 'question' }), say('Oh, it is Pip. Hoo, hoo!', '喔，是皮皮。呼呼！', { word: 'owl', move: 'nod', fx: 'notes' })],
        fox: [say('It is me, Pip!', '是我，皮皮！', { word: 'pip', move: 'wave' }), say('The forest is dark.', '森林好暗。', { word: 'dark', move: 'tremble', fx: 'question' })],
        tree: sway('tree'),
      } },
      { start: { ambient: { wind: 'wind' } }, acts: {
        wind: [say('Whoosh! The wind is cold.', '呼～風好冷。', { word: 'wind', move: 'drift', fx: 'wind' })],
        fox: [say('Up, up, up!', '往上、往上、再往上！', { word: 'up', move: 'bounce' }), say('Brr! It is cold.', '好冷！', { word: 'cold', move: 'tremble', fx: 'wind' })],
        star: [say('I grow brighter and brighter!', '我越來越亮了！', { word: 'brighter', move: 'grow', fx: 'glow', state: 'lit' })],
        rock: [say('Climb up the rocks!', '爬上岩石！', { word: 'rock', move: 'stomp', fx: 'puff' })],
        cloud: [{ move: 'drift', fx: 'wind', word: 'wind' }],
      } },
      { start: { scene: ['stars'] }, acts: {
        star: [say('Thank you, Pip!', '謝謝你，皮皮！', { word: 'thank', move: 'dance', fx: 'stars' }), say('Up I go!', '我要上去囉！', { word: 'jumped', fx: 'stars', state: 'gone' })],
        fox: [say('The sky is so close!', '天空好近！', { word: 'sky', move: 'bigHop', fx: 'sparkles' }), say('Goodbye, little star!', '再見，小星星！', { word: 'star', move: 'wave', fx: 'hearts' })],
        sky: [say('At the top, the sky is close.', '在山頂，天空好近。', { word: 'sky', move: 'drift', fx: 'sparkles' })],
        top: [say('We made it to the top!', '我們到山頂了！', { word: 'top', move: 'stomp', fx: 'stars' })],
        cloud: [{ move: 'drift', fx: 'sparkles', word: 'sky' }],
      } },
      { start: { scene: ['stars'] }, acts: {
        fox: [say('One star always winks back.', '總有一顆星星對我眨眼。', { word: 'winks', move: 'flip', fx: 'stars' }), say('Good night!', '晚安！', { word: 'night', state: 'sleep', ambient: 'zzz' })],
        home: [say('Home, sweet home.', '甜蜜的家。', { word: 'home', move: 'grow', state: 'lit', fx: 'sparkles' })],
        tree: sway('tree'), bush: sway('bush'),
      } },
    ],
  },

  'otto-and-the-lantern-boat': {
    names: { otto: 'otter', mom: 'mother' },
    pages: [
      { acts: {
        otter: [say('Hi! I am Otto.', '嗨！我是奧圖。', { word: 'otto', move: 'wave', fx: 'hearts' }), say('I am a little otter.', '我是一隻小水獺。', { word: 'otter', move: 'bounce' }), say('Shh. The pond is quiet.', '噓，池塘很安靜。', { word: 'quiet', move: 'nod' })],
        boat: [say('A small red boat!', '一艘紅色的小船！', { word: 'boat', move: 'rock', fx: 'ripples' })],
        reeds: [say('Swish, swish.', '沙沙，沙沙。', { word: 'reeds', move: 'sway', fx: 'leaves' })],
      } },
      { start: { scene: ['dusk'], states: { lantern: 'off' } }, acts: {
        lantern: [say('Glow, little light!', '亮起來吧，小燈光！', { word: 'glow', move: 'grow', fx: 'glow', state: 'lit', scene: ['glow'] }), say('A paper lantern.', '一盞紙燈籠。', { word: 'lantern', move: 'swing', fx: 'sparkles' })],
        otter: [say('The sun goes down.', '太陽下山了。', { word: 'sun', move: 'flip' }), say('I light my lantern.', '我點亮我的燈籠。', { word: 'lights', move: 'hop', cue: ['lantern', { move: 'grow', fx: 'glow', state: 'lit', scene: ['glow'] }] })],
        boat: [say('The pond gets dark.', '池塘變暗了。', { word: 'dark', move: 'rock', fx: 'ripples' })],
      } },
      { start: { ambient: { duck: 'tears' } }, acts: {
        duck: [say("I can't find my mom!", '我找不到我的媽媽！', { word: 'mom', move: 'tremble', fx: 'tears' }), say('Waaah!', '哇～', { word: 'crying', move: 'shake', fx: 'tears' })],
        otter: [say('Who is crying?', '是誰在哭？', { word: 'crying', move: 'flip', fx: 'question' }), say('Do not cry. I can help!', '別哭，我可以幫忙！', { word: 'otter', move: 'hop', fx: 'hearts', cue: ['duck', { move: 'bounce', fx: 'hearts', ambient: null }] })],
        reeds: [say('A sad sound in the reeds.', '蘆葦裡傳來難過的聲音。', { word: 'sad', move: 'sway', fx: 'leaves' })],
      } },
      { acts: {
        duck: [say('Can I hop in?', '我可以跳上船嗎？', { word: 'hop', move: 'hop', fx: 'question' }), say('Quack!', '呱！', { word: 'duck', move: 'bounce', fx: 'notes' })],
        frog: [say('Ribbit! Where are you going?', '呱呱！你們要去哪裡？', { word: 'ribbit', move: 'bigHop', fx: 'question' }), say('Ribbit, ribbit!', '呱呱、呱呱！', { word: 'frog', move: 'bounce', fx: 'ripples' })],
        boat: [say('We float past the frog.', '我們漂過青蛙。', { word: 'float', move: 'rock', fx: 'ripples' })],
      } },
      { acts: {
        fish: [say('One!', '一！', { word: 'fish', move: 'swim', fx: 'bubbles' }), say('Two!', '二！', { word: 'fish', move: 'swim', fx: 'bubbles' }), say('Three silver fish!', '三條銀色的小魚！', { word: 'three', move: 'swim', fx: 'sparkles' })],
        frog: [say('Follow the fish!', '跟著魚走！', { word: 'follow', move: 'bigHop', fx: 'exclaim' })],
        boat: [say('We are looking for Mother Duck.', '我們在找鴨媽媽。', { word: 'looking', move: 'rock', fx: 'ripples' })],
      } },
      { start: { scene: ['dusk'], states: { moon: 'low' } }, acts: {
        moon: [say('The moon comes out.', '月亮出來了。', { word: 'moon', state: 'normal', fx: 'glow', scene: ['shine'], clear: ['dusk'] }), say('The water shines like silver.', '水面像銀子一樣閃閃發亮。', { word: 'shines', move: 'grow', fx: 'sparkles' })],
        fish: [say('Swim past the tall reeds!', '游過高高的蘆葦！', { word: 'swim', move: 'swim', fx: 'bubbles' })],
        reeds: [say('Tall, tall reeds.', '高高的蘆葦。', { word: 'tall', move: 'sway', fx: 'leaves' })],
      } },
      { acts: {
        mother: [say('Quack! Quack!', '呱！呱！', { word: 'quack', move: 'bounce', fx: 'notes' }), say('My little duck!', '我的小鴨子！', { word: 'mother', move: 'hop', fx: 'hearts' })],
        duck: [say('Mom! Mom!', '媽媽！媽媽！', { word: 'mom', move: 'bigHop', fx: 'hearts' })],
        boat: [say('Mother Duck is calling!', '鴨媽媽在呼喚！', { word: 'calling', move: 'rock', fx: 'ripples' })],
      } },
      { start: { scene: ['dusk'], states: { lantern: 'lit' } }, acts: {
        otter: [say('Good night, pond!', '晚安，池塘！', { word: 'night', move: 'wave', fx: 'hearts' }), say('What a big smile!', '好大的笑容！', { word: 'smile', move: 'dance', fx: 'stars' }), say('Zzz...', '呼呼大睡……', { word: 'night', state: 'sleep', ambient: 'zzz' })],
        lantern: [say('My lantern glows all night.', '我的燈籠亮了一整夜。', { word: 'lantern', move: 'swing', fx: 'glow', scene: ['glow'] })],
        home: [say('Home again!', '又回到家了！', { word: 'home', move: 'grow', state: 'lit', fx: 'sparkles' })],
      } },
    ],
  },

  'milo-and-the-little-storm': {
    names: { milo: 'prince' },
    pages: [
      { acts: {
        prince: [say('Come and play, Ruby!', '露比，來一起玩！', { word: 'play', move: 'wave', fx: 'hearts' }), say('I wear a little crown.', '我戴著一頂小皇冠。', { word: 'crown', move: 'hop', fx: 'sparkles' })],
        ruby: [say('Yay! I am coming!', '耶！我來了！', { word: 'ruby', move: 'bounce', fx: 'notes' })],
        castle: [say('A castle of wooden blocks.', '一座木頭積木城堡。', { word: 'castle', move: 'grow', fx: 'stars' })],
      } },
      { acts: {
        ruby: [say('Oh no! My ribbon!', '糟糕！我的緞帶！', { word: 'ribbon', move: 'tremble', fx: 'exclaim' }), say('Oops!', '哎呀！', { word: 'ruby', move: 'shake', fx: 'question' })],
        blocks: [say('Crash!', '嘩啦！', { word: 'crash', move: 'stomp', fx: 'crash' })],
        prince: [say('My castle fell!', '我的城堡倒了！', { word: 'fell', move: 'shake', fx: 'anger' }), say('I feel a storm inside.', '我覺得心裡有一場風暴。', { word: 'storm', move: 'tremble', fx: 'storm' })],
      } },
      { start: { ambient: { prince: 'steam' } }, acts: {
        prince: [say('I am angry!', '我好生氣！', { word: 'angry', move: 'stomp', fx: 'anger' }), say('My cheeks feel hot.', '我的臉頰好燙。', { word: 'hot', move: 'shake', fx: 'steam' })],
        anger: [say('Rumble, rumble!', '轟隆、轟隆！', { word: 'storm', move: 'shake', fx: 'storm' })],
        blocks: [say('I want to kick the blocks!', '我想踢積木！', { word: 'kick', move: 'tremble', fx: 'exclaim' })],
        ruby: [say('Milo is angry.', '米洛生氣了。', { word: 'angry', move: 'tremble', fx: 'question' })],
      } },
      { acts: {
        prince: [say('I need some space.', '我需要一點空間。', { word: 'space', move: 'nod' }), say('Stop, feet.', '腳，停下來。', { word: 'stopped', move: 'stomp', fx: 'puff' })],
        tree: [say('A safe place by the tree.', '樹旁邊是個安全的地方。', { word: 'tree', move: 'sway', fx: 'leaves' })],
        ruby: [say('I will wait nearby.', '我會在旁邊等。', { word: 'waited', move: 'nod', fx: 'hearts' })],
      } },
      { acts: {
        breathe: [say('Breathe in slowly...', '慢慢吸氣……', { word: 'breathed', move: 'inhale' }), say('...and blow out gently.', '……再輕輕吐氣。', { word: 'gently', move: 'exhale', fx: 'puff' })],
        prince: [say('In and out.', '吸氣，吐氣。', { word: 'out', move: 'inhale', fx: 'sparkles' }), say('My hands begin to open.', '我的手開始放鬆張開。', { word: 'hands', move: 'nod', fx: 'hearts' })],
        ruby: [say('You can do it, Milo.', '你可以的，米洛。', { word: 'milo', move: 'nod', fx: 'hearts' })],
      } },
      { acts: {
        prince: [say('I feel sad and angry.', '我覺得難過又生氣。', { word: 'sad', move: 'nod', fx: 'tears' }), say('I worked hard on my castle.', '我很努力蓋我的城堡。', { word: 'worked', move: 'shake' })],
        ruby: [say('I am sorry. Can I help you?', '對不起，我可以幫你嗎？', { word: 'sorry', move: 'nod', fx: 'hearts' })],
        blocks: [say('Let us build again!', '我們再蓋一次吧！', { word: 'blocks', move: 'bounce', fx: 'sparkles' })],
      } },
      { acts: {
        bridge: [say('A wide bridge!', '一座寬寬的橋！', { word: 'bridge', move: 'grow', fx: 'stars' })],
        ruby: [say('I tie my ribbon to the top.', '我把緞帶綁在最上面。', { word: 'ribbon', move: 'hop', fx: 'sparkles' })],
        prince: [say('Please hold this block.', '請幫我拿著這塊積木。', { word: 'hold', move: 'nod' }), say('We built it together!', '我們一起蓋好了！', { word: 'together', move: 'bounce', fx: 'hearts' })],
      } },
      { start: { scene: ['sun'] }, acts: {
        prince: [say('Stop, breathe, and use my words.', '停下來、呼吸、說出來。', { word: 'words', move: 'nod', fx: 'sparkles' }), say('A little anger is okay.', '有一點點生氣也沒關係。', { word: 'okay', move: 'bounce', fx: 'hearts' })],
        ruby: [say('Hooray!', '萬歲！', { word: 'ruby', move: 'dance', fx: 'hearts' })],
        bridge: [say('Our bridge!', '我們的橋！', { word: 'bridge', move: 'grow', fx: 'stars' })],
      } },
    ],
  },

  'dori-and-the-echo-in-the-mist': {
    names: { dori: 'triceratops', mom: 'mother' },
    pages: [
      { acts: {
        triceratops: [say('I am Dori!', '我是朵里！', { word: 'dori', move: 'hop', fx: 'hearts' }), say('The air smells of rain.', '空氣中有雨的味道。', { word: 'rain', move: 'nod', fx: 'drops' })],
        mother: [say('Stay where I can see you.', '待在我看得到你的地方。', { word: 'stay', move: 'nod' }), say('One long sound, then two short ones.', '一聲長、兩聲短。', { word: 'sound', move: 'stomp', fx: 'notes' })],
      } },
      { start: { scene: ['mist'] }, acts: {
        triceratops: [say('Mom?', '媽媽？', { word: 'mom', move: 'flip', fx: 'question' }), say('Stop somewhere safe.', '在安全的地方停下來。', { word: 'safe', move: 'tremble' })],
        stone: [say('A flat stone. I will stop here.', '一塊平平的石頭，我先停在這裡。', { word: 'stone', move: 'grow', fx: 'sparkles' })],
        fern: [say('Drip, drip.', '滴答、滴答。', { word: 'dripping', move: 'sway', fx: 'drops' })],
      } },
      { acts: {
        footprints: [say('Narrow and pointed...', '又窄又尖……', { word: 'narrow', move: 'grow', fx: 'question' }), say("Not Mom's tracks!", '不是媽媽的腳印！', { word: 'tracks', move: 'shake', fx: 'exclaim' })],
        triceratops: [say('Something looks wrong.', '好像有哪裡不對。', { word: 'wrong', move: 'flip', fx: 'question' }), say('I need better evidence.', '我需要更好的證據。', { word: 'evidence', move: 'nod' })],
        fern: sway('fern', 'drops'),
      } },
      { start: { scene: ['mist'] }, acts: {
        triceratops: [say('Hooo! Hoo! Hoo!', '嗚～！嗚！嗚！（一長兩短）', { word: 'call', move: 'stomp', fx: 'notes', call: 'LSS', cue: ['echo', { move: 'drift', fx: 'echo', call: 'LSS', soft: true }, 1900] }), say('Is that an answer?', '那是回應嗎？', { word: 'answer', move: 'flip', fx: 'question' })],
        echo: [say('...hooo! hoo! hoo!', '……嗚～！嗚！嗚！', { word: 'echo', move: 'drift', fx: 'echo', call: 'LSS', soft: true }), say('It copies me exactly.', '它完全照著我學。', { word: 'copied', move: 'shake', fx: 'question' })],
        fern: sway('fern', 'drops'),
      } },
      { start: { scene: ['rain'] }, acts: {
        triceratops: [say('The water is rising!', '水在上升！', { word: 'rising', move: 'tremble', fx: 'exclaim' }), say('I need a dry place.', '我需要一個乾的地方。', { word: 'dry', move: 'flip', fx: 'question' })],
        fern: [say('A giant fern!', '一株巨大的蕨類！', { word: 'fern', move: 'grow', fx: 'leaves' })],
        stone: [say('The stone is still in sight.', '石頭還看得到。', { word: 'stone', move: 'grow', fx: 'ripples' })],
      } },
      { start: { scene: ['mist'], ambient: { triceratops: 'tears' } }, acts: {
        triceratops: [say('I feel lonely...', '我覺得好孤單……', { word: 'lonely', move: 'tremble', fx: 'tears' }), say('Slow breaths...', '慢慢呼吸……', { word: 'breaths', move: 'inhale', ambient: null }), say('Hooo! Hoo! Hoo!', '一長兩短的呼喚！', { word: 'signal', move: 'stomp', fx: 'notes', call: 'LSS', ambient: null, cue: ['signal', { move: 'grow', fx: 'echo' }, 1900] })],
        signal: [say('One long call and two short ones.', '一聲長、兩聲短的呼喚。', { word: 'signal', move: 'drift', fx: 'echo' })],
        fern: sway('fern', 'drops'),
      } },
      { acts: {
        mother: [say('Dori! Stay there.', '朵里！待在那裡。', { word: 'dori', move: 'stomp', fx: 'exclaim' }), say('I am coming!', '我來了！', { word: 'coming', move: 'bounce', fx: 'hearts' })],
        triceratops: [say('Mom! I am here!', '媽媽！我在這裡！', { word: 'mom', move: 'bigHop', fx: 'hearts' }), say('This is not an echo.', '這不是回音。', { word: 'echo', move: 'nod' })],
        fern: sway('fern'),
      } },
      { start: { scene: ['sun'] }, acts: {
        mother: [say('You made careful choices.', '你做了很謹慎的選擇。', { word: 'careful', move: 'nod', fx: 'hearts' })],
        triceratops: [say('I was afraid.', '我剛才好害怕。', { word: 'afraid', move: 'nod' }), say('Pause, check the clues, ask for help!', '停一下、檢查線索、求助！', { word: 'clues', move: 'dance', fx: 'stars' }), say('Mom!', '媽媽！', { word: 'mom', move: 'bigHop', fx: 'hearts' })],
      } },
    ],
  },

  'nova-and-the-silent-lighthouse': {
    names: { grandfather: 'grandpa' },
    pages: [
      { acts: {
        nova: [say('Every summer, I visit the island.', '每年夏天我都會來這座島。', { word: 'summer', move: 'wave', fx: 'hearts' }), say('An old blue notebook!', '一本舊舊的藍色筆記本！', { word: 'notebook', move: 'hop', fx: 'sparkles' })],
        grandpa: [say('Someone still has to pay attention.', '還是要有人用心留意。', { word: 'attention', move: 'nod' }), say('Forty years at this lighthouse.', '在這座燈塔守了四十年。', { word: 'forty', move: 'nod', fx: 'stars' })],
        lighthouse: [say('The light works automatically.', '燈會自動運作。', { word: 'automatically', state: 'lit', fx: 'glow' })],
        notebook: [say('Drawings, numbers, and careful notes.', '圖畫、數字和仔細的筆記。', { word: 'drawings', move: 'flip', fx: 'sparkles' })],
      } },
      { start: { scene: ['rain', 'dusk'] }, acts: {
        radio: [say('A strong storm is coming!', '強烈暴風雨要來了！', { word: 'storm', move: 'shake', fx: 'zap' }), say('All boats, return to the harbor.', '所有船隻返回港口。', { word: 'harbor', move: 'shake', fx: 'exclaim' })],
        grandpa: [say("Captain Leo's boat isn't back yet.", '雷歐船長的船還沒回來。', { word: 'captain', move: 'tremble', fx: 'question' })],
        lighthouse: [say('Huge waves crash against the rocks.', '巨浪拍打岩石。', { word: 'waves', move: 'tremble', fx: 'splash' })],
      } },
      { start: { scene: ['dark', 'rain'], states: { lighthouse: 'off' } }, acts: {
        lighthouse: [say('The great light is gone.', '那道巨大的光不見了。', { word: 'light', move: 'tremble', fx: 'question' })],
        nova: [say('Someone has to pay attention.', '一定要有人用心留意。', { word: 'attention', move: 'nod', fx: 'sparkles' }), say('My heart is racing!', '我的心跳好快！', { word: 'racing', move: 'tremble', fx: 'exclaim' })],
        grandpa: [say('The power line must be down.', '電線一定是斷了。', { word: 'power', move: 'nod', fx: 'zap', scene: ['flash'] })],
      } },
      { start: { scene: ['dark', 'rain'], states: { lighthouse: 'off' } }, acts: {
        nova: [say('Up the narrow stairs!', '爬上窄窄的樓梯！', { word: 'stairs', move: 'bounce' }), say('I found the switch!', '我找到開關了！', { word: 'switch', move: 'bigHop', fx: 'exclaim' })],
        toolbox: [say('Take the toolbox and go ahead.', '拿著工具箱先上去。', { word: 'toolbox', move: 'grow', fx: 'sparkles' })],
        lighthouse: [say('Switch to the backup battery.', '切換到備用電池。', { word: 'backup', move: 'tremble', fx: 'zap' })],
      } },
      { start: { scene: ['dark'] }, acts: {
        battery: [say('One red wire is loose!', '有一條紅色電線鬆脫了！', { word: 'loose', move: 'shake', fx: 'zap' }), say('Fasten it tightly.', '把它鎖緊。', { word: 'fastened', move: 'nod', fx: 'sparkles' })],
        nova: [say('I noticed a difference.', '我發現了一個不同。', { word: 'difference', move: 'flip', fx: 'question' }), say('Safety comes before speed.', '安全比速度重要。', { word: 'safety', move: 'nod' })],
        toolbox: [say('Good eyes!', '眼力真好！', { word: 'toolbox', move: 'grow', fx: 'stars' })],
      } },
      { start: { scene: ['dark', 'rain'], states: { lighthouse: 'off', beam: 'off' } }, acts: {
        lighthouse: [say('The lamp only flickers...', '燈只是閃了一下……', { word: 'flickered', move: 'tremble', fx: 'zap' }), say('The great lens begins to turn!', '巨大的透鏡開始轉動！', { word: 'lens', state: 'lit', fx: 'glow', scene: ['beam'], clear: ['dark'], cue: ['beam', { state: 'lit', move: 'sweep' }] })],
        beam: [say('A bright beam sweeps across the sea.', '一道明亮的光束掃過海面。', { word: 'beam', state: 'lit', move: 'sweep', scene: ['beam'], clear: ['dark'] })],
        radio: [say('Follow the light!', '跟著燈光走！', { word: 'follow', move: 'shake', fx: 'zap' }), say('Stay to the left of the rocks!', '保持在岩石的左邊！', { word: 'rocks', move: 'shake', fx: 'exclaim' })],
      } },
      { start: { scene: ['beam', 'rain'], states: { lighthouse: 'lit' } }, acts: {
        boat: [say('I see it! I can see the light!', '我看到了！我看得到燈光了！', { word: 'light', move: 'rock', fx: 'splash' }), say('Safe in the harbor.', '安全回到港口。', { word: 'harbor', move: 'rock', fx: 'hearts', clear: ['rain'] })],
        lighthouse: [say('Thank you, lighthouse!', '謝謝你，燈塔！', { word: 'lighthouse', move: 'grow', fx: 'glow' })],
        rocks: [say('Turn away from the rocks!', '轉離岩石！', { word: 'rocks', move: 'stomp', fx: 'splash' })],
      } },
      { start: { scene: ['sun'] }, acts: {
        nova: [say('Check the wires first.', '先檢查電線。', { word: 'wire', move: 'nod', fx: 'sparkles' }), say('Never stop paying attention.', '永遠不要停止留心。', { word: 'attention', move: 'bounce', fx: 'stars' })],
        grandpa: [say('That is what a real keeper does.', '這就是真正的燈塔守護人。', { word: 'keeper', move: 'nod', fx: 'hearts' })],
        notebook: [say('A new page in my own handwriting.', '用我自己的字跡寫下新的一頁。', { word: 'handwriting', move: 'flip', fx: 'sparkles' })],
      } },
    ],
  },
};

// Story missions: one hands-on task per page, offered after the find-it star.
//  tap     tap the object (its own beat plays, or `done` when given)
//  count   tap it once per step; each step is spoken ([line, zh])
//  drag    drag `what` onto `to` (reach: share of the way it settles)
//  hold    press and hold for `ms`, `count` times (steps are spoken on each release)
//  rhythm  long and short presses in `pattern`, e.g. 'LSS' = one long, two short
// say / zh is the instruction, word its recorded fallback, done the beat that celebrates.
const tap = (what, say, zh, extra = {}) => ({ type: 'tap', what, say, zh, ...extra });
const count = (what, steps, say, zh, extra = {}) => ({ type: 'count', what, steps, say, zh, ...extra });
const drag = (what, to, say, zh, extra = {}) => ({ type: 'drag', what, to, say, zh, ...extra });
const hold = (what, say, zh, extra = {}) => ({ type: 'hold', what, say, zh, count: 1, ms: 1600, ...extra });
const rhythm = (what, pattern, say, zh, extra = {}) => ({ type: 'rhythm', what, pattern, say, zh, ...extra });
const ONE_TWO_THREE = [['One!', '一！'], ['Two!', '二！'], ['Three!', '三！']];

const STORYBOOK_MISSIONS = {
  'pip-and-the-lost-star': [
    count('fox', ONE_TWO_THREE, 'Count the stars with Pip!', '和皮皮一起數星星！', { word: 'counted', done: say('Three stars!', '三顆星星！', { word: 'three', move: 'bigHop', fx: 'stars' }) }),
    drag('fox', 'star', 'Help Pip run to the star!', '幫皮皮跑去看星星！', { word: 'star', reach: 0.7, done: say('A star in my garden!', '我的花園裡有一顆星星！', { word: 'garden', move: 'hop', fx: 'exclaim' }) }),
    count('star', [['Hello, star!', '哈囉，星星！'], ['Do not cry.', '別哭。'], ['We can help!', '我們可以幫忙！']], 'Cheer up the little star!', '讓小星星開心起來！', { word: 'star', done: say('Thank you!', '謝謝你！', { word: 'thank', move: 'bounce', fx: 'hearts', ambient: null }) }),
    drag('star', 'basket', 'Put the star in the basket!', '把星星放進籃子裡！', { word: 'basket', done: say('Into the basket!', '放進籃子囉！', { word: 'basket', move: 'bounce', fx: 'sparkles' }) }),
    tap('lamp', 'Make the star shine like a lamp!', '讓星星像小燈一樣發亮！', { word: 'lamp' }),
    hold('star', 'Hold the star: brighter and brighter!', '按住星星：越來越亮！', { word: 'brighter', ms: 1800, done: say('Brighter and brighter!', '越來越亮！', { word: 'brighter', state: 'lit', fx: 'glow' }) }),
    drag('star', 'sky', 'Help the star jump back into the sky!', '幫星星跳回天空！', { word: 'sky', done: say('Thank you, Pip!', '謝謝你，皮皮！', { word: 'thank', state: 'gone', fx: 'stars' }) }),
    tap('fox', 'Say good night to Pip!', '跟皮皮說晚安！', { word: 'night', done: say('Good night!', '晚安！', { word: 'night', state: 'sleep', ambient: 'zzz' }) }),
  ],
  'otto-and-the-lantern-boat': [
    drag('otter', 'boat', 'Help Otto get in his boat!', '幫奧圖坐上他的小船！', { word: 'boat', reach: 0.8, done: say('My small red boat!', '我的紅色小船！', { word: 'boat', move: 'bounce', fx: 'ripples' }) }),
    tap('lantern', 'Tap the lantern to light it!', '點一下燈籠把它點亮！', { word: 'lantern' }),
    count('duck', [['Do not cry.', '別哭。'], ['I can help!', '我可以幫忙！']], 'Comfort the little duck!', '安慰小鴨子！', { word: 'duck', done: say('Thank you!', '謝謝你！', { word: 'thank', move: 'bounce', fx: 'hearts', ambient: null }) }),
    drag('duck', 'boat', 'Help the duck hop in the boat!', '幫小鴨跳上船！', { word: 'hop', done: say('Hop in!', '跳上船！', { word: 'hop', move: 'bounce', fx: 'hearts' }) }),
    count('fish', ONE_TWO_THREE, 'Count the fish!', '數數看有幾條魚！', { word: 'three', move: 'swim', fx: 'bubbles', done: say('Three silver fish!', '三條銀色的小魚！', { word: 'three', move: 'swim', fx: 'sparkles' }) }),
    tap('moon', 'Tap the moon to bring it out!', '點月亮讓它出來！', { word: 'moon' }),
    drag('duck', 'mother', 'Take the little duck to Mother Duck!', '帶小鴨子去找鴨媽媽！', { word: 'mother', reach: 0.7, done: say('Mom!', '媽媽！', { word: 'mom', move: 'hop', fx: 'hearts', ambient: 'hearts' }) }),
    tap('otter', 'Say good night to Otto!', '跟奧圖說晚安！', { word: 'night', done: say('Good night!', '晚安！', { word: 'night', state: 'sleep', ambient: 'zzz' }) }),
  ],
  'milo-and-the-little-storm': [
    drag('ruby', 'castle', 'Bring Ruby to the castle to play!', '帶露比到城堡一起玩！', { word: 'play', reach: 0.7, done: say('Come and play!', '一起來玩！', { word: 'play', move: 'bounce', fx: 'hearts' }) }),
    null,
    count('anger', [['Stop.', '停下來。'], ['Breathe.', '呼吸。'], ['Use your words.', '說出來。']], 'Calm the storm: tap the angry cloud!', '平息風暴：點點生氣的雲！', { word: 'storm', move: 'shake', fx: 'puff', done: say('The storm is getting small.', '風暴變小了。', { word: 'storm', state: 'gone', fx: 'puff', cue: ['prince', { move: 'nod', ambient: null }] }) }),
    drag('prince', 'tree', 'Help Milo find a safe place by the tree.', '幫米洛到樹旁的安全地方。', { word: 'tree', reach: 0.7, done: say('I need some space.', '我需要一點空間。', { word: 'space', move: 'nod' }) }),
    hold('breathe', 'Hold to breathe in. Let go to breathe out.', '按住吸氣，放開吐氣。', { word: 'breathed', count: 3, ms: 1500, steps: [['In... and out.', '吸……吐。'], ['In... and out.', '吸……吐。'], ['My hands begin to open.', '我的手開始放鬆張開。']], done: say('Calm and slow.', '平靜又緩慢。', { word: 'slowly', fx: 'sparkles', cue: ['prince', { move: 'nod', fx: 'hearts' }] }) }),
    null,
    drag('ruby', 'bridge', 'Help Ruby tie her ribbon to the bridge!', '幫露比把緞帶綁到橋上！', { word: 'ribbon', reach: 0.6, done: say('We built it together!', '我們一起蓋好了！', { word: 'together', move: 'bounce', fx: 'stars' }) }),
    null,
  ],
  'dori-and-the-echo-in-the-mist': [
    tap('mother', 'Tap Mother to hear the special call.', '點媽媽，聽聽特別的呼喚。', { word: 'call', done: say('One long, two short!', '一長、兩短！', { word: 'call', move: 'stomp', fx: 'notes', call: 'LSS' }) }),
    drag('triceratops', 'stone', 'Stop somewhere safe: go to the flat stone.', '停在安全的地方：走到平平的石頭旁。', { word: 'stone', reach: 0.7, done: say('I will stop here.', '我先停在這裡。', { word: 'stopped', move: 'nod' }) }),
    count('footprints', [['Narrow...', '窄窄的……'], ['...and pointed.', '……又尖尖的。']], 'Check the clue: tap the footprints.', '檢查線索：點點腳印。', { word: 'clues', move: 'grow', fx: 'question', done: say("Not Mom's tracks!", '不是媽媽的腳印！', { word: 'tracks', move: 'shake', fx: 'exclaim' }) }),
    rhythm('triceratops', 'LSS', 'Make the special call: one long, two short!', '發出特別的呼喚：一長、兩短！', { word: 'call', done: say('Is that an answer?', '那是回應嗎？', { word: 'answer', move: 'flip', fx: 'question', cue: ['echo', { move: 'drift', fx: 'echo', call: 'LSS', soft: true }, 300] }) }),
    drag('triceratops', 'fern', 'Find a dry place under the giant fern!', '到大蕨類底下躲雨！', { word: 'fern', reach: 0.8, done: say('The fern keeps me dry.', '蕨類讓我保持乾爽。', { word: 'dry', move: 'bounce', fx: 'leaves' }) }),
    rhythm('triceratops', 'LSS', 'Send the signal: one long, two short!', '發出信號：一長、兩短！', { word: 'signal', done: say('I sent the signal!', '我發出信號了！', { word: 'signal', fx: 'notes', ambient: null, cue: ['signal', { move: 'grow', fx: 'echo' }] }) }),
    tap('triceratops', 'Answer Mom from the fern!', '在蕨類下回答媽媽！', { word: 'answered', done: say('Mom! I am here!', '媽媽！我在這裡！', { word: 'mom', move: 'bigHop', fx: 'hearts', cue: ['mother', { move: 'bounce', fx: 'hearts' }] }) }),
    drag('triceratops', 'mother', 'Go back to Mom!', '回到媽媽身邊！', { word: 'mother', reach: 0.55, done: say('Mom!', '媽媽！', { word: 'mom', move: 'hop', fx: 'hearts', ambient: 'hearts' }) }),
  ],
  'nova-and-the-silent-lighthouse': [
    tap('notebook', 'Open the old blue notebook.', '打開那本舊的藍色筆記本。', { word: 'notebook' }),
    tap('radio', 'Listen to the radio warning!', '聽聽收音機的警報！', { word: 'radio' }),
    null,
    drag('toolbox', 'nova', 'Take the toolbox up the tower!', '帶著工具箱爬上燈塔！', { word: 'toolbox', reach: 0.7, done: say('I will go ahead.', '我先上去。', { word: 'ahead', move: 'bounce', fx: 'sparkles' }) }),
    drag('toolbox', 'battery', 'Use the toolbox to fix the loose wire!', '用工具箱修好鬆脫的電線！', { word: 'wire', reach: 0.8, done: say('Fastened tightly!', '鎖緊了！', { word: 'fastened', move: 'nod', fx: 'sparkles', cue: ['battery', { move: 'shake', fx: 'zap' }] }) }),
    hold('lighthouse', 'Hold the switch: turn the great lens!', '按住開關：轉動巨大的透鏡！', { word: 'lens', ms: 2000, done: say('The beam returns!', '光束回來了！', { word: 'beam', state: 'lit', fx: 'glow', scene: ['beam'], clear: ['dark'], cue: ['beam', { state: 'lit', move: 'sweep' }] }) }),
    drag('boat', 'lighthouse', 'Guide the boat to the light!', '引導小船駛向燈光！', { word: 'light', reach: 0.55, done: say('Safe in the harbor!', '安全回到港口！', { word: 'harbor', move: 'rock', fx: 'hearts', clear: ['rain'] }) }),
    tap('notebook', 'Write a new page in the notebook.', '在筆記本寫下新的一頁。', { word: 'notebook', done: say('Never stop paying attention.', '永遠不要停止留心。', { word: 'attention', move: 'flip', fx: 'sparkles' }) }),
  ],
};
Object.entries(STORYBOOK_MISSIONS).forEach(([id, missions]) => { STORYBOOK_ACTS[id].missions = missions; });

// Pages whose mission can be completed, for the host's progress record.
export const missionPages = id => (STORYBOOK_ACTS[id]?.missions || []).flatMap((mission, page) => (mission ? [page] : []));
