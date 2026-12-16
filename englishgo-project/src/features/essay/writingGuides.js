// Each step connects one job in the outline with a question and a sentence
// opening. The examples illustrate a single technique, never a full answer.
const step = (position, name, question, starter, check, words) => ({ position, name, question, starter, check, words });
const example = (advice, before, after) => ({ advice, before, after });

export const courses = {
  elementary: {
    grade: '小學', type: '看提示寫短句', min: 3, max: 5, unit: '句',
    focus: '一次說清楚一件事。用簡短的問句引導孩子留意順序，補一個能看見、聽見或感覺到的細節。不要要求分段。',
    topics: [
      {
        id: 'pet', title: 'My Dream Pet', subtitle: '我想養的寵物',
        genre: '動物描寫', structure: '用 3–5 句，讓朋友想像你和寵物一起玩的樣子。',
        steps: [
          step('第一句', '介紹寵物', '你想養什麼動物？', 'I want a',
            '有說出我想養哪一種動物嗎？', [['puppy', '小狗'], ['rabbit', '兔子']]),
          step('中間', '畫出模樣', '牠的眼睛、耳朵或尾巴長什麼樣？', 'It has',
            '有寫出一個看得到的特徵嗎？', [['soft fur', '柔軟的毛'], ['a long tail', '長尾巴']]),
          step('最後', '一起玩', '你想和牠一起做什麼？', 'We can',
            '有寫出我們一起做的事嗎？', [['play together', '一起玩'], ['run in the park', '在公園跑步']]),
        ],
        example: example('把「很可愛」換成看得到的特徵。試著加上顏色或大小。', 'It is cute.', 'It has two long white ears.'),
      },
      {
        id: 'lunch', title: 'A Tasty Lunch', subtitle: '好吃的午餐',
        genre: '感官描寫', structure: '用 3–5 句，從看到午餐寫到吃下第一口。',
        steps: [
          step('第一句', '打開餐盒', '你午餐吃什麼？', 'I have',
            '讀者知道我的餐盒裡有什麼嗎？', [['rice and eggs', '飯和蛋'], ['a sandwich', '三明治']]),
          step('中間', '嚐一嚐', '咬一口，是甜的、酸的，還是脆脆的？', 'It tastes',
            '有寫出食物的味道或口感嗎？', [['sweet', '甜甜的'], ['a little salty', '有點鹹']]),
          step('最後', '選出最愛', '哪一道菜讓你還想再吃一口？', 'My favorite food is',
            '有說出最喜歡的食物嗎？', [['chicken soup', '雞湯'], ['fried rice', '炒飯']]),
        ],
        example: example('把舌頭和牙齒的感覺都寫出來。讀者也能想像這一口。', 'The apple is good.', 'The apple is sweet and crunchy.'),
      },
      {
        id: 'park', title: 'At the Park', subtitle: '公園的一天',
        genre: '生活小記', structure: '用 3–5 句，帶朋友走一趟你喜歡的公園。',
        steps: [
          step('第一句', '和誰去', '誰陪你去公園？', 'I go to the park with',
            '有寫出和誰一起去公園嗎？', [['my family', '我的家人'], ['my friends', '我的朋友']]),
          step('中間', '看見什麼', '哪個人或小動物吸引了你？', 'I see',
            '有說出看到的人或動物在做什麼嗎？', [['a dog running', '一隻狗在跑'], ['birds flying', '鳥兒在飛']]),
          step('最後', '做了什麼', '你最愛在那裡玩什麼？', 'I like to',
            '有寫出自己喜歡的活動嗎？', [['ride my bike', '騎腳踏車'], ['play on the swings', '盪鞦韆']]),
        ],
        example: example('讓畫面動起來。想一想，你看見的小動物正在做什麼？', 'I see a bird.', 'I see a bird hopping on the grass.'),
      },
      {
        id: 'custom', title: 'Free Writing', subtitle: '自訂題目',
        genre: '短句練習', structure: '選一個人、一件事或一樣東西，試著寫 3–5 句。',
        steps: [
          step('第一句', '說主題', '今天想介紹什麼？', 'I want to talk about',
            '第一句有讓人知道我想介紹什麼嗎？', [['my favorite toy', '我最喜歡的玩具'], ['my classroom', '我的教室']]),
          step('中間', '加細節', '你看見了什麼顏色、形狀或動作？', 'I can see',
            '有寫出顏色、形狀或動作嗎？', [['a round window', '一扇圓窗'], ['a red ball', '一顆紅球']]),
          step('最後', '說感受', '你喜歡它嗎？為什麼？', 'I feel',
            '有寫下自己的心情嗎？', [['excited', '興奮的'], ['proud', '自豪的']]),
        ],
        example: example('加上「在什麼地方」或「和誰一起」，讓一句話更清楚。', 'I read.', 'I read with my sister under a tree.'),
      },
    ],
  },
  junior: {
    grade: '國中', type: '寫出完整段落', min: 60, max: 90, unit: '字',
    focus: '留意段落的中心、句子間的因果或先後關係，以及讀者需要知道的細節。用學生能操作的方式指出一處銜接。',
    topics: [
      {
        id: 'challenge', title: 'A Small Victory', subtitle: '我克服的一個小挑戰',
        genre: '記敘文', structure: '用 60–90 字寫一段。把最多篇幅留給你做了什麼。',
        steps: [
          step('開頭', '遇到困難', '當時要完成什麼？哪一步讓你緊張？', 'At first, I felt',
            '開頭有說清楚難在哪裡，以及當時的感受嗎？', [['nervous about', '對⋯感到緊張'], ['afraid of', '害怕⋯']]),
          step('經過', '採取行動', '你試了哪個辦法？第一次嘗試後發生了什麼？', 'One day, I decided to',
            '我有用過去式寫出一次具體的嘗試嗎？', [['ask for help', '尋求協助'], ['practice every day', '每天練習']]),
          step('結尾', '看見改變', '和一開始相比，你現在能做什麼？', 'I learned that',
            '結尾能看出我和一開始有何不同嗎？', [['small steps matter', '一小步也很重要'], ['mistakes help me learn', '錯誤幫助我學習']]),
        ],
        example: example('用過去式寫經過。把「我很努力」換成一個動作，再寫出它帶來的改變。',
          'I tried hard.', 'I read aloud every night, so I felt calmer on stage.'),
      },
      {
        id: 'invite', title: 'A Weekend Invitation', subtitle: '寫信邀朋友過週末',
        genre: '邀請信', structure: '用 60–90 字寫一封短信。先打招呼，最後加上祝福語和化名。',
        steps: [
          step('開頭', '發出邀請', '想邀朋友做什麼？他為什麼會有興趣？', 'Would you like to',
            '朋友看得出我想邀他參加什麼活動嗎？', [['join us for a picnic', '和我們一起野餐'], ['go for a bike ride', '去騎腳踏車']]),
          step('正文', '安排活動', '約在哪裡、幾點碰面？接下來做什麼？', 'We could start by',
            '我有寫清楚活動時間、集合地點與安排嗎？', [['meeting at the gate', '在門口集合'], ['having lunch at noon', '中午一起吃午餐']]),
          step('結尾', '請對方回覆', '希望朋友何時回覆？時間不方便怎麼辦？', 'Please let me know',
            '結尾有用友善的語氣詢問對方能否參加嗎？', [['if you can come', '你能不能來'], ['what time works for you', '你何時方便']]),
        ],
        example: example('站在收信人的角度想一想。加上時間和集合地點，讓對方能直接回答。',
          'Let’s meet soon.', 'Can we meet at the park gate at ten on Saturday?'),
      },
      {
        id: 'school', title: 'One Change at School', subtitle: '我想改變的校園生活',
        genre: '意見短文', structure: '用 60–90 字寫一段，只談一項想改變的事。',
        steps: [
          step('主題句', '提出改變', '希望哪個校園習慣有所不同？', 'I wish we could',
            '主題句有明確說出一項想改變的事嗎？', [['take longer breaks', '有更長的休息時間'], ['eat lunch outside', '在戶外吃午餐']]),
          step('支持句', '舉例說明', '哪一次實際經驗讓你有這個想法？', 'For example,',
            '例子能讓讀者知道這個改變為何必要嗎？', [['during lunch break', '午休時'], ['on rainy days', '下雨天']]),
          step('結尾句', '說明好處', '改變後，誰的生活會變得更好？', 'This would help us',
            '有說明改變對同學的具體好處嗎？', [['get more rest', '多休息'], ['focus better in class', '上課更專心']]),
        ],
        example: example('用 because 交代理由，或用 so that 說明目的。想想改變會怎樣幫助同學。',
          'We need more benches.', 'We need more benches so that we can read outside at lunchtime.'),
      },
      {
        id: 'custom', title: 'Free Writing', subtitle: '自訂題目',
        genre: '主題段落', structure: '用 60–90 字寫一個完整段落，讓每一句都扣回同一個主題。',
        steps: [
          step('主題句', '點出重點', '你最希望讀者記住哪件事？', 'I want to share',
            '讀者能從第一句知道這段的重點嗎？', [['a special memory', '一段特別的回憶'], ['my favorite hobby', '我喜歡的嗜好']]),
          step('支持句', '補充例子', '哪個具體經驗或理由能說明重點？', 'For example,',
            '哪個例子最能說明主題？我交代清楚了嗎？', [['last weekend', '上週末'], ['one afternoon', '某天下午']]),
          step('結尾句', '回應主題', '從這個例子，你有什麼發現？', 'This is why',
            '最後一句有把例子和主題連起來嗎？', [['I still remember it', '我依然記得這件事'], ['it matters to me', '這對我很重要']]),
        ],
        example: example('先說事情，再接上感受和原因。讀者就能跟著你的想法走。',
          'I was happy.', 'I was happy because my new teammate asked me to join the game.'),
      },
    ],
  },
  senior: {
    grade: '高中', type: '發展觀點與組織段落', min: 120, max: 180, unit: '字',
    focus: '留意兩段的分工與銜接。檢查事例如何支持觀點、經驗如何引出反思，或提案是否回應問題，依文體選擇。不要強求使用指定句型。',
    topics: [
      {
        id: 'phone', title: 'A Phone-Free Day?', subtitle: '校園應不應該推行無手機日？',
        genre: '議論文', structure: '建議寫兩段，共 120–180 字。第一段表態，第二段用例子檢驗理由。',
        steps: [
          step('第一段', '表明立場', '從校園情境切入。你贊成、反對，還是有條件支持？理由是什麼？', 'In my view,',
            '第一段是否清楚說明我的立場和主要理由？', [['a trial period', '試行期'], ['a flexible policy', '有彈性的規定']]),
          step('第二段', '用例子論證', '新規定會改變誰的行為？這個例子如何支持你的看法？', 'For instance,',
            '第二段是否解釋了例子和論點之間的因果關係？', [['alerts can disrupt a debate', '通知可能打斷辯論'], ['phones can aid research', '手機能協助查資料']]),
          step('段末', '回應異議', '反方最在意什麼？承認合理之處，再說明你的判斷。', 'Although some people argue that',
            '我有回應一個合理的反方疑慮，並扣回立場嗎？', [['phones are essential in emergencies', '緊急時刻少不了手機'], ['a ban would be unfair', '全面禁止並不公平']]),
        ],
        example: example('舉例後，解釋原因怎麼帶來結果。想想「收到通知」和「跟不上討論」之間發生了什麼。',
          'Phones disrupt learning.', 'Each notification breaks my train of thought, making it harder to follow the discussion.'),
      },
      {
        id: 'failure', title: 'Learning from a Setback', subtitle: '從挫折中學到的事',
        genre: '經驗反思', structure: '建議寫兩段，共 120–180 字。先寫當時的經過，再寫事後的改變。',
        steps: [
          step('第一段', '寫出落差', '你原本期待什麼？用一個場景呈現實際結果。', 'I had expected',
            '有用具體情境對照預期和實際結果嗎？', [['to succeed on my first try', '第一次就成功'], ['a different outcome', '不同的結果']]),
          step('段落轉折', '找出轉捩點', '哪句話或哪個瞬間讓你重新理解這次失敗？', 'It was not until',
            '讀者能看出是哪一刻改變了我的想法嗎？', [['I heard their feedback', '我聽到他們的回饋'], ['that I realized', '我才意識到⋯']]),
          step('第二段', '讓改變具體', '後來面對相似情境時，你做了什麼不同的選擇？', 'Looking back,',
            '有用之後的實際行動呈現反思嗎？', [['seek feedback early', '及早聽取回饋'], ['adjust my approach', '調整我的做法']]),
        ],
        example: example('讓讀者從前後兩次行動看見成長。用過去式寫經過，再用現在式點出新習慣。',
          'I learned to prepare.', 'I once relied on luck. Now I rehearse with a friend and ask for feedback.'),
      },
      {
        id: 'green', title: 'A Greener Neighborhood', subtitle: '讓社區更環保的提案',
        genre: '問題與解方', structure: '建議寫兩段，共 120–180 字。從問題的成因，推到可執行的方案。',
        steps: [
          step('第一段', '釐清問題', '在什麼情境下最常發生？原因和影響各是什麼？', 'One pressing issue is',
            '第一段有區分問題的成因和造成的影響嗎？', [['excessive packaging', '過度包裝'], ['food waste', '食物浪費']]),
          step('第二段', '提出方案', '誰能在什麼地方先試做？這一步如何處理成因？', 'To address this problem,',
            '第二段寫出了誰負責、如何做，以及如何解決成因嗎？', [['we could run a pilot program', '我們可以先試辦'], ['we could work with local shops', '我們可以和在地商家合作']]),
          step('段末', '檢驗成效', '會遇到什麼限制？如何判斷方案值得繼續？', 'In the long run,',
            '我有考慮限制並提出能觀察的成效指標嗎？', [['we can track participation', '我們可以追蹤參與情形'], ['we can compare monthly costs', '我們可以比較每月成本']]),
        ],
        example: example('把口號變成能試行的做法。加上負責人、期限和觀察方式，避免虛構統計數字。',
          'We should cut waste.', 'Cafés could test reusable cups for a month and count how many are returned.'),
      },
      {
        id: 'custom', title: 'Free Writing', subtitle: '自訂題目',
        genre: '雙段寫作', structure: '建議寫兩段，共 120–180 字。第一段引出核心問題或經驗，第二段深入分析。',
        steps: [
          step('第一段', '設定焦點', '讀者需要哪些背景，才能理解你的核心想法？', 'What stands out to me is',
            '第一段的背景是否能引出核心想法？', [['the gap between', '⋯之間的落差'], ['the impact of', '⋯的影響']]),
          step('第二段', '展開分析', '哪個例子、對比或轉折最能說明這個想法？', 'For instance,',
            '有分析事例的意義，讓讀者理解它和第一段的關聯嗎？', [['a change in routine', '日常習慣的改變'], ['a different perspective', '不同的觀點']]),
          step('段末', '回扣主題', '這個例子有何意義？它如何改變你的判斷或選擇？', 'This suggests that',
            '結尾是否回答開頭的問題，或指出新的理解？', [['we may need to rethink', '我們或許需要重新思考'], ['a different approach could', '另一種做法或許能⋯']]),
        ],
        example: example('試著把看似矛盾的想法並列，用 yet 或 although 帶出你真正想討論的問題。',
          'Change is difficult.', 'Although change can feel risky, staying put can cost us opportunities to learn.'),
      },
    ],
  },
};
