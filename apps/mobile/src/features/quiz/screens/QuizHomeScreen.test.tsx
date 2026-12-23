import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { sharedFlexDirection } from '../../../../jest/layout-tree';
import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';
import { formatNumber } from '@/core/i18n';
import { useRewards } from '@/features/rewards/state/rewards-store';

import { useClimb } from '../data/hooks/useClimb';
import { useQuizDownload } from '../data/hooks/useQuizDownload';
import { useQuizQuestions } from '../data/hooks/useQuizQuestions';
import { useQuizTotals } from '../data/hooks/useQuizTotals';
import { EMPTY_QUIZ_TOTALS } from '../data/types';

import { QuizHomeScreen } from './QuizHomeScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn(), push: mockPush }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));
jest.mock('../data/hooks/useClimb', () => ({ useClimb: jest.fn() }));
jest.mock('../data/hooks/useQuizDownload', () => ({ useQuizDownload: jest.fn() }));
jest.mock('../data/hooks/useQuizQuestions', () => ({ useQuizQuestions: jest.fn() }));
jest.mock('../data/hooks/useQuizTotals', () => ({ useQuizTotals: jest.fn() }));
jest.mock('@/features/rewards/state/rewards-store', () => ({ useRewards: jest.fn(() => null) }));

const climb = {
  question: null,
  number: 1,
  best: 0,
  phase: 'asking' as const,
  chosen: null,
  answer: () => undefined,
  next: () => undefined,
  restart: jest.fn(),
};

function ready() {
  jest.mocked(useQuizDownload).mockReturnValue({ status: 'ready', retry: jest.fn() });
}

describe('QuizHomeScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    jest.mocked(useClimb).mockReturnValue(climb as never);
    jest.mocked(useQuizTotals).mockReturnValue({ ...EMPTY_QUIZ_TOTALS, answered: 142, bestRun: 23 });
    jest.mocked(useQuizQuestions).mockReturnValue(Array.from({ length: 1000 }, () => ({})) as never);
    jest.mocked(useRewards).mockReturnValue(null);
  });

  afterEach(() => {
    resetWindowSize();
  });

  it('shows the level, the run starting at question 1 as «ابدأ», and the two lists with their counts', async () => {
    ready();
    const view = await renderUi(<QuizHomeScreen />);
    expect(view.getByText('المستوى الأول')).toBeTruthy();
    expect(view.getByRole('button', { name: 'ابدأ' })).toBeTruthy();
    expect(view.getByText('١٤٢')).toBeTruthy();
    expect(view.getByText(formatNumber(1000, 'ar'))).toBeTruthy();
  });

  it('opens my answers from its row', async () => {
    ready();
    const view = await renderUi(<QuizHomeScreen />);
    fireEvent.press(view.getByTestId('quiz-answers'));
    expect(mockPush).toHaveBeenCalledWith('/quiz/answers');
  });

  it('starts a climb and opens the question when «ابدأ» is pressed without one', async () => {
    ready();
    const restart = jest.fn();
    jest.mocked(useClimb).mockReturnValue({ ...climb, restart } as never);
    const view = await renderUi(<QuizHomeScreen />);
    fireEvent.press(view.getByRole('button', { name: 'ابدأ' }));
    expect(restart).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/quiz/play');
  });

  it('shows the download in progress with no button', async () => {
    jest.mocked(useQuizDownload).mockReturnValue({ status: 'downloading', retry: jest.fn() });
    const view = await renderUi(<QuizHomeScreen />);
    expect(view.getByText('جارٍ تحميل الأسئلة')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'إعادة المحاولة' })).toBeNull();
  });

  it('offers a retry when offline', async () => {
    const retry = jest.fn();
    jest.mocked(useQuizDownload).mockReturnValue({ status: 'offline', retry });
    const view = await renderUi(<QuizHomeScreen />);
    fireEvent.press(view.getByRole('button', { name: 'إعادة المحاولة' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('draws the run beside the lists in a short window, and never beside them on an iPad', async () => {
    ready();
    setWindowSize(844, 390);
    const short = await renderUi(<QuizHomeScreen />);
    expect(sharedFlexDirection(short.getByTestId('quiz-run'), short.getByTestId('quiz-lists'))).toBe('row');
    short.unmount();

    setWindowSize(1194, 834);
    const ipad = await renderUi(<QuizHomeScreen />);
    expect(sharedFlexDirection(ipad.getByTestId('quiz-run'), ipad.getByTestId('quiz-lists'))).not.toBe('row');
  });

  it('shows nothing in the screen for a missing reader’s screen (no crash without medals)', async () => {
    ready();
    await renderUi(<QuizHomeScreen />);
    expect(screen.queryByTestId('quiz-nearest')).toBeNull();
  });
});
