// Static vocabulary keeps the student's topic on this device. Each entry
// offers a useful word, its meaning in context and a short English collocation.
export const banks = {
  pet: {
    name: '寵物與外觀', match: /寵物|動物|狗|貓|兔|倉鼠|\b(?:pets?|animals?|dogs?|cats?|rabbits?|pupp(?:y|ies)|kittens?|hamsters?)\b/i,
    words: [
      ['kitten', '小貓', 'a tiny kitten'], ['puppy', '小狗', 'a playful puppy'],
      ['fluffy', '毛茸茸的', 'a fluffy tail'], ['fur', '毛皮', 'soft brown fur'],
      ['gentle', '溫和的', 'a gentle dog'], ['playful', '愛玩的', 'a playful cat'],
      ['feed', '餵食', 'feed my pet'], ['chase', '追逐', 'chase a ball'],
    ],
  },
  lunch: {
    name: '食物與味道', match: /午餐|晚餐|早餐|餐點|食物|美食|料理|\b(?:food|lunch|breakfast|dinner|meal|cooking|snacks?|restaurant)\b/i,
    words: [
      ['noodles', '麵條', 'a bowl of noodles'], ['soup', '湯', 'hot soup'],
      ['crispy', '酥脆的', 'crispy chicken'], ['juicy', '多汁的', 'a juicy peach'],
      ['sour', '酸的', 'a sour lemon'], ['spicy', '辣的', 'spicy rice'],
      ['smell', '聞起來', 'smell good'], ['share', '分享', 'share my lunch'],
    ],
  },
  park: {
    name: '公園與戶外', match: /公園|遊樂場|野餐|戶外|\b(?:parks?|playgrounds?|picnic|outdoors?)\b/i,
    words: [
      ['grass', '草地', 'on the grass'], ['pond', '池塘', 'by the pond'],
      ['slide', '溜滑梯', 'go down the slide'], ['kite', '風箏', 'fly a kite'],
      ['sunny', '晴朗的', 'a sunny day'], ['breeze', '微風', 'a cool breeze'],
      ['climb', '攀爬', 'climb a tree'], ['walk', '散步', 'take a walk'],
    ],
  },
  challenge: {
    name: '挑戰與成長', match: /挑戰|勇氣|克服|比賽|緊張|\b(?:challenges?|victory|courage|overcome|nervous|contest|competition)\b/i,
    words: [
      ['nervous', '緊張的', 'feel nervous about'], ['afraid', '害怕的', 'be afraid of'],
      ['mistake', '錯誤', 'make a mistake'], ['practice', '練習', 'practice speaking'],
      ['improve', '改善', 'improve my skills'], ['finally', '終於', 'finally succeed'],
      ['proud', '自豪的', 'be proud of'], ['confidence', '信心', 'build confidence'],
    ],
  },
  invite: {
    name: '邀約與安排', match: /邀約|邀請|週末|周末|派對|\b(?:invitation|invite|weekend|party|plans)\b/i,
    words: [
      ['available', '有空的', 'available on Sunday'], ['join', '加入', 'join us for lunch'],
      ['meet', '見面', 'meet at the gate'], ['bring', '帶來', 'bring a snack'],
      ['nearby', '附近的', 'a nearby café'], ['instead', '改為', 'go on Sunday instead'],
      ['reply', '回覆', 'reply by Friday'], ['hope', '希望', 'hope to see you'],
    ],
  },
  school: {
    name: '校園生活', match: /學校|校園|教室|同學|老師|下課|作業|\b(?:school|classroom|classmates?|teachers?|homework|campus|recess)\b/i,
    words: [
      ['break', '休息時間', 'a longer break'], ['rule', '規定', 'change a rule'],
      ['classmate', '同學', 'help a classmate'], ['suggest', '建議', 'suggest a change'],
      ['allow', '允許', 'allow students to'], ['focus', '專心', 'focus on learning'],
      ['enough', '足夠的', 'enough time'], ['benefit', '受益', 'benefit from exercise'],
    ],
  },
  phone: {
    name: '手機與數位生活', match: /手機|網路|科技|數位|社群|人工智慧|\b(?:phones?|smartphones?|internet|technology|social media|digital|online|ai)\b/i,
    words: [
      ['distraction', '分心的事物', 'reduce distractions'], ['notification', '通知', 'turn off notifications'],
      ['concentrate', '專注', 'concentrate on a task'], ['access', '取得或使用的機會', 'access to information'],
      ['restrict', '限制', 'restrict phone use'], ['privacy', '隱私', 'protect our privacy'],
      ['emergency', '緊急情況', 'in an emergency'], ['balance', '平衡', 'strike a balance'],
    ],
  },
  failure: {
    name: '挫折與反思', match: /失敗|挫折|失望|反思|教訓|\b(?:failure|fail(?:ed)?|setbacks?|disappointment|regret|reflection)\b/i,
    words: [
      ['expectation', '期待', 'meet expectations'], ['setback', '挫折', 'face a setback'],
      ['frustrated', '感到沮喪的', 'feel frustrated'], ['reflect', '反思', 'reflect on my choices'],
      ['feedback', '回饋', 'ask for feedback'], ['adjust', '調整', 'adjust my approach'],
      ['persist', '堅持', 'persist despite difficulties'], ['resilience', '復原力', 'develop resilience'],
    ],
  },
  green: {
    name: '環境與永續', match: /環保|環境|回收|汙染|污染|垃圾|氣候|永續|\b(?:green|environment(?:al)?|recycl\w*|waste|pollution|climate|sustainab\w*)\b/i,
    words: [
      ['waste', '廢棄物', 'reduce food waste'], ['reusable', '可重複使用的', 'reusable containers'],
      ['pollution', '污染', 'tackle air pollution'], ['initiative', '倡議', 'a community initiative'],
      ['encourage', '鼓勵', 'encourage recycling'], ['incentive', '誘因', 'offer an incentive'],
      ['measure', '衡量', 'measure progress'], ['sustainable', '永續的', 'a sustainable solution'],
    ],
  },
  family: {
    name: '家人與朋友', match: /家人|家庭|朋友|友誼|爸爸|媽媽|兄弟|姊妹|姐妹|\b(?:family|parents?|mom|dad|mother|father|sister|brother|friends?|friendship)\b/i,
    words: [
      ['kind', '親切的', 'a kind friend'], ['funny', '有趣的', 'a funny story'],
      ['honest', '誠實的', 'be honest with me'], ['together', '一起', 'play together'],
      ['trust', '信任', 'trust each other'], ['listen', '傾聽', 'listen to me'],
      ['support', '支持', 'support my family'], ['memory', '回憶', 'a happy memory'],
    ],
  },
  travel: {
    name: '旅行與假期', match: /旅行|旅遊|假期|暑假|寒假|出遊|遊記|\b(?:trips?|tour|travel\w*|vacation|holiday|journey)\b/i,
    words: [
      ['visit', '造訪', 'visit a museum'], ['island', '島嶼', 'a small island'],
      ['view', '景色', 'a beautiful view'], ['local', '當地的', 'local food'],
      ['explore', '探索', 'explore the city'], ['discover', '發現', 'discover a new place'],
      ['exciting', '令人興奮的', 'an exciting trip'], ['unforgettable', '難忘的', 'an unforgettable day'],
    ],
  },
  sports: {
    name: '運動與健康', match: /運動|足球|籃球|棒球|跑步|游泳|健康|\b(?:sports?|soccer|football|baseball|basketball|running|swimming|exercise|health\w*)\b/i,
    words: [
      ['team', '隊伍', 'join a team'], ['coach', '教練', 'ask my coach'],
      ['train', '訓練', 'train every morning'], ['score', '得分', 'score a goal'],
      ['strong', '強壯的', 'stay strong'], ['rest', '休息', 'get enough rest'],
      ['goal', '目標', 'reach a goal'], ['teamwork', '團隊合作', 'learn about teamwork'],
    ],
  },
  elementary: {
    name: '人物與感受',
    words: [
      ['happy', '快樂的', 'feel happy'], ['excited', '興奮的', 'get excited'],
      ['quiet', '安靜的', 'a quiet place'], ['bright', '明亮的', 'bright colors'],
      ['favorite', '最喜歡的', 'my favorite book'], ['enjoy', '喜歡', 'enjoy reading'],
      ['often', '常常', 'often play'], ['because', '因為', 'because I like it'],
    ],
  },
  junior: {
    name: '事件與銜接',
    words: [
      ['first', '首先', 'at first'], ['then', '接著', 'then we decided'],
      ['suddenly', '突然', 'suddenly I heard'], ['later', '後來', 'a few days later'],
      ['however', '然而', 'however, I felt'], ['because', '因為', 'because of the rain'],
      ['although', '雖然', 'although it was late'], ['eventually', '最後', 'eventually we found'],
    ],
  },
  senior: {
    name: '觀點與論證',
    words: [
      ['perspective', '觀點', 'from my perspective'], ['evidence', '證據', 'provide evidence'],
      ['illustrate', '舉例說明', 'illustrate this point'], ['contrast', '對比', 'in contrast'],
      ['therefore', '因此', 'therefore, we should'], ['whereas', '然而，相較之下', 'whereas others prefer'],
      ['consequence', '後果', 'an unintended consequence'], ['conclude', '作結論', 'we can conclude that'],
    ],
  },
};

// More specific themes take priority over generic settings such as "school".
const themes = ['pet', 'phone', 'green', 'travel', 'sports', 'invite', 'lunch', 'park', 'failure', 'challenge', 'family', 'school'];
export function recommendBank(level, topicId, title) {
  if (topicId !== 'custom') return topicId;
  return themes.find(id => banks[id].match.test(title)) || level;
}
