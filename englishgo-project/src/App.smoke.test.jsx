import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mockVoiceRecording } from './test/voiceRecordingMock.js';
import { assessRecording } from './features/recordingAssessmentService.js';
vi.mock('./features/recordingAssessmentService.js', () => ({ assessRecording: vi.fn() }));
import App, { formatLandingVocabularyBadge } from './App.jsx';
import { createWorld as createTownWorld, applyWorldAction as applyTownAction } from './features/pet-town/worldState.js';
import { PETS as TOWN_PETS, CHAPTERS as TOWN_CHAPTERS } from './features/pet-town/worldData.js';
import { readTownSnapshot, saveTownSnapshot } from './features/pet-town/townStorage.js';
import { resetProgressOnce } from './data/progressReset.js';
import {
  getPetMonopolyCpuBuyDecision,
  settlePetMonopolyBankruptComputers,
} from './features/PetMonopoly.jsx';

async function openElementaryMenu() {
  localStorage.setItem(
    'eg_loginBonus',
    JSON.stringify({ lastDate: new Date().toDateString(), streak: 1, claimed: true }),
  );

  render(<App />);

  const elementaryButton = screen.getByText('Elementary').closest('button');
  fireEvent.click(elementaryButton);

  await waitFor(() => {
    expect(screen.getByText('XP')).toBeInTheDocument();
  });
}

async function openJuniorMenu() {
  localStorage.setItem(
    'eg_loginBonus',
    JSON.stringify({ lastDate: new Date().toDateString(), streak: 1, claimed: true }),
  );

  render(<App />);

  const juniorButton = screen.getByText('Junior High').closest('button');
  fireEvent.click(juniorButton);

  await waitFor(() => {
    expect(screen.getByText('XP')).toBeInTheDocument();
  });
}

function clickFirstButtonWithText(text) {
  const target = screen.getAllByText(text).find(node => node.closest('button'));
  expect(target).toBeTruthy();
  fireEvent.click(target.closest('button'));
}

function clickMenuStat(label) {
  const labelNode = [...document.querySelectorAll('.eg-menu-stat-label')]
    .find(node => node.textContent.trim() === label);

  expect(labelNode).toBeTruthy();
  fireEvent.click(labelNode.closest('button'));
}

async function openSeniorMenu(search = '/') {
  window.history.pushState({}, '', search);
  localStorage.setItem(
    'eg_loginBonus',
    JSON.stringify({ lastDate: new Date().toDateString(), streak: 1, claimed: true }),
  );

  render(<App />);

  const seniorButton = screen.getByText('Senior High').closest('button');
  fireEvent.click(seniorButton);

  await waitFor(() => {
    expect(screen.getByText('XP')).toBeInTheDocument();
  });
}

function clickFirstModuleCard() {
  const target = document.querySelector('.eg-menu-module');
  expect(target).toBeTruthy();
  fireEvent.click(target);
}

async function startAllWordsSrsRound() {
  const allWords = await screen.findByRole('button', { name: /全部單字，\d+ 個單字/ });
  fireEvent.click(allWords);
  return screen.findByTestId('srs-card');
}

function setViewportWidth(width) {
  act(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
    window.dispatchEvent(new Event('resize'));
  });
}

function installMockSpeechRecognition() {
  const OriginalSpeechRecognition = window.SpeechRecognition;
  const OriginalWebkitSpeechRecognition = window.webkitSpeechRecognition;
  class MockSpeechRecognition {
    constructor() {
      this.lang = '';
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.continuous = false;
    }
    start() {}
    stop() {}
    abort() {}
  }
  window.SpeechRecognition = MockSpeechRecognition;
  window.webkitSpeechRecognition = MockSpeechRecognition;
  return () => {
    window.SpeechRecognition = OriginalSpeechRecognition;
    window.webkitSpeechRecognition = OriginalWebkitSpeechRecognition;
  };
}

function installMockSpeechSynthesis() {
  const originalSynth = Object.getOwnPropertyDescriptor(window, 'speechSynthesis');
  const originalWindowUtterance = Object.getOwnPropertyDescriptor(window, 'SpeechSynthesisUtterance');
  const originalGlobalUtterance = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance');
  const events = [];
  const cancel = vi.fn(() => events.push('cancel'));
  const pause = vi.fn(() => events.push('pause'));
  const resume = vi.fn(() => events.push('resume'));
  const speak = vi.fn(() => events.push('speak'));

  class MockUtterance {
    constructor(text) {
      this.text = text;
      this.lang = 'en-US';
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
    }
  }

  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      cancel,
      pause,
      resume,
      speak,
      getVoices: () => [{
        name: 'Chinese voice',
        lang: 'zh-TW',
        voiceURI: 'zh-test',
      }],
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
  });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: MockUtterance,
  });
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: MockUtterance,
  });

  return {
    cancel,
    events,
    pause,
    resume,
    speak,
    restore() {
      if (originalSynth) Object.defineProperty(window, 'speechSynthesis', originalSynth);
      else delete window.speechSynthesis;
      if (originalWindowUtterance) {
        Object.defineProperty(window, 'SpeechSynthesisUtterance', originalWindowUtterance);
      } else {
        delete window.SpeechSynthesisUtterance;
      }
      if (originalGlobalUtterance) {
        Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', originalGlobalUtterance);
      } else {
        delete globalThis.SpeechSynthesisUtterance;
      }
    },
  };
}

function mockPetMonopolyDice(diceValues) {
  const originalGetRandomValues = globalThis.crypto?.getRandomValues;
  if (!globalThis.crypto || !originalGetRandomValues) return () => {};
  let index = 0;
  const spy = vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(arr => {
    const dice = diceValues[Math.min(index, diceValues.length - 1)] || 1;
    index += 1;
    arr[0] = Math.max(0, dice - 1);
    return arr;
  });
  return () => spy.mockRestore();
}

function rollPetIsland(){fireEvent.click(screen.getByTestId('pet-monopoly-roll'));fireEvent.click(screen.getByTestId('pet-island-route-0'))}

async function openElementaryPetMonopoly({ cpuCount = 3, stake = 100 } = {}) {
  await openElementaryMenu();

  const gameTab = document.querySelector('[data-group-id="game"]');
  expect(gameTab).toBeTruthy();
  fireEvent.click(gameTab);

  const monopolyCard = document.querySelector('[data-module-id="petMonopoly"]');
  expect(monopolyCard).toBeTruthy();
  fireEvent.click(monopolyCard);

  expect(await screen.findByTestId('pet-monopoly-setup', {}, { timeout: 5000 })).toBeInTheDocument();
  fireEvent.click(screen.getByTestId(`pet-monopoly-setup-cpu-${cpuCount}`));
  fireEvent.click(screen.getByTestId(`pet-monopoly-setup-stake-${stake}`));
  fireEvent.click(screen.getByTestId('pet-monopoly-start'));
  expect(await screen.findByTestId('pet-monopoly-board', {}, { timeout: 5000 })).toBeInTheDocument();
}

function findPetMonopolyCorrectChoice() {
  return screen.findByTestId('pet-monopoly-choice-correct', {}, { timeout: 3000 });
}

function findPetMonopolyChallengeLabel() {
  return screen.findAllByText(/英文挑戰/, {}, { timeout: 3000 });
}

function findPetMonopolyQuestionWord() {
  return screen.findByTestId('pet-monopoly-question-word', {}, { timeout: 3000 });
}

function findPetMonopolyRent() {
  return screen.findByTestId('pet-monopoly-rent', {}, { timeout: 6000 });
}

