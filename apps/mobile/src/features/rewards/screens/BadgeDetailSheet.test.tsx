import { act, fireEvent, waitFor, within } from '@testing-library/react-native';

import { i18n } from '@/core/i18n';
import { SheetHost } from '@/features/reader/components/SheetHost';

import { renderUi } from '../../../../jest/render-ui';
import * as hadith from '../hooks/useApprovedHadith';
import * as share from '../share';
import * as store from '../state/rewards-store';
import { fixtureBadge, fixtureView } from './__fixtures__/view-fixtures';

import { BadgeDetailSheet } from './BadgeDetailSheet';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

// The sheet slides in, so until its animation ends it is hidden to the query, as on a device.
const SHOWN = { includeHiddenElements: true } as const;

const TEXT = 'FIXTURE hadith text 1 — not a hadith';

describe('BadgeDetailSheet', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the medal line, the date earned, the next level and the approved hadith with its reference', async () => {
    const view = fixtureView(3, 1);
    view.badges = [fixtureBadge('juz.a', 'surah', 'earned', { hadith: { collection: 'muslim', number: 1830 } }), fixtureBadge('juz.b', 'surah', 'locked')];
    jest.spyOn(store, 'useRewards').mockReturnValue(view);
    jest.spyOn(hadith, 'useApprovedHadith').mockReturnValue({ collectionSlug: 'muslim', number: '1830', textAr: TEXT, bookTitleAr: 'كتاب الفضائل', collectionTitleAr: null });
    const screen = await renderUi(<BadgeDetailSheet id="juz.a" />);
    expect(screen.getByTestId('badge-detail-hero')).toBeTruthy();
    expect(screen.getByText(TEXT)).toBeTruthy();
    expect(screen.getByText('صحيح مسلم · ١٨٣٠')).toBeTruthy();
    expect(screen.queryByText('كتاب الفضائل · ١٨٣٠')).toBeNull();
    expect(screen.getByTestId('next-level-bar')).toBeTruthy();
  });

  it('shares an earned badge only', async () => {
    const view = fixtureView(2, 1);
    jest.spyOn(store, 'useRewards').mockReturnValue(view);
    jest.spyOn(hadith, 'useApprovedHadith').mockReturnValue(null);
    const shareSpy = jest.spyOn(share, 'shareBadge').mockImplementation(() => undefined);
    const screen = await renderUi(<BadgeDetailSheet id="surah.0" />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('badge-share'));
    });
    expect(shareSpy).toHaveBeenCalledTimes(1);
  });

  it('offers no share on a locked badge', async () => {
    jest.spyOn(store, 'useRewards').mockReturnValue(fixtureView(2, 0));
    jest.spyOn(hadith, 'useApprovedHadith').mockReturnValue(null);
    const screen = await renderUi(<BadgeDetailSheet id="surah.0" />);
    expect(screen.queryByTestId('badge-share')).toBeNull();
  });

  it('shows the title and the description of an unearned surah badge, with no share button', async () => {
    const view = fixtureView(3, 0);
    jest.spyOn(store, 'useRewards').mockReturnValue(view);
    jest.spyOn(hadith, 'useApprovedHadith').mockReturnValue(null);
    const screen = await renderUi(<BadgeDetailSheet id="surah.2" />);
    expect(screen.getByText('سورة FIXTURE name surah.2')).toBeTruthy();
    expect(screen.getByText(i18n.getFixedT('ar')('rewards.families.surah.description'))).toBeTruthy();
    expect(screen.queryByTestId('badge-share')).toBeNull();
  });

  it('shows only the book and the number, with no hadith text, when the collection is not installed', async () => {
    const view = fixtureView(1, 1);
    view.badges = [fixtureBadge('juz.a', 'surah', 'earned', { hadith: { collection: 'bukhari', number: 6405 } })];
    jest.spyOn(store, 'useRewards').mockReturnValue(view);
    jest.spyOn(hadith, 'useApprovedHadith').mockReturnValue({ collectionSlug: 'bukhari', number: '6405', textAr: null, bookTitleAr: null, collectionTitleAr: null });
    const screen = await renderUi(<BadgeDetailSheet id="juz.a" />);
    expect(screen.getByTestId('badge-hadith')).toBeTruthy();
    expect(screen.getByText('صحيح البخاري · ٦٤٠٥')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText('٠')).toBeNull();
  });

  it('shows no hadith card when the badge has no approved hadith', async () => {
    jest.spyOn(store, 'useRewards').mockReturnValue(fixtureView(1, 1));
    jest.spyOn(hadith, 'useApprovedHadith').mockReturnValue(null);
    const screen = await renderUi(<BadgeDetailSheet id="surah.0" />);
    expect(screen.queryByTestId('badge-hadith')).toBeNull();
  });

  it('sits still at half, keeps close in view, and slides away from it', async () => {
    const close = jest.fn();
    jest.spyOn(store, 'useRewards').mockReturnValue(fixtureView(1, 0));
    jest.spyOn(hadith, 'useApprovedHadith').mockReturnValue(null);
    const screen = await renderUi(
      <SheetHost onClosed={close} testID="host">
        <BadgeDetailSheet id="surah.0" />
      </SheetHost>,
    );
    // At half the swipe moves the sheet, not the content.
    expect(screen.getByTestId('badge-detail-body', SHOWN).props.scrollEnabled).toBe(false);
    expect(within(screen.getByTestId('badge-detail-footer', SHOWN)).getByTestId('badge-close', SHOWN)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('badge-close', SHOWN));
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  });
});
