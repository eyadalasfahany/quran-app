import { fireEvent } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { ContinueReadingCard } from './ContinueReadingCard';

const props = { ayah: 255, juz: 3, onPress: () => undefined, page: 42, surahName: 'البقرة' };

describe('ContinueReadingCard', () => {
  it('shows the eyebrow, the surah, the place and a continue pill', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} />);

    expect(view.getByText('تابع القراءة')).toBeOnTheScreen();
    expect(view.getByTestId('home-continue-reading-title')).toHaveTextContent('سورة البقرة');
    expect(view.getByText('الآية ٢٥٥ · صفحة ٤٢ · الجزء ٣')).toBeOnTheScreen();
    expect(view.getByText('متابعة القراءة', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('names the surah on the page art in the hero gold, centred on its band at a fixed size', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} />);
    const labels = view.getAllByText('سورة البقرة', { includeHiddenElements: true });
    const art = labels.find((label) => flatStyle(label.props.style).position === 'absolute');

    expect(flatStyle(art?.props.style)).toMatchObject({ color: themes.light.colors.heroAccent, fontSize: 8, top: 15 });
    expect(art?.props.maxFontSizeMultiplier).toBe(1);
  });

  it('shows the stored ayah text and the page number on the page art, hidden from screen readers', async () => {
    const text = 'ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ';
    const view = await renderUi(<ContinueReadingCard {...props} text={text} />);

    expect(view.getByText(text, { includeHiddenElements: true })).toBeTruthy();
    expect(view.queryByText(text)).toBeNull();
    expect(view.getByText('٤٢', { includeHiddenElements: true })).toBeTruthy();
  });

  it('reads as a button labelled with its title and place', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} />);

    expect(view.getByRole('button', { name: /تابع القراءة.*البقرة.*الآية ٢٥٥/ })).toBeOnTheScreen();
  });

  it('has exactly one button, the card; the pill is visual only', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} />);

    expect(view.getAllByRole('button')).toHaveLength(1);
    expect(view.queryByRole('button', { name: 'متابعة القراءة' })).toBeNull();
  });

  it('opens the reader from the card', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<ContinueReadingCard {...props} onPress={onPress} testID="card" />);

    await fireEvent.press(view.getByTestId('card'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps one button, the card, when no streak chip is given', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} />);

    expect(view.getAllByRole('button')).toHaveLength(1);
  });

  describe('with a streak chip', () => {
    const chipPress = jest.fn();
    const chip = (
      <Pressable accessibilityLabel="مواظبة القراءة: ١٤ يومًا" accessibilityRole="link" onPress={chipPress} testID="chip-under-test">
        <Text>١٤ يومًا</Text>
      </Pressable>
    );

    it('makes the card and the chip two buttons, each with its own label', async () => {
      const view = await renderUi(<ContinueReadingCard {...props} streak={chip} />);

      expect(view.getAllByRole('button')).toHaveLength(1);
      expect(view.getByRole('link', { name: 'مواظبة القراءة: ١٤ يومًا' })).toBeOnTheScreen();
      expect(view.getByRole('button', { name: /تابع القراءة.*البقرة.*الآية ٢٥٥/ })).toBeOnTheScreen();
    });

    it('opens the reader from the card, and the chip stays its own control', async () => {
      const onPress = jest.fn();
      const view = await renderUi(<ContinueReadingCard {...props} onPress={onPress} streak={chip} testID="card" />);

      await fireEvent.press(view.getByTestId('card'));
      expect(onPress).toHaveBeenCalledTimes(1);
      await fireEvent.press(view.getByTestId('chip-under-test'));
      expect(chipPress).toHaveBeenCalledTimes(1);
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('hides the card text from screen readers, so only the two controls are read', async () => {
      const view = await renderUi(<ContinueReadingCard {...props} streak={chip} />);

      expect(view.queryByText('تابع القراءة')).toBeNull();
      expect(view.queryByText('سورة البقرة')).toBeNull();
      expect(view.getByText('تابع القراءة', { includeHiddenElements: true })).toBeTruthy();
    });

    it('keeps the title, the place and the page number on the card', async () => {
      const view = await renderUi(<ContinueReadingCard {...props} streak={chip} testID="card" />);

      expect(view.getByTestId('card-title', { includeHiddenElements: true })).toHaveTextContent('سورة البقرة');
      expect(view.getByText('الآية ٢٥٥ · صفحة ٤٢ · الجزء ٣', { includeHiddenElements: true })).toBeTruthy();
    });
  });

  it('has no progress bar, since the card receives no khatma progress', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} testID="card" />);

    expect(view.queryByTestId('card-progress')).toBeNull();
  });

  it('reads in English', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} />, { locale: 'en' });

    expect(await view.findAllByText('Continue reading', { includeHiddenElements: true })).toHaveLength(2);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/ContinueReadingCard.tsx')).toEqual([]);
  });
});
