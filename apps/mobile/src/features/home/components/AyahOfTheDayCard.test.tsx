import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { AyahOfTheDayCard } from './AyahOfTheDayCard';

// A placeholder verse text: the card must render it as given, byte for byte.
const text = 'نص تجريبي ١ — ليس قرآنًا';
const props = { ayahNumber: 28, onOpen: () => undefined, surahName: 'الرعد', text, verseKey: '13:28' };

describe('AyahOfTheDayCard', () => {
  it('shows the title chip, the surah and ayah number in locale digits, and the text as given', async () => {
    const view = await renderUi(<AyahOfTheDayCard {...props} />);

    expect(view.getByText('آية اليوم')).toBeOnTheScreen();
    expect(view.getByText('الرعد · ٢٨')).toBeOnTheScreen();
    // The stored text sits whole between the ornate brackets, and the spoken label is the ayah alone.
    expect(view.getByText(`﴿ ${text} ﴾`)).toBeOnTheScreen();
    expect(view.getByLabelText(text)).toBeOnTheScreen();
  });

  it('is a labelled group with the title, surah and ayah', async () => {
    const view = await renderUi(<AyahOfTheDayCard {...props} />);

    expect(view.getByLabelText('آية اليوم، الرعد، ٢٨')).toBeOnTheScreen();
  });

  it('opens the mushaf from the open button', async () => {
    const onOpen = jest.fn();
    const view = await renderUi(<AyahOfTheDayCard {...props} onOpen={onOpen} />);

    await fireEvent.press(view.getByRole('button', { name: 'افتح في المصحف' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('shows the save button only when onSave is given', async () => {
    const view = await renderUi(<AyahOfTheDayCard {...props} />);
    expect(view.queryByRole('button', { name: 'حفظ الآية' })).toBeNull();
  });

  it('calls onSave and reports the saved state', async () => {
    const onSave = jest.fn();
    const view = await renderUi(<AyahOfTheDayCard {...props} onSave={onSave} saved />);

    const save = view.getByRole('button', { name: 'حفظ الآية' });
    expect(save).toBeSelected();
    await fireEvent.press(save);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('reads in English with English digits', async () => {
    const view = await renderUi(<AyahOfTheDayCard {...props} onSave={() => undefined} surahName="Ar-Ra'd" />, { locale: 'en' });

    expect(view.getByText('Ayah of the day')).toBeOnTheScreen();
    expect(view.getByText("Ar-Ra'd · 28")).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Open in the mushaf' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Save ayah' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/AyahOfTheDayCard.tsx')).toEqual([]);
  });
});
