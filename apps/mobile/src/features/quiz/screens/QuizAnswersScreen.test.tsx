import type { DatabaseSync } from 'node:sqlite';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { renderUi } from '../../../../jest/render-ui';
import { openAzkarContentDb, openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { recordAnswer } from '../data/answers-repository';
import { fixtureQuestions, loadQuizFixture } from '../data/__fixtures__/quiz-pack';

import { QuizAnswersScreen } from './QuizAnswersScreen';

let mockContentExecutor: SqlExecutor;
let mockUserExecutor: SqlExecutor;

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));
jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: mockContentExecutor }) }));
jest.mock('@/core/db/user/open', () => ({ openUserDb: () => ({ executor: mockUserExecutor }) }));

describe('QuizAnswersScreen', () => {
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
  });

  afterEach(() => {
    contentDb.close();
    userDb.close();
  });

  it('shows the empty state when no question has been answered', async () => {
    await renderUi(<QuizAnswersScreen />);
    await waitFor(() => expect(screen.getByText('لم تجب عن أي سؤال بعد')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'ابدأ الاختبار' })).toBeTruthy();
  });

  it('lists each answered question once, with the reader’s answer and the right one when wrong', async () => {
    recordAnswer({ questionKey: 'fixture/1/1', category: 'fixture-alpha', climbId: null, chosen: 1, correct: false }, { db: mockUserExecutor });
    recordAnswer({ questionKey: 'fixture/1/2', category: 'fixture-beta', climbId: null, chosen: 0, correct: true }, { db: mockUserExecutor });
    await renderUi(<QuizAnswersScreen />);
    await waitFor(() => expect(screen.getByText('سؤال تجريبي 1')).toBeTruthy());
    expect(screen.getByText('سؤال تجريبي 2')).toBeTruthy();
    expect(screen.getByText(/إجابتك: خيار تجريبي 1-1/)).toBeTruthy();
    expect(screen.getByText(/الصحيحة: خيار تجريبي 1-0/)).toBeTruthy();
  });

  it('filters to the wrong answers, and the search finds one question by its text', async () => {
    recordAnswer({ questionKey: 'fixture/1/1', category: 'fixture-alpha', climbId: null, chosen: 1, correct: false }, { db: mockUserExecutor });
    recordAnswer({ questionKey: 'fixture/1/2', category: 'fixture-beta', climbId: null, chosen: 0, correct: true }, { db: mockUserExecutor });
    await renderUi(<QuizAnswersScreen />);
    await waitFor(() => expect(screen.getByText('سؤال تجريبي 2')).toBeTruthy());

    await act(async () => {
      fireEvent.press(screen.getByTestId('quiz-answers-wrong'));
    });
    expect(screen.queryByText('سؤال تجريبي 2')).toBeNull();
    expect(screen.getByText('سؤال تجريبي 1')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByTestId('quiz-answers-all'));
    });
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('quiz-answers-search'), 'سؤال تجريبي 2');
    });
    expect(screen.queryByText('سؤال تجريبي 1')).toBeNull();
    expect(screen.getByText('سؤال تجريبي 2')).toBeTruthy();
  });
});
