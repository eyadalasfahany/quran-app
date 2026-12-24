import { reportOncePerDay } from '@/features/rewards/recording/buffer';

import { renderUi } from '../../../../jest/render-ui';
import type { NameDetail } from '../data/model';
import { NameDetailScreen } from './NameDetailScreen';

jest.mock('@/features/rewards/recording/buffer', () => ({
  deferActivity: jest.fn(),
  reportActivity: jest.fn(),
  reportOncePerDay: jest.fn(),
  subscribeActivity: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: {} }) }));

jest.mock('../data/content-repository', () => ({
  neighbourSlugs: () => ({ previous: null, next: null }),
}));

jest.mock('../data/source-hadith', () => ({ namesSourceHadith: () => null }));

jest.mock('@/features/hadith/hooks/useOpenHadith', () => ({ useOpenHadith: () => jest.fn() }));

const DETAIL = {
  nameSlug: 'fixture-name',
  nameAr: 'اسم تجريبي',
  position: 1,
  list: { listSlug: 'fixture-list', sourceLabelAr: 'مصدر تجريبي' },
  references: [],
  sourceNote: null,
  meaning: null,
} as unknown as NameDetail;

jest.mock('../data/hooks', () => ({
  useNameDetail: jest.fn(() => DETAIL),
  useNamesAvailable: jest.fn(() => true),
  useNamesSummaries: jest.fn(() => [DETAIL]),
}));

describe('NameDetailScreen', () => {
  beforeEach(() => {
    jest.mocked(reportOncePerDay).mockClear();
  });

  it('marks the name once a day when it is opened', async () => {
    await renderUi(<NameDetailScreen slug="fixture-name" />);
    expect(reportOncePerDay).toHaveBeenCalledWith('name:fixture-name');
  });

  it('shows the explanation only when the name has one', async () => {
    const hooks = jest.requireMock<typeof import('../data/hooks')>('../data/hooks');
    const without = await renderUi(<NameDetailScreen slug="fixture-name" />);
    expect(without.queryByTestId('name-meaning')).toBeNull();
    await without.unmount();

    jest.mocked(hooks.useNameDetail).mockReturnValue({ ...DETAIL, meaning: { text: 'شرح تجريبي', sourceName: 'كتاب تجريبي' } });
    const view = await renderUi(<NameDetailScreen slug="fixture-name" />);
    expect(view.getByText('شرح تجريبي')).toBeOnTheScreen();
    expect(view.getByText('المعنى: كتاب تجريبي')).toBeOnTheScreen();
    jest.mocked(hooks.useNameDetail).mockReturnValue(DETAIL);
  });

  it('marks nothing while the name is missing', async () => {
    const hooks = jest.requireMock<typeof import('../data/hooks')>('../data/hooks');
    jest.mocked(hooks.useNameDetail).mockReturnValue(null);
    await renderUi(<NameDetailScreen slug="missing" />);
    expect(reportOncePerDay).not.toHaveBeenCalled();
    jest.mocked(hooks.useNameDetail).mockReturnValue(DETAIL);
  });
});