describe('EnglishGo app smoke flow', () => {
  it('formats live vocabulary counts for the landing grade cards', () => {
    expect(formatLandingVocabularyBadge(974, true)).toBe('974 字可練');
    expect(formatLandingVocabularyBadge(2839, true)).toBe('2,839 字可練');
    expect(formatLandingVocabularyBadge(0, true)).toBe('離線也能練');
    expect(formatLandingVocabularyBadge(0, false)).toBe('查詢字庫…');
  });

  it('renders the landing page', async () => {
    render(<App />);

    expect(screen.getByText('EnglishGo')).toBeInTheDocument();
    expect(screen.getByText('Elementary')).toBeInTheDocument();
    expect(screen.getByText('Junior High')).toBeInTheDocument();
    expect(screen.getByText('Senior High')).toBeInTheDocument();
    expect(screen.queryByLabelText('近期新增功能')).not.toBeInTheDocument();
    expect(screen.queryByText('近期新增')).not.toBeInTheDocument();
    expect(screen.queryByText('高中歌曲新增')).not.toBeInTheDocument();
    expect(screen.queryByText('國中歌曲新增')).not.toBeInTheDocument();
    expect(screen.queryByText('查看 GitHub 更新')).not.toBeInTheDocument();
    expect(screen.queryByText('AI 小朋友字典')).not.toBeInTheDocument();
    expect(screen.queryByText('支持 EnglishGo')).not.toBeInTheDocument();
    expect(document.querySelector('a[href="/learn/sponsor.html"]')).toBeNull();
    expect(screen.queryByText(/GIPHY|GIFs powered by/i)).not.toBeInTheDocument();
    expect(screen.queryByText('300字')).not.toBeInTheDocument();
    expect(screen.queryByText('1200字')).not.toBeInTheDocument();
    expect(screen.queryByText('4500+字')).not.toBeInTheDocument();
    await waitFor(() => {
      const badges = [...document.querySelectorAll('.eg-level-badge')];
      expect(badges).toHaveLength(3);
      badges.forEach((badge) => expect(badge).toHaveTextContent(/^\d[\d,]* 字可練$/));
    }, { timeout: 5000 });
  });

  it('removes retired sponsorship state from the browser', async () => {
    localStorage.setItem('eg_sponsor', JSON.stringify({ active: true, name: '測試姓名' }));

    render(<App />);

    await waitFor(() => {
      expect(localStorage.getItem('eg_sponsor')).toBeNull();
    });
  });

  it('opens the main menu after selecting a level', async () => {
    localStorage.setItem(
      'eg_loginBonus',
      JSON.stringify({ lastDate: new Date().toDateString(), streak: 1, claimed: true }),
    );
    render(<App />);

    const elementaryButton = screen.getByText('Elementary').closest('button');
    await waitFor(() => {
      expect(elementaryButton.querySelector('.eg-level-badge')).toHaveTextContent(/^\d[\d,]* 字可練$/);
    });
    const landingCount = elementaryButton.querySelector('.eg-level-badge').textContent.match(/[\d,]+/)[0];

    fireEvent.click(elementaryButton);

    await waitFor(() => {
      const srsCards = [...document.querySelectorAll('[data-module-id="srs"]')];
      expect(srsCards.some(card => card.textContent.includes(`目前 ${landingCount} 個單字可練習`))).toBe(true);
    });
  });

  it('uses browser back navigation for modules and the grade menu', async () => {
    await openElementaryMenu();
    clickFirstButtonWithText('單字卡');

    expect(await screen.findByRole('heading', { name: /類型複習/ }, { timeout: 5000 })).toBeInTheDocument();

    await act(async () => {
      window.history.back();
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    await waitFor(() => {
      expect(document.querySelector('[data-module-id="srs"]')).toBeTruthy();
      expect(screen.queryByRole('heading', { name: /類型複習/ })).not.toBeInTheDocument();
    });

    await act(async () => {
      window.history.back();
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    await waitFor(() => {
      expect(screen.getByText('Elementary')).toBeInTheDocument();
      expect(screen.getByText('Junior High')).toBeInTheDocument();
      expect(screen.getByText('Senior High')).toBeInTheDocument();
    });
  });

  it('opens unified API key settings from the tools menu', async () => {
    await openElementaryMenu();

    const toolsTab = document.querySelector('[data-group-id="tools"]');
    expect(toolsTab).toBeTruthy();
    fireEvent.click(toolsTab);

    const settingsCard = document.querySelector('[data-module-id="settings"]');
    expect(settingsCard).toBeTruthy();
    fireEvent.click(settingsCard);

    expect(await screen.findByRole('heading', { name: '設定', exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:/Google Gemini/}));
    expect(screen.getByText('Gemini API Key')).toBeInTheDocument();
    expect(screen.queryByText('Giphy API Key')).not.toBeInTheDocument();
  });

  it('does not show sponsorship in the tools menu', async () => {
    await openElementaryMenu();

    const toolsTab = document.querySelector('[data-group-id="tools"]');
    expect(toolsTab).toBeTruthy();
    fireEvent.click(toolsTab);

    expect(screen.queryByText(/贊助|支持 EnglishGo/)).not.toBeInTheDocument();
    expect(document.querySelector('[data-module-id="sponsor"]')).toBeNull();
  });

  it('opens AI tutor with polished practice starters', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    await openElementaryMenu();

    const aiCard = document.querySelector('[data-module-id="ai"]');
    expect(aiCard).toBeTruthy();
    fireEvent.click(aiCard);

    expect(await screen.findByText('家教練習室')).toBeInTheDocument();
    expect(screen.getByText('先選模式，再用聊天微調。')).toBeInTheDocument();
    expect(screen.getByText('短句上手')).toBeInTheDocument();
    expect(screen.getByText('生活對話')).toBeInTheDocument();
    expect(screen.getByText('精準批改')).toBeInTheDocument();
    expect(screen.getByText(/可朗讀、可複製，也能把有幫助的回答收好/)).toBeInTheDocument();
  });

  it('opens the safe AI translation reader from the learning menu', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    await openElementaryMenu();

    const translationCard = document.querySelector('[data-module-id="translate"]');
    expect(translationCard).toBeTruthy();
    expect(translationCard).toHaveTextContent('每分鐘 1 次');
    fireEvent.click(translationCard);

    expect(await screen.findByRole('heading', { name: 'AI 翻譯朗讀' })).toBeInTheDocument();
    expect(screen.getByLabelText('輸入要翻譯的句子')).toBeInTheDocument();
    expect(screen.getByText('上限 20 English words / 20 中文字')).toBeInTheDocument();
  });

  it('opens shared API key settings from the translation reader', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.removeItem('eg_gemkey');
    await openElementaryMenu();

    const translationCard = document.querySelector('[data-module-id="translate"]');
    expect(translationCard).toBeTruthy();
    fireEvent.click(translationCard);

    fireEvent.click(await screen.findByRole('button', { name: '前往 Key 設定' }));
    expect(await screen.findByRole('heading', { name: '設定', exact: true })).toBeInTheDocument();
  });

  it('shows expanded grammar content with AI explanation for the current topic', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    localStorage.removeItem('grammar_ai_elementary%3ABe%20%E5%8B%95%E8%A9%9E');

    await openElementaryMenu();

    const grammarCard = document.querySelector('[data-module-id="grammar"]');
    expect(grammarCard).toBeTruthy();
    fireEvent.click(grammarCard);

    expect(await screen.findByText('冠詞 a / an / the')).toBeInTheDocument();
    expect(screen.getByText('未來式 will / be going to')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Be 動詞').closest('button'));

    expect(await screen.findByText('例句庫')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '看懂了，練練看 →' }));
    expect(screen.getByText('加強練習')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('grammar-drill-0-option-2'));
    expect(await screen.findByText(/My friends 是複數，所以用 are。/)).toBeInTheDocument();

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                simple: 'be 動詞像句子的連接橋。',
                examples: [
                  { en: 'I am ready.', zh: '我準備好了。' },
                  { en: 'They are in class.', zh: '他們在上課。' },
                ],
                practice: {
                  prompt: 'She ___ happy today.',
                  answer: 'is',
                  explanation: 'She 是單數第三人稱，所以用 is。',
                },
              }),
            }],
          },
        }],
      }),
    });

    try {
      fireEvent.click(screen.getByText('需要多一點說明？'));
      fireEvent.click(screen.getByRole('button', { name: 'AI 講解' }));

      expect(await screen.findByText('be 動詞像句子的連接橋。')).toBeInTheDocument();
      expect(screen.getByText('She ___ happy today.')).toBeInTheDocument();
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('generativelanguage.googleapis.com'), expect.any(Object));
      });
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('opens the lazy SRS module', async () => {
    await openElementaryMenu();

    clickFirstButtonWithText('單字卡');

    expect(await screen.findByRole('heading', { name: /類型複習/ })).toBeInTheDocument();
    const overview = screen.getByTestId('srs-topic-overview');
    expect(within(overview).getByRole('heading', { name: '今天想練哪一類？' })).toBeInTheDocument();
    expect(within(overview).getByText('🌱 小學')).toBeInTheDocument();
    expect(within(overview).getByText('每輪 20 張')).toBeInTheDocument();
    expect(screen.queryByLabelText('選擇單字年級')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /交通工具，36 個單字/ })).toBeEnabled();
  });

  it('uses the junior grade selected outside SRS for topic coverage', async () => {
    await openJuniorMenu();
    clickFirstButtonWithText('單字卡');

    const overview = await screen.findByTestId('srs-topic-overview');
    expect(within(overview).getByText('📚 國中')).toBeInTheDocument();
    expect(screen.queryByLabelText('選擇單字年級')).not.toBeInTheDocument();
    expect(await screen.findByText(/所有主題都能開始練習/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /交通工具，21 個單字/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /食物飲料，21 個單字/ })).toBeEnabled();
  });

  it('uses the senior grade selected outside SRS for topic coverage', async () => {
    await openSeniorMenu();
    clickFirstButtonWithText('單字卡');

    const overview = await screen.findByTestId('srs-topic-overview');
    expect(within(overview).getByText('🎓 高中')).toBeInTheDocument();
    expect(screen.queryByLabelText('選擇單字年級')).not.toBeInTheDocument();
    expect(await screen.findByText(/所有主題都能開始練習/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /學校學習，[1-9]\d* 個單字$/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /家庭人物，[1-9]\d* 個單字$/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /動物自然，[1-9]\d* 個單字$/ })).toBeEnabled();
  });

  it('recommends the topic with weak words and puts the weakest card first', async () => {
    localStorage.setItem('eg_weak', JSON.stringify([
      { w: 'commute', n: 3 },
      { w: 'route', n: 1 },
    ]));
    await openJuniorMenu();
    clickFirstButtonWithText('單字卡');

    await waitFor(() => expect(JSON.parse(localStorage.getItem('eg_weak'))).toEqual([
      { w: 'commute', n: 3, level: 'junior' },
      { w: 'route', n: 1, level: 'junior' },
    ]));
    expect(await screen.findByText(/建議先練：交通工具（2 個待加強）/)).toBeInTheDocument();
    document.documentElement.scrollTop = 500;
    fireEvent.click(screen.getByRole('button', { name: '開始複習推薦主題：交通工具' }));

    expect(await screen.findByText('commute')).toBeInTheDocument();
    await waitFor(() => expect(document.documentElement.scrollTop).toBe(0));

    document.documentElement.scrollTop = 500;
    fireEvent.click(screen.getByRole('button', { name: '換分類' }));
    expect(await screen.findByText(/建議先練：交通工具（2 個待加強）/)).toBeInTheDocument();
    await waitFor(() => expect(document.documentElement.scrollTop).toBe(0));
  });

  it('removes a mastered word from topic recommendations after a good answer', async () => {
    localStorage.setItem('eg_weak', JSON.stringify([{ w: 'commute', n: 1 }]));
    await openJuniorMenu();
    clickFirstButtonWithText('單字卡');

    fireEvent.click(await screen.findByRole('button', { name: '開始複習推薦主題：交通工具' }));
    expect(await screen.findByText('commute')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('srs-card'));
    fireEvent.click(await screen.findByRole('button', { name: /Good 3/ }));
    fireEvent.click(screen.getByRole('button', { name: '換分類' }));

    expect(await screen.findByRole('heading', { name: /類型複習/ })).toBeInTheDocument();
    expect(screen.queryByText(/建議先練：交通工具/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /交通工具，21 個單字$/ })).toBeEnabled();
  });

  it('keeps junior weak recommendations out of the outer-selected elementary topic view', async () => {
    localStorage.setItem('eg_weak', JSON.stringify([{ w: 'station', n: 2, level: 'junior' }]));
    await openElementaryMenu();
    clickFirstButtonWithText('單字卡');

    expect(await screen.findByRole('heading', { name: /類型複習/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /開始複習推薦主題/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('選擇單字年級')).not.toBeInTheDocument();
  });

  it('shows and clears weak words only for the current grade', async () => {
    localStorage.setItem('eg_weak', JSON.stringify([
      { w: 'apple', n: 1, level: 'elementary' },
      { w: 'station', n: 2, level: 'junior' },
    ]));
    await openElementaryMenu();

    fireEvent.click(document.querySelector('[data-group-id="tools"]'));
    fireEvent.click(document.querySelector('[data-module-id="weak"]'));

    expect(await screen.findByText('小學 · 共 1 個正在練習的單字')).toBeInTheDocument();
    expect(screen.getByText('apple')).toBeInTheDocument();
    expect(screen.queryByText('station')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('管理這個年級的複習清單'));
    fireEvent.click(screen.getByRole('button', { name: '🗑️ 清空' }));
    fireEvent.click(screen.getByRole('button', { name: /確定清空/ }));

    expect(await screen.findByText('太棒了！小學沒有錯題')).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(localStorage.getItem('eg_weak'))).toEqual([
      { w: 'station', n: 2, level: 'junior' },
    ]));
  });

  it('opens speaking practice and checks the recorded word without a separate text step', async () => {
    const media = mockVoiceRecording();
    const pauseAudio = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    assessRecording.mockResolvedValue({ speechDetected: true, transcript: 'apple', delivery: 'clear', tip: 'keep_going', focus: 'apple' });
    try {
      await openElementaryMenu();
      fireEvent.click(document.querySelector('[data-module-id="speak"]'));
      // Allow the first lazy module import to finish when the full suite runs concurrently.
      fireEvent.click(await screen.findByRole('button', { name: '開始口說小練習 →' }, { timeout: 5000 }));
      expect(await screen.findByText('蘋果')).toBeInTheDocument();
      await act(async () => fireEvent.click(screen.getByRole('button', { name: '🎤 錄音並檢查' })));
      fireEvent.click(screen.getByRole('button', { name: '■ 說好了' }));
      await act(async () => media.instances[0].finish());
      expect(await screen.findByText('這次說得很棒！')).toBeVisible();
      expect(screen.getByText(/文字符合度/)).not.toBeVisible();
      fireEvent.click(screen.getByText('給大人看：這次的練習紀錄'));
      expect(screen.getByText(/文字符合度/)).toHaveTextContent('100%');
    } finally { cleanup(); media.restore(); pauseAudio.mockRestore(); }
  });

  it('switches speaking practice into sentence-focused mode with guidance', async () => {
    const OriginalSpeechRecognition = window.SpeechRecognition;
    const OriginalWebkitSpeechRecognition = window.webkitSpeechRecognition;
    class MockSpeechRecognition {
      constructor() {
        this.lang = '';
        this.interimResults = false;
        this.maxAlternatives = 1;
        this.continuous = false;
      }
      start() {}
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = MockSpeechRecognition;
    window.webkitSpeechRecognition = MockSpeechRecognition;

    try {
      await openElementaryMenu();

      const speakCard = document.querySelector('[data-module-id="speak"]');
      expect(speakCard).toBeTruthy();
      fireEvent.click(speakCard);

      expect(await screen.findByText('練習模式')).toBeInTheDocument();
      expect(screen.getByText('先聽一次，再按麥克風跟讀。')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '句子練習' }));
      fireEvent.click(await screen.findByRole('button', { name: '開始口說小練習 →' }));

      await waitFor(() => expect(document.querySelector('.workshop-spoken-target')).toHaveTextContent('I like to eat apples.'));
      expect(screen.getByRole('list', { name: '練習步驟' })).toHaveTextContent('聽一聽');
      expect(screen.getByText('i like to / eat apples')).toBeInTheDocument();
      fireEvent.click(screen.getByText('想多練一下？'));
      fireEvent.click(screen.getByRole('button', { name: '先聽不看英文' }));
      expect(document.querySelector('.workshop-spoken-target')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '顯示英文' }));
      expect(document.querySelector('.workshop-spoken-target')).toHaveTextContent('I like to eat apples.');
    } finally {
      window.SpeechRecognition = OriginalSpeechRecognition;
      window.webkitSpeechRecognition = OriginalWebkitSpeechRecognition;
    }
  });

  it('shows pronunciation coaching without Chinese-like pronunciation hints', async () => {
    const restoreSpeechRecognition = installMockSpeechRecognition();

    try {
      await openElementaryMenu();

      const speakCard = document.querySelector('[data-module-id="speak"]');
      expect(speakCard).toBeTruthy();
      fireEvent.click(speakCard);

      fireEvent.click(await screen.findByRole('button', { name: '開始口說小練習 →' }));
      expect(await screen.findByText('發音小老師')).toBeInTheDocument();
      expect(screen.getByText('音節')).toBeInTheDocument();
      expect(screen.getByText('重音')).toBeInTheDocument();
      expect(screen.queryByText('中文近似音')).not.toBeInTheDocument();
      expect(screen.queryByText(/欸-婆|近似音/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'AI 產生練習法' })).not.toBeInTheDocument();
    } finally {
      restoreSpeechRecognition();
    }
  });

  it('keeps AI pronunciation coaching hidden until there is a speaking result', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    localStorage.removeItem('speak_pron_elementary%3Aapple');
    const restoreSpeechRecognition = installMockSpeechRecognition();

    try {
      await openElementaryMenu();

      const speakCard = document.querySelector('[data-module-id="speak"]');
      expect(speakCard).toBeTruthy();
      fireEvent.click(speakCard);

      fireEvent.click(await screen.findByRole('button', { name: '開始口說小練習 →' }));
      expect(await screen.findByText('發音小老師')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'AI 產生練習法' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'AI 提供文字練習建議' })).not.toBeInTheDocument();
    } finally {
      restoreSpeechRecognition();
    }
  });

  it('uses the whole sentence as the AI pronunciation target in sentence practice', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    localStorage.removeItem('speak_pron_elementary%3Ai%20like%20to%20eat%20apples');
    const restoreSpeechRecognition = installMockSpeechRecognition();

    try {
      await openElementaryMenu();

      const speakCard = document.querySelector('[data-module-id="speak"]');
      expect(speakCard).toBeTruthy();
      fireEvent.click(speakCard);
      fireEvent.click(await screen.findByRole('button', { name: '句子練習' }));
      fireEvent.click(await screen.findByRole('button', { name: '開始口說小練習 →' }));

      await waitFor(() => expect(document.querySelector('.workshop-spoken-target')).toHaveTextContent('I like to eat apples.'));
      expect(screen.queryByText(/重點單字：/)).not.toBeInTheDocument();
      expect(screen.getByText('分段跟讀')).toBeInTheDocument();
      expect(screen.getByText('語調提醒')).toBeInTheDocument();
      expect(screen.queryByText(/整句近似音|拆解對照|→ 愛|欸婆/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'AI 產生練習法' })).not.toBeInTheDocument();
    } finally {
      restoreSpeechRecognition();
    }
  });

  it('turns the same recording into one small practice tip for the child', async () => {
    const media = mockVoiceRecording();
    const pauseAudio = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    assessRecording.mockResolvedValue({ speechDetected: true, transcript: 'I like apples', delivery: 'practice', tip: 'listen_again', focus: '' });
    try {
      await openElementaryMenu();
      fireEvent.click(document.querySelector('[data-module-id="speak"]'));
      fireEvent.click(await screen.findByRole('button', { name: '句子練習' }));
      fireEvent.click(await screen.findByRole('button', { name: '開始口說小練習 →' }));
      await act(async () => fireEvent.click(screen.getByRole('button', { name: '🎤 錄音並檢查' })));
      fireEvent.click(screen.getByRole('button', { name: '■ 說好了' }));
      await act(async () => media.instances[0].finish());
      expect(await screen.findByRole('button', { name: '聽這個字：to' })).toBeVisible();
      expect(screen.getByRole('button', { name: '🔊 聽小提示' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'AI 提供文字練習建議' })).not.toBeInTheDocument();
      expect(assessRecording.mock.lastCall[0].blob).toBe(media.createObjectURL.mock.calls[0][0]);
    } finally { cleanup(); media.restore(); pauseAudio.mockRestore(); }
  });

  it('starts an exam-range SRS round from typed words', async () => {
    await openElementaryMenu();

    const examCard = document.querySelector('[data-module-id="exam"]');
    expect(examCard).toBeTruthy();
    fireEvent.click(examCard);

    expect(await screen.findByText(/考試範圍複習/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: '這次要練的英文單字' }), { target: { value: 'apple school apple' } });
    expect(screen.getByText(/已合併\/忽略 1 筆/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '先確認單字與字義 →' }));
    fireEvent.click(await screen.findByRole('button', { name: '開始這輪複習' }));

    expect(await screen.findByText(/單字小花園/)).toBeInTheDocument();
    expect(await screen.findByText('考試範圍模式')).toBeInTheDocument();
    expect(screen.getByText('2 個單字')).toBeInTheDocument();
  });

  it('records exam-round ratings and returns to the range progress when the round ends', async () => {
    await openElementaryMenu();
    fireEvent.click(document.querySelector('[data-module-id="exam"]'));
    fireEvent.change(await screen.findByRole('textbox', { name: '這次要練的英文單字' }), { target: { value: 'apple' } });
    fireEvent.click(screen.getByRole('button', { name: '先確認單字與字義 →' }));
    fireEvent.click(await screen.findByRole('button', { name: '開始這輪複習' }));
    fireEvent.click(await screen.findByRole('button', { name: '點卡片看答案' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('button', { name: /記住了/ }));
    fireEvent.click(await screen.findByRole('button', { name: '📝 回考試範圍，練下一批' }));

    expect(await screen.findByText('已練熟 0 / 1 個')).toBeInTheDocument();
    expect(within(screen.getByText('apple').closest('.exam-review-row')).getByText('練習中')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('eg_exam_progress_elementary')).apple).toMatchObject({ n: 1, ok: 1, miss: false });
  });

  it('generates grade-semester exam words into the review range with AI', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));

    await openElementaryMenu();

    const examCard = document.querySelector('[data-module-id="exam"]');
    expect(examCard).toBeTruthy();
    fireEvent.click(examCard);

    fireEvent.click(await screen.findByText('還沒有範圍？看看 AI 單字建議'));
    expect(screen.getByText('依學年、學期與數量填入單字範圍')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('exam-ai-term'), { target: { value: 'elementary-1b' } });
    fireEvent.change(screen.getByTestId('exam-ai-count'), { target: { value: '5' } });

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                words: ['apple', 'book', 'cat', 'red', 'run'],
              }),
            }],
          },
        }],
      }),
    });

    try {
      fireEvent.click(screen.getByRole('button', { name: 'AI 產生單字' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: '用這份建議' })).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole('button', { name: '用這份建議' }));
      expect(screen.getByRole('textbox', { name: '這次要練的英文單字' })).toHaveValue('apple book cat red run');
      expect(screen.getByText('5')).toBeInTheDocument();
      expect(screen.getByText('apple')).toBeInTheDocument();
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('generativelanguage.googleapis.com'), expect.any(Object));
      });
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('uses static visuals for abstract SRS words without contacting a media service', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const randomMock = vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    try {
      await openJuniorMenu();
      clickFirstModuleCard();
      await startAllWordsSrsRound();
      expect(await screen.findByRole('heading', { name: /單字小花園/ })).toBeInTheDocument();
      const front = await screen.findByTestId('srs-front-media');
      expect(front).not.toHaveTextContent(/GIF|動圖/);
      fireEvent.click(await screen.findByTestId('srs-card'));
      expect(await screen.findByTestId('srs-back-primary')).toBeInTheDocument();
      expect(fetchMock.mock.calls.filter(([url]) => /giphy|tenor/i.test(String(url)))).toHaveLength(0);
    } finally {
      randomMock.mockRestore();
      fetchMock.mockRestore();
    }
  });

  it('opens dictionary lookup results from the SRS card back', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    localStorage.removeItem('kid_dict_v2_elementary%3Aapple');
    const randomMock = vi.spyOn(Math, 'random').mockReturnValue(0.999999);

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                word: 'apple',
                headlineZh: '蘋果',
                shortMeaning: '一種常見的水果。',
                kidExplanation: 'apple 是紅色、綠色或黃色的水果，可以直接吃。',
                partOfSpeechZh: '名詞',
                forms: [{ word: 'apples', note: '複數' }],
                collocations: [{ phrase: 'eat an apple', zh: '吃一顆蘋果' }],
                examples: [{ en: 'I eat an apple every day.', zh: '我每天吃一顆蘋果。' }],
                synonyms: [{ word: 'fruit', zh: '水果' }],
                tips: ['apple 前面常用 an。'],
              }),
            }],
          },
        }],
      }),
    });

    try {
      await openElementaryMenu();
      clickFirstModuleCard();
      fireEvent.click(await startAllWordsSrsRound());

      fireEvent.click(await screen.findByText('🔎 查字典'));

      expect(await screen.findByRole('complementary', { name: 'Dictionary results' })).toBeInTheDocument();
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('generativelanguage.googleapis.com'), expect.any(Object));
      });
      expect(await screen.findByText('小朋友版解釋')).toBeInTheDocument();
      expect(await screen.findByText(/一種常見的水果/)).toBeInTheDocument();
      expect(screen.getByLabelText('播放詞性變化 apples')).toBeInTheDocument();
      expect(screen.getByLabelText('播放搭配 eat an apple')).toBeInTheDocument();
      expect(screen.getByLabelText('播放例句 1')).toBeInTheDocument();
      expect(screen.getByLabelText('播放相似字 fruit')).toBeInTheDocument();
      expect(document.querySelector('iframe')).toBeNull();
    } finally {
      randomMock.mockRestore();
      fetchMock.mockRestore();
    }
  });

  it('uses the optimized SRS study layout after flipping a card', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.removeItem('eg_gemkey');

    await openElementaryMenu();
    clickFirstModuleCard();
    await startAllWordsSrsRound();

    expect(await screen.findByTestId('srs-study-guidance')).toHaveTextContent('點卡片看答案');

    fireEvent.click(await screen.findByTestId('srs-card'));

    expect(await screen.findByTestId('srs-back-primary')).toBeInTheDocument();
    expect(screen.getByTestId('srs-learning-details')).toBeInTheDocument();
    expect(screen.getByTestId('srs-rating-bar')).toBeInTheDocument();
    expect(screen.getByTestId('srs-support-actions')).toBeInTheDocument();
    expect(screen.queryByTestId('srs-study-guidance')).not.toBeInTheDocument();
    expect(screen.queryByText('查字典或練聽說')).not.toBeInTheDocument();
    expect(screen.getByTestId('srs-dictionary-action')).toHaveTextContent('小朋友字典');

    fireEvent.click(screen.getByText('🔎 查字典'));

    expect(await screen.findByRole('complementary', { name: 'Dictionary results' })).toBeInTheDocument();
    expect(screen.getByText('單字學習助手')).toBeInTheDocument();
    expect(screen.getByText('AI 字典留在頁面內')).toBeInTheDocument();
  });

  it('generates a level-aware AI story with reading guidance', async () => {
    localStorage.setItem('eg_ai_provider', 'gemini');
    localStorage.setItem('eg_gemkey', JSON.stringify('test-gemini-key'));
    saveTownSnapshot(null, { worldState: applyTownAction(createTownWorld(), { type: 'ADOPT_STARTER', speciesId: 'garden-rabbit' }).world, coins: 0, revision: 0, pending: [] });

    const storyPayload = {
      title: 'Bunny and the Library Map',
      zh_title: '小兔兔和圖書館地圖',
      level_label: '小學 A1 友善故事',
      summary: '小兔兔在圖書館找到地圖，並學會問路。',
      pages: [
        {
          en: 'Bunny finds a map in the school library.',
          zh: '小兔兔在學校圖書館找到一張地圖。',
          word: 'library',
          meaning: '圖書館',
          keywords: ['library', 'map'],
        },
        {
          en: 'The map shows a quiet reading room.',
          zh: '地圖上有一間安靜的閱讀室。',
          word: 'quiet',
          meaning: '安靜的',
          keywords: ['quiet', 'room'],
        },
        {
          en: 'Bunny asks a teacher for help.',
          zh: '小兔兔向老師尋求幫忙。',
          word: 'teacher',
          meaning: '老師',
          keywords: ['teacher', 'help'],
        },
        {
          en: 'Bunny reads one page and smiles.',
          zh: '小兔兔讀了一頁，開心地笑了。',
          word: 'smiles',
          meaning: '微笑',
          keywords: ['reads', 'smiles'],
        },
      ],
      questions: [
        {
          q: 'Where does Bunny find the map?',
          zh_q: '小兔兔在哪裡找到地圖？',
          choices: ['In the library', 'At the zoo', 'On the bus', 'In the kitchen'],
          correct: 0,
          explain: 'Bunny finds the map in the school library.',
        },
        {
          q: 'Who helps Bunny?',
          choices: ['A teacher', 'A driver', 'A singer', 'A cook'],
          correct: 0,
          explain: 'Bunny asks a teacher for help.',
        },
        {
          q: 'How does Bunny feel at the end?',
          choices: ['Happy', 'Angry', 'Sleepy', 'Lost'],
          correct: 0,
          explain: 'Bunny smiles at the end.',
        },
      ],
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{ text: JSON.stringify(storyPayload) }],
          },
        }],
      }),
    });

    try {
      await openElementaryMenu();

      fireEvent.click(document.querySelector('[data-group-id="read"]'));
      fireEvent.click(document.querySelector('[data-module-id="story"]'));

      expect(await screen.findByText('AI 會產生英中對照、重點單字與閱讀測驗')).toBeInTheDocument();
      fireEvent.click(screen.getByText('✨ 開始生成故事'));

      expect(await screen.findByText(/小兔兔和圖書館地圖/)).toBeInTheDocument();
      expect(screen.getByText('小學 A1 友善故事')).toBeInTheDocument();
      expect(screen.getByText(/第 1 頁 \/ 共 4 頁/)).toBeInTheDocument();
      expect(screen.getByText('本頁重點：library · 圖書館')).toBeInTheDocument();
      expect(screen.getByText('Bunny finds a map in the school library.')).toBeInTheDocument();

      await waitFor(() => {
        const body = JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(body.contents[0].parts[0].text).toContain('Level rules for elementary');
        expect(body.contents[0].parts[0].text).toContain('focus word');
      });

      fireEvent.click(screen.getByText('下一頁 →'));
      expect(await screen.findByText('The map shows a quiet reading room.')).toBeInTheDocument();
      fireEvent.click(screen.getByText('下一頁 →'));
      expect(await screen.findByText('Bunny asks a teacher for help.')).toBeInTheDocument();
      fireEvent.click(screen.getByText('下一頁 →'));
      expect(await screen.findByText('Bunny reads one page and smiles.')).toBeInTheDocument();
      fireEvent.click(screen.getByText('📝 開始測驗'));

      expect(await screen.findByText('Where does Bunny find the map?')).toBeInTheDocument();
      expect(screen.getByText('小兔兔在哪裡找到地圖？')).toBeInTheDocument();
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('opens the lazy novel reader module', async () => {
    await openElementaryMenu();

    clickFirstButtonWithText('閱讀聽力');
    clickFirstButtonWithText('英文小說');

    expect(await screen.findByText('The Secret Forest Adventure', {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('shows a recoverable error when a song cannot start playing', async () => {
    await openElementaryMenu();

    clickFirstButtonWithText('閱讀聽力');
    clickFirstButtonWithText('英文歌曲');

    expect(await screen.findByRole('button', { name: /Step by Step/ })).toBeInTheDocument();
    const audio = document.querySelector('audio');
    expect(audio).toBeTruthy();
    const play = vi.fn()
      .mockRejectedValueOnce(new DOMException('blocked', 'NotAllowedError'))
      .mockResolvedValueOnce();
    const pause = vi.fn();
    const load = vi.fn();
    Object.defineProperty(audio, 'play', { configurable: true, value: play });
    Object.defineProperty(audio, 'pause', { configurable: true, value: pause });
    Object.defineProperty(audio, 'load', { configurable: true, value: load });

    fireEvent.click(screen.getByRole('button', { name: '播放' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('歌曲無法播放');
    fireEvent.click(screen.getByRole('button', { name: '重新載入' }));
    expect(load).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  async function openNovelForSmoke() {
    await openElementaryMenu();
    clickFirstButtonWithText('閱讀聽力');clickFirstButtonWithText('英文小說');
    fireEvent.click(await screen.findByTestId('novel-chapter-card-1', {}, {timeout:5000}));
    return screen.findByTestId('novel-reader-panel');
  }
  const novelClick=name=>fireEvent.click(screen.getByRole('button',{name,exact:true}));
  const finishNovelTurn=()=>{const turn=screen.queryByTestId('novel-page-turn');if(turn)fireEvent.animationEnd(turn);};
  const openNovelAudio=()=>{novelClick('展開閱讀工具');novelClick('聽故事');};

  it('opens a focused single-page novel and returns to the story shelf',async()=>{
    await openNovelForSmoke();
    expect(document.documentElement).toHaveClass('novel-reading-open');
    expect(screen.getAllByTestId('novel-book-page')).toHaveLength(1);
    expect(screen.getByRole('heading',{name:'The Whispering Tree'})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'A+'})).not.toBeInTheDocument();
    expect(screen.queryByTestId('novel-side-panel')).not.toBeInTheDocument();
    const before=screen.getAllByTestId('novel-reader-text')[0].textContent;
    novelClick('下一頁');finishNovelTurn();expect(screen.getAllByTestId('novel-reader-text')[0].textContent).not.toBe(before);
    novelClick('返回章節列表');expect(document.documentElement).not.toHaveClass('novel-reading-open');
    expect(screen.getByRole('heading',{name:'我的故事書架'})).toBeInTheDocument();
    expect(screen.getByRole('button',{name:/繼續閱讀/})).toBeInTheDocument();
  });

  it('does not capture pointer gestures that start on novel reader buttons',async()=>{
    const panel=await openNovelForSmoke();panel.setPointerCapture=vi.fn();
    fireEvent.pointerDown(screen.getByRole('button',{name:'下一頁'}),{pointerId:1,clientX:900,clientY:620});
    fireEvent.pointerDown(screen.getByRole('button',{name:'段落 1 的閱讀工具'}),{pointerId:2,clientX:850,clientY:220});
    expect(panel.setPointerCapture).not.toHaveBeenCalled();
    fireEvent.pointerDown(panel,{pointerId:3,clientX:800,clientY:300});fireEvent.pointerCancel(panel,{pointerId:3});fireEvent.pointerUp(panel,{pointerId:3,clientX:100,clientY:300});
    expect(screen.queryByTestId('novel-page-turn')).not.toBeInTheDocument();
  });

  it('starts novel speech once and preserves fixed bilingual audio identities',async()=>{
    const speech=installMockSpeechSynthesis();
    try{
      await openNovelForSmoke();novelClick('段落 1 的閱讀工具');speech.cancel.mockClear();speech.speak.mockClear();speech.events.splice(0);
      novelClick('朗讀中文');novelClick('關閉工具面板');
      expect(speech.speak).toHaveBeenCalledTimes(1);expect(speech.cancel).toHaveBeenCalledTimes(1);expect(speech.events).toEqual(['cancel','resume','speak']);
      expect(speech.speak.mock.calls[0][0].__englishGoAudioUrl).toMatch(/^\/\.netlify\/functions\/elevenlabs-tts\?novel=v4-v2-secret-forest-adventure-c1-zh-block-0-/);
      novelClick('暫停小說朗讀');expect(speech.pause).toHaveBeenCalledTimes(1);novelClick('繼續小說朗讀');expect(speech.resume).toHaveBeenCalledTimes(2);
      act(()=>speech.speak.mock.calls[0][0].onend?.(new Event('end')));
      speech.cancel.mockClear();speech.speak.mockClear();speech.events.splice(0);novelClick('英中本頁朗讀');
      expect(speech.speak).toHaveBeenCalledTimes(1);expect(speech.cancel).toHaveBeenCalledTimes(1);expect(speech.events).toEqual(['cancel','resume','speak']);
      expect(speech.speak.mock.calls[0][0].__englishGoAudioUrl).toMatch(/^\/\.netlify\/functions\/elevenlabs-tts\?novel=v4-v1-secret-forest-adventure-c1-en-block-0-/);
      novelClick('停止小說朗讀');
    }finally{speech.restore();}
  });

  it('keeps mobile narration actions in the footer while pausing and resuming',async()=>{
    setViewportWidth(390);const speech=installMockSpeechSynthesis();
    try{
      const reader=await openNovelForSmoke();const firstText=screen.getAllByTestId('novel-reader-text')[0].textContent;
      novelClick('英中本頁朗讀');const controls=screen.getByTestId('novel-playback-controls');
      expect(screen.getByTestId('novel-page-actions')).toContainElement(controls);expect(screen.getByTestId('novel-reader-panel')).toBe(reader);
      novelClick('暫停小說朗讀');expect(screen.getByRole('button',{name:'繼續小說朗讀'})).toBeInTheDocument();
      novelClick('繼續小說朗讀');expect(screen.getAllByTestId('novel-reader-text')[0].textContent).toBe(firstText);
      novelClick('停止小說朗讀');expect(screen.queryByTestId('novel-playback-controls')).not.toBeInTheDocument();
      expect(screen.getByTestId('novel-reader-panel')).toBe(reader);
    }finally{setViewportWidth(1024);speech.restore();}
  });

  it('turns the mobile novel page only when narration reaches a new page',async()=>{
    setViewportWidth(390);const speech=installMockSpeechSynthesis();
    try{
      await openNovelForSmoke();const count=screen.getAllByTestId('novel-reader-text').length;expect(count).toBeGreaterThan(0);
      openNovelAudio();novelClick('整章朗讀');expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      const advance=async()=>{const utterance=speech.speak.mock.calls.at(-1)?.[0];expect(utterance).toBeTruthy();await act(async()=>{utterance.onend?.(new Event('end'));await new Promise(resolve=>setTimeout(resolve,430));});};
      await advance();await advance();expect(screen.queryByTestId('novel-page-turn')).not.toBeInTheDocument();
      for(let i=0;i<count*2-1;i++){await advance();expect(screen.queryByTestId('novel-page-turn')).not.toBeInTheDocument();}
      await advance();expect(screen.getByTestId('novel-page-turn')).toHaveAttribute('data-direction','forward');finishNovelTurn();novelClick('停止小說朗讀');
    }finally{setViewportWidth(1024);speech.restore();}
  },20000);

  it('turns one page in either direction and ignores repeated gestures during the transition',async()=>{
    const reader=await openNovelForSmoke();const initial=screen.getAllByTestId('novel-reader-text')[0].textContent;
    const pageContent=screen.getByTestId('novel-page-content');pageContent.scrollTop=120;
    novelClick('下一頁');const forward=screen.getByTestId('novel-page-turn'),id=forward.getAttribute('data-transition-id');
    expect(pageContent.scrollTop).toBe(0);
    expect(forward).toHaveAttribute('data-direction','forward');expect(screen.getByRole('button',{name:'下一頁'})).toBeDisabled();
    fireEvent.keyDown(reader,{key:'ArrowRight'});expect(screen.getByTestId('novel-page-turn')).toHaveAttribute('data-transition-id',id);
    finishNovelTurn();expect(screen.getAllByTestId('novel-reader-text')[0].textContent).not.toBe(initial);
    novelClick('上一頁');expect(screen.getByTestId('novel-page-turn')).toHaveAttribute('data-direction','backward');finishNovelTurn();
    expect(screen.getAllByTestId('novel-reader-text')[0].textContent).toBe(initial);
  });

  it('jumps directly to a page from the contents drawer',async()=>{
    await openNovelForSmoke();const first=screen.getAllByTestId('novel-reader-text')[0].textContent;
    novelClick('☷ 目錄與書籤');const jump=screen.getByRole('combobox',{name:'跳到頁面'});
    fireEvent.change(jump,{target:{value:jump.options[2].value}});finishNovelTurn();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();expect(screen.getAllByTestId('novel-reader-text')[0].textContent).not.toBe(first);
  });

  it('opens novel vocabulary and quiz only when requested',async()=>{
    await openNovelForSmoke();expect(screen.queryByText('curious')).not.toBeInTheDocument();expect(screen.queryByText(/What did Lily find in the forest/)).not.toBeInTheDocument();
    novelClick('展開閱讀工具');novelClick('重點單字');expect(screen.getByText('curious')).toBeInTheDocument();novelClick('關閉工具面板');
    novelClick('展開閱讀工具');novelClick('章節測驗 0/3');expect(screen.getByText(/What did Lily find in the forest/)).toBeInTheDocument();
  });

  it('resumes a novel from its paragraph after switching to a mobile viewport',async()=>{
    await openNovelForSmoke();novelClick('下一頁');finishNovelTurn();const anchor=screen.getAllByTestId('novel-reader-text')[0].textContent;
    await waitFor(()=>expect(JSON.parse(localStorage.getItem('eg_novelReadingProgress'))['secret-forest-adventure'].blockIndex).toBeGreaterThan(0));
    novelClick('返回章節列表');setViewportWidth(390);novelClick('繼續閱讀');
    await waitFor(()=>expect(screen.getAllByTestId('novel-reader-text').some(node=>node.textContent===anchor)).toBe(true));
    expect(document.documentElement).toHaveClass('novel-mobile-reading');expect(screen.getAllByTestId('novel-book-page')).toHaveLength(1);setViewportWidth(1024);
  });

  it('adjusts novel type, spacing and translation without losing the reading paragraph',async()=>{
    await openNovelForSmoke();novelClick('下一頁');finishNovelTurn();const anchor=screen.getAllByTestId('novel-reader-text')[0].textContent;
    novelClick('閱讀偏好');novelClick('A+');novelClick('寬行距');novelClick('先讀英文');novelClick('夜讀');novelClick('關閉工具面板');
    expect(screen.getAllByTestId('novel-reader-text')[0]).toHaveStyle({fontSize:'20px',lineHeight:'1.95'});
    expect(screen.getAllByTestId('novel-reader-text').some(node=>node.textContent===anchor)).toBe(true);
    expect(screen.queryByTestId('novel-reader-translation')).not.toBeInTheDocument();expect(screen.getByTestId('novel-reader-panel')).toHaveStyle({background:'#202e30'});
  });

  it('uses a single viewport reader and modal tools on a narrow screen',async()=>{
    setViewportWidth(390);
    try{
      await openNovelForSmoke();expect(document.documentElement).toHaveClass('novel-reading-open','novel-mobile-reading');
      expect(screen.getAllByTestId('novel-book-page')).toHaveLength(1);expect(screen.queryByRole('button',{name:'A+'})).not.toBeInTheDocument();
      screen.getByRole('button',{name:'展開閱讀工具'}).focus();novelClick('展開閱讀工具');expect(screen.getByRole('dialog',{name:'閱讀工具'})).toHaveAttribute('aria-modal','true');
      fireEvent.keyDown(document.activeElement,{key:'Escape'});expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(document.activeElement).toBe(screen.getByRole('button',{name:'展開閱讀工具'}));
      novelClick('返回章節列表');expect(document.documentElement).not.toHaveClass('novel-reading-open','novel-mobile-reading');
    }finally{setViewportWidth(1024);}
  });

  it('shows every mobile function category without swipe-only navigation', async () => {
    setViewportWidth(390);
    await openElementaryMenu();

    const categoryTabs = screen.getByRole('tablist', { name: '功能分類，五項皆可直接點選' });
    expect(within(categoryTabs).getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByText('5 項都可直接點選')).toBeInTheDocument();
    expect(screen.queryByText(/左右滑動查看更多/)).not.toBeInTheDocument();

    ['學習', '閱讀聽力', '遊戲', '寵物', '工具'].forEach(label => {
      expect(within(categoryTabs).getByRole('tab', { name: new RegExp(label) })).toBeInTheDocument();
    });
    setViewportWidth(1024);
  });

  it('explains free learning and directs optional furniture spending to the new town', async () => {
    await openElementaryMenu(); clickMenuStat('金幣');
    const center = screen.getByTestId('reward-center');
    for (const text of ['學習功能永遠免費', '完成一個學習動作', '免費領養', '海邊家園家具', '不扣金幣']) expect(center).toHaveTextContent(text);
    expect(center).not.toHaveTextContent('扭蛋');
    fireEvent.click(within(center).getByRole('button', { name: '前往海風小鎮' }));
    expect(await screen.findByTestId('pet-town', {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('opens the new pet town from the pet stat with exactly three free starter choices', async () => {
    await openElementaryMenu(); clickMenuStat('寵物');
    const town = await screen.findByTestId('pet-town', {}, { timeout: 5000 });
    expect(town.querySelectorAll('.town-starter-list button')).toHaveLength(3);
    for (const pet of TOWN_PETS) expect(within(town).getByRole('button', { name: new RegExp(pet.name + '.*' + pet.trait) })).toBeInTheDocument();
    expect(screen.queryByTestId('pet-sanctuary')).not.toBeInTheDocument();
  });

  it('returns to the selected pet category after leaving the new town', async () => {
    await openJuniorMenu(); fireEvent.click(document.querySelector('[data-group-id="pet"]'));
    fireEvent.click(document.querySelector('[data-module-id="pets"]'));
    expect(await screen.findByTestId('pet-town', {}, { timeout: 5000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '學習首頁' }));
    await waitFor(() => expect(document.querySelector('[data-group-id="pet"]')).toHaveAttribute('aria-selected', 'true'));
    expect(screen.getByRole('heading', { name: '海風小鎮' })).toBeInTheDocument();
  });

  it('retires gacha, combat and monopoly entry cards from both menu categories', async () => {
    await openElementaryMenu();
    for (const group of ['pet', 'game']) {
      fireEvent.click(document.querySelector('[data-group-id="' + group + '"]'));
      for (const retired of ['gacha', 'petAdventure', 'petMonopoly']) expect(document.querySelector('[data-module-id="' + retired + '"]')).toBeNull();
    }
    fireEvent.click(document.querySelector('[data-group-id="pet"]'));
    expect(document.querySelector('[data-module-id="pets"]')).toBeTruthy();
  });

  it.each(['gacha', 'petAdventure', 'petMonopoly'])('redirects a saved %s route into the new town', async retired => {
    window.history.replaceState({ englishGoNavigation: { lv: 'elementary', mod: retired, menuGroup: 'game', depth: 0 } }, '', '/');
    localStorage.setItem('eg_loginBonus', JSON.stringify({ lastDate: new Date().toDateString(), streak: 1, claimed: true }));
    render(<App/>);
    expect(await screen.findByTestId('pet-town', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(window.history.state.englishGoNavigation).toMatchObject({ mod: 'pets', menuGroup: 'pet' });
  });

  it('retires bankrupt pet monopoly computers and releases their properties', () => {
    const settled = settlePetMonopolyBankruptComputers(
      [
        { id: 'cpu1', coins: 0, active: true, owned: ['pet-school', 'grammar-gate'] },
        { id: 'cpu2', coins: 42, active: true, owned: ['word-harbor'] },
      ],
      2,
    );

    expect(settled.eliminated).toHaveLength(1);
    expect(settled.next[0]).toMatchObject({ id: 'cpu1', coins: 0, active: false, owned: [] });
    expect(settled.next[1]).toMatchObject({ id: 'cpu2', coins: 42, active: true, owned: ['word-harbor'] });
  });

  it('prevents pet monopoly computers from buying property when cash is below 50', () => {
    const decision = getPetMonopolyCpuBuyDecision({
      cpu: { id: 'cpu1', active: true, coins: 49, owned: [] },
      tile: { id: 'pet-school', type: 'training' },
      cost: 30,
      availableCoins: 49,
      playerPosition: 0,
      tileIndex: 4,
      total: 24,
    });

    expect(decision.buy).toBe(false);
  });

  it('starts the new release with empty pets, coins and learning without an archive', async () => {
    localStorage.setItem('eg_pets', JSON.stringify([{ petId: 'bunny', level: 99 }]));
    localStorage.setItem('eg_eggs', JSON.stringify([{ id: 'old-egg', petId: 'dragon', progress: 40 }]));
    localStorage.setItem('eg_inv', JSON.stringify({ apple: 2 }));
    localStorage.setItem('eg_coins', '123'); localStorage.setItem('eg_xp', '456');
    localStorage.setItem('eg_stats', JSON.stringify({ srsRounds: 99 }));
    resetProgressOnce(localStorage);
    await openElementaryMenu(); clickMenuStat('寵物'); await screen.findByTestId('pet-town', {}, { timeout: 5000 });
    expect(JSON.parse(localStorage.getItem('eg_pets'))).toEqual([]);
    expect(JSON.parse(localStorage.getItem('eg_eggs'))).toEqual([]);
    expect(localStorage.getItem('eg_pet_legacy_backup:guest')).toBeNull();
    expect(readTownSnapshot(null).worldState.ownedPets).toEqual([]);
    expect(JSON.parse(localStorage.getItem('eg_coins'))).toBe(0); expect(JSON.parse(localStorage.getItem('eg_xp'))).toBe(0);
    expect(JSON.parse(localStorage.getItem('eg_stats')).srsRounds).toBe(0);
  });

  it('adopts and cares for a new companion without charging or manufacturing global coins', async () => {
    localStorage.setItem('eg_coins', '77');
    await openElementaryMenu(); clickMenuStat('寵物'); await screen.findByTestId('pet-town', {}, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: '和' + TOWN_PETS[0].name + '一起回家' }));
    fireEvent.click(screen.getByRole('button', { name: '餵食', exact: true }));
    for (const [label, hits] of [['準備好點心', 2], ['餵第一口', 3], ['餵最後一口', 2]]) for (let i = 0; i < hits; i++) fireEvent.click(screen.getByRole('button', { name: label, exact: true }));
    const pet = readTownSnapshot(null).worldState.ownedPets[0];
    expect(pet.speciesId).toBe('harbor-cat'); expect(pet.hunger).toBeCloseTo(100, 1); expect(pet.bond).toBe(2);
    expect(JSON.parse(localStorage.getItem('eg_coins'))).toBe(77);
  });

  it('records a real SRS rating for the new pet while preserving the single global coin award', async () => {
    const worldState = applyTownAction(createTownWorld(), { type: 'ADOPT_STARTER', speciesId: 'harbor-cat' }).world;
    saveTownSnapshot(null, { worldState, coins: 100, revision: 0, pending: [] }); localStorage.setItem('eg_coins', '100');
    await openElementaryMenu(); clickFirstModuleCard(); await startAllWordsSrsRound();
    expect(readTownSnapshot(null).worldState.ownedPets[0].exp).toBe(0);
    fireEvent.click(await screen.findByTestId('srs-card'));
    fireEvent.click(within(await screen.findByTestId('srs-rating-bar')).getByRole('button', { name: /記住了/ }));
    await waitFor(() => expect(readTownSnapshot(null).worldState.ownedPets[0].exp).toBe(2));
    expect(JSON.parse(localStorage.getItem('eg_coins'))).toBe(101); expect(readTownSnapshot(null).coins).toBe(101);
  });

  it('awards a town chapter exactly 15 global XP and 5 coins across completion and replay', async () => {
    const worldState = applyTownAction(createTownWorld(), { type: 'ADOPT_STARTER', speciesId: 'harbor-cat' }).world;
    saveTownSnapshot(null, { worldState, coins: 100, revision: 0, pending: [] }); localStorage.setItem('eg_coins', '100');
    await openElementaryMenu(); clickMenuStat('寵物'); await screen.findByTestId('pet-town', {}, { timeout: 5000 });
    fireEvent.click(within(screen.getByRole('navigation', { name: '海風小鎮導覽' })).getByRole('button', { name: '出遊' }));
    const chapter = TOWN_CHAPTERS[0];
    for (let play = 0; play < 2; play++) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(chapter.title) }));
      chapter.levels.elementary.challenges.forEach((challenge, step) => {
        fireEvent.click(within(document.querySelector('.town-answer-options')).getAllByRole('button')[challenge.answer]);
        fireEvent.click(screen.getByRole('button', { name: step === 0 ? '繼續往前走' : '看看這段旅程的收穫' }));
      });
      fireEvent.click(screen.getByRole('button', { name: '完成旅程，收進回憶' }));
      await waitFor(() => expect(JSON.parse(localStorage.getItem('eg_xp'))).toBe(15));
      expect(JSON.parse(localStorage.getItem('eg_coins'))).toBe(105); expect(readTownSnapshot(null).coins).toBe(105);
    }
    expect(readTownSnapshot(null).worldState.ownedPets[0].exp).toBe(chapter.petXp + 10);
  });

  it('shows hidden timing calibration controls for songs', async () => {
    await openSeniorMenu('/?timing=1');

    const readTab = document.querySelector('[data-group-id="read"]');
    expect(readTab).toBeTruthy();
    fireEvent.click(readTab);

    const songsCard = document.querySelector('[data-module-id="songs"]');
    expect(songsCard).toBeTruthy();
    fireEvent.click(songsCard);

    expect(await screen.findByText('Taipei Cipher', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Timing Lab')).toBeInTheDocument();
    expect(screen.getByText('Export timings')).toBeInTheDocument();
    expect(screen.getAllByText('Set current').length).toBeGreaterThan(0);
  });
});
