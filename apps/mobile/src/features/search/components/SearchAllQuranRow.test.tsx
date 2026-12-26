import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { SearchAllQuranRow } from './SearchAllQuranRow';

const chapter = { id: 2, nameArabic: 'البقرة', nameSimple: 'Al-Baqarah', revelationPlace: 'madinah', versesCount: 286, pageStart: 2, pageEnd: 49, translatedName: 'The Cow', bismillahPre: true } as never;

const word = (text: string, position = 1) => ({ id: position, textUthmani: text, position, verseKey: '2:255', lineNumber: 1, charType: 'word' } as never);

describe('SearchAllQuranRow', () => {
  it('is one button labelled with its verse reference', async () => {
    const onPress = jest.fn();
    const view = await renderUi(
      <SearchAllQuranRow ayah={255} chapter={chapter} highlightedPositions={[0]} onPress={onPress} testID="quran" words={[word('ٱللَّهُ'), word('لَا')]} />,
    );

    fireEvent.press(view.getByRole('button', { name: /البقرة/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws the words of the window as stored, with «…» where the window is cut', async () => {
    const words = Array.from({ length: 20 }, (_, index) => word(`كلمة${index}`, index + 1));
    const view = await renderUi(
      <SearchAllQuranRow ayah={1} chapter={chapter} highlightedPositions={[7]} onPress={jest.fn()} testID="quran" words={words} />,
    );

    // Twenty words with the match at the 7th: the window is cut before and after.
    expect(view.getAllByText('…')).toHaveLength(2);
  });
});
