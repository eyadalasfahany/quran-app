import { fireEvent, waitFor } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import type { KhatmaPlan } from '../data/model';
import type { KhatmaMarkOption } from '../mark-target';

import { KhatmaMarkSheet } from './KhatmaMarkSheet';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

function plan(id: string, type: KhatmaPlan['type'], name: string | null): KhatmaPlan {
  return {
    clientUpdatedAt: 1,
    completedAt: null,
    durationDays: 30,
    endVerseId: 6236,
    id,
    name,
    startDate: '2026-12-01',
    startVerseId: 1,
    status: 'active',
    type,
  };
}

const options: KhatmaMarkOption[] = [
  { markerVerseId: null, plan: plan('a', 'tilawah', 'Daily') },
  { markerVerseId: 2, plan: plan('b', 'review', 'Review') },
];

describe('KhatmaMarkSheet', () => {
  it.each(locales)('lists one button per khatma and a cancel button (%s)', async (locale) => {
    const view = await renderUi(
      <KhatmaMarkSheet onClose={() => undefined} onPick={() => undefined} options={options} verseId={2} />,
      { locale },
    );

    expect(view.getByRole('header', { name: locale === 'ar' ? 'لأي ختمة هذا الموضع؟' : 'Which khatma is this for?' })).toBeOnTheScreen();
    expect(view.getByText('Daily')).toBeOnTheScreen();
    expect(view.getByText('Review')).toBeOnTheScreen();
    expect(view.getByTestId('khatma-mark-sheet-cancel')).toBeOnTheScreen();
  });

  it('picks the khatma whose row was pressed, with the khatma as argument', async () => {
    const onPick = jest.fn();
    const view = await renderUi(
      <KhatmaMarkSheet onClose={() => undefined} onPick={onPick} options={options} verseId={2} />,
      { locale: 'en' },
    );

    fireEvent.press(view.getByTestId('khatma-mark-sheet-row-b'));

    await waitFor(() => expect(onPick).toHaveBeenCalledTimes(1));
    expect(onPick).toHaveBeenCalledWith(options[1]?.plan);
  });

  it.each(['khatma-mark-sheet-cancel', 'sheet-backdrop'])('slides away from %s, and marks nothing', async (control) => {
    const onClose = jest.fn();
    const onPick = jest.fn();
    const view = await renderUi(
      <KhatmaMarkSheet onClose={onClose} onPick={onPick} options={options} verseId={2} />,
      { locale: 'en' },
    );

    // The card is an accessibility modal, so RNTL hides the scrim beside it unless asked.
    fireEvent.press(view.getByTestId(control, { includeHiddenElements: true }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onPick).not.toHaveBeenCalled();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaMarkSheet.tsx')).toEqual([]);
  });
});
