import { fireEvent, waitFor } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { RewardsIntroDialog } from './RewardsIntroDialog';

// The safe-area insets come from the provider; the sheet reads them for its bottom padding.
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0, top: 47 }) };
});

jest.mock('expo-file-system', () => jest.requireActual<typeof import('@/core/cache/cache-fake-file-system')>('@/core/cache/cache-fake-file-system'));

const SHOWN = { includeHiddenElements: true } as const;

function props(overrides: Partial<Parameters<typeof RewardsIntroDialog>[0]> = {}) {
  return { visible: true, onClose: jest.fn(), onOpenRewards: jest.fn(), ...overrides };
}

describe('RewardsIntroDialog', () => {
  it('names the feature in its title, with one line of purpose', async () => {
    const view = await renderUi(<RewardsIntroDialog {...props()} />);

    expect(view.getByRole('header', { name: 'الأوسمة والمواظبة' })).toBeOnTheScreen();
    expect(view.getByText('علامات على ما واظبت عليه، لك وحدك. أخلص النية لله.')).toBeOnTheScreen();
  });

  it('shows the three points: one page a day, a missed day, and the badges', async () => {
    const view = await renderUi(<RewardsIntroDialog {...props()} testID="intro" />);

    expect(view.getByLabelText('صفحة واحدة كل يوم، تنتقل إلى صفحة أخرى فتُحسب التي قرأتها، وتكبر مواظبتك.')).toBeOnTheScreen();
    expect(view.getByLabelText('فاتك يوم؟، اقرأ قبل الظهر يُحفظ لك، ولك عذر إن مرضت أو سافرت.')).toBeOnTheScreen();
    expect(view.getByTestId('intro-point-badges', SHOWN)).toBeTruthy();
  });

  it('closes with «حسنًا»', async () => {
    const onClose = jest.fn();
    const view = await renderUi(<RewardsIntroDialog {...props({ onClose })} testID="intro" />);

    fireEvent.press(view.getByRole('button', { name: 'حسنًا' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with the back gesture, as «حسنًا» does', async () => {
    const onClose = jest.fn();
    const view = await renderUi(<RewardsIntroDialog {...props({ onClose })} testID="intro" />);

    fireEvent(view.getByTestId('intro-modal'), 'requestClose');

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('opens the rewards screen from «عرض الأوسمة»', async () => {
    const onOpenRewards = jest.fn();
    const view = await renderUi(<RewardsIntroDialog {...props({ onOpenRewards })} testID="intro" />);

    fireEvent.press(view.getByRole('link', { name: 'عرض الأوسمة' }));

    expect(onOpenRewards).toHaveBeenCalledTimes(1);
  });

  it('draws nothing while hidden', async () => {
    const view = await renderUi(<RewardsIntroDialog {...props({ visible: false })} />);

    expect(view.queryByRole('header', { name: 'الأوسمة والمواظبة' })).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<RewardsIntroDialog {...props()} testID="intro" />, { locale });

    expect(view.getByRole('button', { name: locale === 'ar' ? 'حسنًا' : 'OK' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/RewardsIntroDialog.tsx')).toEqual([]);
  });
});
