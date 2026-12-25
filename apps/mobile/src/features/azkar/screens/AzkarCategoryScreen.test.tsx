import { screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { makeItem, makeUnit, press } from '../../../../jest/azkar-ui-fixtures';
import { renderUi } from '../../../../jest/render-ui';
import * as hooks from '../data/hooks';
import * as repository from '../data/progress-repository';
import { toLocalDateString } from '@/features/khatma/data/plan';
import { reportAzkarCompletion } from '@/features/rewards/recording/azkar';
import { AzkarCategoryScreen } from './AzkarCategoryScreen';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('@/core/db/content/open', () => ({
  openContentDb: jest.fn(() => ({ executor: {} })),
}));

jest.mock('../data/hooks', () => ({
  useAzkarCategory: jest.fn(),
  useCategoryUnits: jest.fn(),
  useQuranReferencesLabel: jest.fn(() => () => null),
  useScopeProgress: jest.fn(),
}));

jest.mock('../data/progress-repository', () => ({
  completeUnits: jest.fn(),
  markSessionComplete: jest.fn(),
  resetScope: jest.fn(),
  uncompleteUnits: jest.fn(),
}));

jest.mock('@/features/rewards/recording/azkar', () => ({ reportAzkarCompletion: jest.fn() }));

const mocked = hooks as jest.Mocked<typeof hooks>;
const repo = repository as jest.Mocked<typeof repository>;

// Two entries: the first has two units (a counted dhikr and its follow-up), the second one counted unit.
const units = [
  makeUnit({
    unitKey: 'fixture:item-1',
    entryKey: 'fixture:entry-001',
    requiredCount: 3,
    body: [makeItem({ id: 1, requiredCount: 3 })],
  }),
  makeUnit({
    unitKey: 'fixture:item-2',
    entryKey: 'fixture:entry-001',
    requiredCount: 2,
    body: [makeItem({ id: 2, requiredCount: 2 })],
  }),
  makeUnit({
    unitKey: 'fixture:item-3',
    entryKey: 'fixture:entry-002',
    requiredCount: null,
    body: [makeItem({ id: 3, requiredCount: null })],
  }),
];

function rowFor(itemKey: string, completed: boolean) {
  return {
    scopeKey: 'category:morning',
    periodKey: 'daily',
    itemKey,
    currentCount: completed ? 1 : 0,
    completedAt: completed ? 1 : null,
    updatedAt: 1,
  };
}

describe('AzkarCategoryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mocked.useAzkarCategory.mockReturnValue({
      resourceId: -1,
      id: 'morning',
      kind: 'session',
      position: 1,
      occasion: 'morning',
      progressPeriod: 'daily',
    });
    mocked.useCategoryUnits.mockReturnValue(units);
    mocked.useScopeProgress.mockReturnValue({ data: [] } as never);
  });

  it('shows the title, the sourced line and the progress count', async () => {
    await renderUi(<AzkarCategoryScreen categoryId="morning" />);

    expect(screen.getByRole('header', { name: 'أذكار الصباح' })).toBeOnTheScreen();
    expect(screen.getByText('حصن المسلم · ٣ أذكار')).toBeOnTheScreen();
    expect(screen.getByText('٠ من ٣')).toBeOnTheScreen();
  });

  it('shows one card per entry, numbered in order, with its sourced count', async () => {
    await renderUi(<AzkarCategoryScreen categoryId="morning" />);

    expect(screen.getByTestId('azkar-category-card-1')).toBeOnTheScreen();
    expect(screen.getByTestId('azkar-category-card-2')).toBeOnTheScreen();
    expect(screen.queryByTestId('azkar-category-card-3')).toBeNull();
    expect(screen.getAllByTestId('azkar-count-chip')).toHaveLength(1);
  });

  it('fades each row in as the list mounts', async () => {
    await renderUi(<AzkarCategoryScreen categoryId="morning" />);

    expect(screen.getByTestId('azkar-category-row-1').props.entering).toBeDefined();
    expect(screen.getByTestId('azkar-category-row-2').props.entering).toBeDefined();
    expect(screen.getByTestId('azkar-category-card-2')).toBeOnTheScreen();
  });

  it('marks an entry done when all its units are completed and counts the progress', async () => {
    mocked.useScopeProgress.mockReturnValue({
      data: [rowFor('fixture:item-1', true), rowFor('fixture:item-2', true)],
    } as never);
    await renderUi(<AzkarCategoryScreen categoryId="morning" />);

    expect(screen.getByText('٢ من ٣')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'إلغاء إتمام الذكر ١' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'متابعة' })).toBeOnTheScreen();
  });

  it('starts from the first card and opens the reader at its unit', async () => {
    await renderUi(<AzkarCategoryScreen categoryId="morning" />);

    await press(screen.getByTestId('azkar-category-card-2'));
    expect(router.push).toHaveBeenLastCalledWith('/azkar/read/morning?unit=fixture%3Aitem-3');
  });

  it('pins a start button that opens the reader for the category', async () => {
    await renderUi(<AzkarCategoryScreen categoryId="morning" />);

    await press(screen.getByRole('button', { name: 'ابدأ' }));
    expect(router.push).toHaveBeenLastCalledWith('/azkar/read/morning');
  });

  it('renders the English labels', async () => {
    await renderUi(<AzkarCategoryScreen categoryId="morning" />, { locale: 'en' });

    expect(screen.getByText('Hisn al-Muslim · 3 dhikr')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start' })).toBeOnTheScreen();
  });

  describe('marking the azkar done by hand', () => {
    const ENTRY_ONE = [
      { unitKey: 'fixture:item-1', requiredCount: 3 },
      { unitKey: 'fixture:item-2', requiredCount: 2 },
    ];
    const ALL = [...ENTRY_ONE, { unitKey: 'fixture:item-3', requiredCount: null }];
    // The category is daily, so its period is today's date.
    const DAY = toLocalDateString(new Date());

    beforeEach(() => {
      jest.mocked(reportAzkarCompletion).mockClear();
    });

    it('marks one card done and not done again, through its own mark button', async () => {
      await renderUi(<AzkarCategoryScreen categoryId="morning" />);

      await press(screen.getByTestId('azkar-category-card-1-toggle'));
      expect(repo.completeUnits).toHaveBeenLastCalledWith('category:morning', DAY, ENTRY_ONE);
      expect(repo.markSessionComplete).not.toHaveBeenCalled();
      expect(reportAzkarCompletion).toHaveBeenLastCalledWith({
        scopeKey: 'category:morning',
        before: new Set(),
        after: new Set(['fixture:item-1', 'fixture:item-2']),
      });
    });

    it('marks a done card not done again, clearing its units', async () => {
      mocked.useScopeProgress.mockReturnValue({
        data: [rowFor('fixture:item-1', true), rowFor('fixture:item-2', true)],
      } as never);
      await renderUi(<AzkarCategoryScreen categoryId="morning" />);

      await press(screen.getByRole('button', { name: 'إلغاء إتمام الذكر ١' }));
      expect(repo.uncompleteUnits).toHaveBeenLastCalledWith('category:morning', DAY, ['fixture:item-1', 'fixture:item-2']);
      expect(reportAzkarCompletion).not.toHaveBeenCalled();
    });

    it('marks every dhikr done with the mark-all button, and records the session', async () => {
      await renderUi(<AzkarCategoryScreen categoryId="morning" />);

      await press(screen.getByTestId('azkar-category-mark-all'));
      expect(repo.completeUnits).toHaveBeenLastCalledWith('category:morning', DAY, ALL);
      expect(repo.markSessionComplete).toHaveBeenLastCalledWith('category:morning', DAY);
      expect(reportAzkarCompletion).toHaveBeenLastCalledWith({
        scopeKey: 'category:morning',
        before: new Set(),
        after: new Set([...ALL.map((unit) => unit.unitKey), '__session__']),
      });
    });

    it('clears all progress only after confirming, and not when cancelled', async () => {
      mocked.useScopeProgress.mockReturnValue({
        data: ALL.map((unit) => rowFor(unit.unitKey, true)),
      } as never);
      await renderUi(<AzkarCategoryScreen categoryId="morning" />);

      await press(screen.getByTestId('azkar-category-mark-all'));
      const dialog = within(screen.getByTestId('azkar-category-clear-dialog'));
      expect(dialog.getByText('إلغاء إتمام الكل؟')).toBeOnTheScreen();
      expect(repo.resetScope).not.toHaveBeenCalled();

      await press(dialog.getByRole('button', { name: 'إلغاء' }));
      expect(repo.resetScope).not.toHaveBeenCalled();

      await press(screen.getByTestId('azkar-category-mark-all'));
      await press(within(screen.getByTestId('azkar-category-clear-dialog')).getByRole('button', { name: 'إلغاء إتمام الكل' }));
      expect(repo.resetScope).toHaveBeenCalledWith('category:morning', DAY);
    });

    it('hides the mark-all button when the category has no dhikr', async () => {
      mocked.useCategoryUnits.mockReturnValue([]);
      await renderUi(<AzkarCategoryScreen categoryId="morning" />);

      expect(screen.queryByTestId('azkar-category-mark-all')).toBeNull();
    });

    it('labels the mark-all button in English', async () => {
      await renderUi(<AzkarCategoryScreen categoryId="morning" />, { locale: 'en' });

      expect(screen.getByRole('button', { name: 'Mark all as done' })).toBeOnTheScreen();
    });
  });
});
