import type { DatabaseSync } from 'node:sqlite';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { renderUi } from '../../../../jest/render-ui';
import { openAzkarContentDb, openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { recordAnswer } from '../data/answers-repository';
import { fixtureQuestions, loadQuizFixture } from '../data/__fixtures__/quiz-pack';

import { QuizQuestionsScreen } from './QuizQuestionsScreen';

let mockContentExecutor: SqlExecutor;
let mockUserExecutor: SqlExecutor;

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) }));
jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: mockContentExecutor }) }));
jest.mock('@/core/db/user/open', () => ({ openUserDb: () => ({ executor: mockUserExecutor }) }));

describe('QuizQuestionsScreen', () => {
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

  it('lists every question of the pack with its category and difficulty', async () => {
    await renderUi(<QuizQuestionsScreen />);
    await waitFor(() => expect(screen.getByText('سؤال تجريبي 1')).toBeTruthy());
    expect(screen.getByText('سؤال تجريبي 10')).toBeTruthy();
    expect(screen.getAllByText(/ · سهل$/)).toHaveLength(10);
  });

  it('counts the answered questions in the header', async () => {
    recordAnswer({ questionKey: 'fixture/1/3', category: 'fixture-alpha', climbId: null, chosen: 0, correct: true }, { db: mockUserExecutor });
    await renderUi(<QuizQuestionsScreen />);
    await waitFor(() => expect(screen.getByText('أجبت عن ١ من ١٠')).toBeTruthy());
  });

  it('searches by the question text', async () => {
    await renderUi(<QuizQuestionsScreen />);
    await waitFor(() => expect(screen.getByText('سؤال تجريبي 10')).toBeTruthy());
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('quiz-questions-search'), 'سؤال تجريبي 10');
    });
    expect(screen.getByText('سؤال تجريبي 10')).toBeTruthy();
    expect(screen.queryByText('سؤال تجريبي 1')).toBeNull();
  });

  it('filters by category', async () => {
    await renderUi(<QuizQuestionsScreen />);
    await waitFor(() => expect(screen.getByText('سؤال تجريبي 1')).toBeTruthy());
    await act(async () => {
      fireEvent.press(screen.getByTestId('quiz-questions-categories-fixture-beta'));
    });
    // Question 2 is in «فئة تجريبية ٢» (the even ones), question 1 is not.
    expect(screen.getByText('سؤال تجريبي 2')).toBeTruthy();
    expect(screen.queryByText('سؤال تجريبي 1')).toBeNull();
  });
});
