import type { DatabaseSync } from 'node:sqlite';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { themes } from '@/core/theme';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { openAzkarContentDb, openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { sharedFlexDirection } from '../../../../jest/layout-tree';
import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';
import { startClimb } from '../data/climb';
import { fixtureQuestions, loadQuizFixture } from '../data/__fixtures__/quiz-pack';

import { QuizPlayScreen } from './QuizPlayScreen';

/** Draws the screen and lets its start-up effects (the climb's first question) land before the test reads it. */
async function mount(ui: Parameters<typeof renderUi>[0]) {
  const view = await renderUi(ui);
  await waitFor(() => expect(screen.getByText(/^سؤال تجريبي \d+$/)).toBeTruthy());
  return view;
}

let mockContentExecutor: SqlExecutor;
let mockUserExecutor: SqlExecutor;
let mockInsets = { bottom: 0, left: 0, right: 0, top: 0 };
const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), canGoBack: () => true },
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets }));
jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: mockContentExecutor }) }));
jest.mock('@/core/db/user/open', () => ({ openUserDb: () => ({ executor: mockUserExecutor }) }));

/** The fixture's right answer is always its first option (position 0); the wrong one is position 1. The picker is random, so the
 * question's id is read off the screen. */
function questionId(): string {
  const text = screen.getByText(/^سؤال تجريبي \d+$/).props.children as string;
  return text.replace('سؤال تجريبي ', '');
}
function optionName(position: number): RegExp {
  return new RegExp(`^خيار تجريبي ${questionId()}-${position}$`);
}

describe('QuizPlayScreen (the real climb on fixture data)', () => {
  let contentDb: DatabaseSync;
  let userDb: DatabaseSync;

  beforeEach(() => {
    const content = openAzkarContentDb();
    const user = openAzkarUserDb();
    contentDb = content.database;
    userDb = user.database;
    mockContentExecutor = content.executor;
    mockUserExecutor = user.executor;
    loadQuizFixture(mockContentExecutor, fixtureQuestions(1, 10, 1));
    storage.remove(storageKeys.quiz.climb);
    mockPush.mockClear();
    mockBack.mockClear();
  });

  afterEach(() => {
    storage.remove(storageKeys.quiz.climb);
    contentDb.close();
    userDb.close();
    resetWindowSize();
    mockInsets = { bottom: 0, left: 0, right: 0, top: 0 };
  });

  async function choose(position: number) {
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: optionName(position) }));
    });
  }

  async function press(name: string) {
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name }));
    });
  }

  it('asks question 1, and «تأكيد الإجابة» stays disabled until a choice is made', async () => {
    await mount(<QuizPlayScreen />);
    expect(screen.getByText('السؤال ١')).toBeTruthy();
    expect(screen.getByText(/^سؤال تجريبي \d+$/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'تأكيد الإجابة' }).props.accessibilityState.disabled).toBe(true);
  });

  it('a right answer shows «أحسنت» and goes on with «السؤال التالي» to question 2', async () => {
    await mount(<QuizPlayScreen />);
    await choose(0);
    await press('تأكيد الإجابة');
    expect(screen.getByText('أحسنت')).toBeTruthy();
    expect(screen.getByText('إجابة صحيحة متتالية واحدة')).toBeTruthy();
    // The main action is the filled green button (frames), not the outlined one.
    expect(flatStyle(screen.getByTestId('quiz-play-next').props.style).backgroundColor).toBe(themes.light.colors.brand);
    await press('السؤال التالي');
    expect(screen.getByText('السؤال ٢')).toBeTruthy();
  });

  it('a wrong answer ends the run: «انتهت المحاولة», the right answer, and restart or my answers', async () => {
    await mount(<QuizPlayScreen />);
    await choose(1);
    await press('تأكيد الإجابة');
    expect(screen.getByText('انتهت المحاولة')).toBeTruthy();
    expect(screen.getByText('الإجابة الصحيحة')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ابدأ من السؤال الأول' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'إجاباتي السابقة' })).toBeTruthy();
  });

  it('restarts from question 1 after a wrong answer', async () => {
    await mount(<QuizPlayScreen />);
    await choose(1);
    await press('تأكيد الإجابة');
    await press('ابدأ من السؤال الأول');
    expect(screen.getByText('السؤال ١')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'تأكيد الإجابة' }).props.accessibilityState.disabled).toBe(true);
  });

  it('goes to my answers from the wrong-answer screen', async () => {
    await mount(<QuizPlayScreen />);
    await choose(1);
    await press('تأكيد الإجابة');
    await press('إجاباتي السابقة');
    expect(mockPush).toHaveBeenCalledWith('/quiz/answers');
  });

  it('keeps the climb in storage, so closing and reopening shows the same question', async () => {
    await mount(<QuizPlayScreen />);
    const stored = storage.getString(storageKeys.quiz.climb);
    expect(stored).toBeDefined();
    expect(JSON.parse(stored ?? '{}')).toMatchObject({ number: 1, phase: 'asking' });
  });

  it('lays out the question beside the options in a short window, but in one column on an iPad', async () => {
    setWindowSize(844, 390);
    const short = await mount(<QuizPlayScreen />);
    expect(sharedFlexDirection(short.getByTestId('quiz-play-question'), short.getByTestId('quiz-play-options'))).toBe('row');
    await short.unmount();

    setWindowSize(1194, 834);
    const ipad = await mount(<QuizPlayScreen />);
    expect(sharedFlexDirection(ipad.getByTestId('quiz-play-question'), ipad.getByTestId('quiz-play-options'))).not.toBe('row');
  });

  it('keeps the Arabic question right to left and right aligned in the English app', async () => {
    const view = await renderUi(<QuizPlayScreen />, { locale: 'en' });
    await waitFor(() => expect(view.getByText(/^سؤال تجريبي \d+$/)).toBeTruthy());
    expect(flatStyle(view.getByText(/^سؤال تجريبي \d+$/).props.style)).toMatchObject({ textAlign: 'right', writingDirection: 'rtl' });
  });

  it('closes with the X button without losing the climb', async () => {
    // The run is started the way the home screen's «ابدأ» starts it, before the screen opens.
    startClimb();
    await mount(<QuizPlayScreen />);
    await press('إغلاق');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(storage.getString(storageKeys.quiz.climb)).toBeDefined();
  });

  it.each([
    ['iPhone with a Dynamic Island', { bottom: 34, left: 0, right: 0, top: 59 }],
    ['Android with gesture navigation', { bottom: 24, left: 0, right: 0, top: 36 }],
    ['Android with three buttons', { bottom: 48, left: 0, right: 0, top: 24 }],
  ])('keeps the page and the button inside the safe area: %s', async (_device, insets) => {
    mockInsets = insets;
    const view = await mount(<QuizPlayScreen />);
    expect(flatStyle(view.getByTestId('quiz-play-screen').props.style).paddingTop).toBe(insets.top);
    expect(flatStyle(view.getByTestId('quiz-play-actions').props.style).paddingBottom).toBeGreaterThan(insets.bottom);
  });

  it('clears the notch on either side in landscape', async () => {
    mockInsets = { bottom: 21, left: 59, right: 48, top: 0 };
    setWindowSize(844, 390);
    const view = await mount(<QuizPlayScreen />);
    // Arabic: the start edge is the right one.
    expect(flatStyle(view.getByTestId('quiz-play-screen').props.style)).toMatchObject({ paddingEnd: 59, paddingStart: 48 });
  });
});
