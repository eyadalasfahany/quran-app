import { fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { MosquesNearestCard } from './MosquesNearestCard';

const mosque = { distanceM: 107, id: '1', lat: 30.059, lng: 31.492, name: 'مسجد بلال بن رباح' };

describe('MosquesNearestCard', () => {
  it.each(locales)('names the nearest mosque and the count in %s', async (locale) => {
    await renderUi(<MosquesNearestCard count={8} mosque={mosque} onCountPress={jest.fn()} onPress={jest.fn()} />, { locale });

    expect(screen.getByText('مسجد بلال بن رباح')).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? 'الأقرب · ١٠٧ م' : 'Nearest · 107 m')).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? '٨ مساجد قريبة' : '8 nearby mosques')).toBeOnTheScreen();
  });

  it.each([
    ['ar', 1, 'مسجد واحد قريب'],
    ['ar', 2, 'مسجدان قريبان'],
    ['ar', 11, '١١ مسجدًا قريبًا'],
    ['en', 1, '1 nearby mosque'],
  ] as const)('counts in the right form: %s %i', async (locale, count, label) => {
    await renderUi(<MosquesNearestCard count={count} mosque={mosque} onCountPress={jest.fn()} onPress={jest.fn()} />, { locale });
    expect(screen.getByText(label)).toBeOnTheScreen();
    expect(screen.getByTestId('mosques-nearest-count')).toHaveStyle({ minHeight: 44 });
  });

  it('credits the data on the card', async () => {
    await renderUi(
      <MosquesNearestCard attribution="© OpenStreetMap contributors" count={8} mosque={mosque} onCountPress={jest.fn()} onPress={jest.fn()} />,
    );
    expect(screen.getByText('© OpenStreetMap contributors')).toBeOnTheScreen();
  });

  it('is a centred card on an iPad, no wider than a sheet', async () => {
    await renderUi(<MosquesNearestCard count={8} mosque={mosque} onCountPress={jest.fn()} onPress={jest.fn()} />);
    expect(screen.getByTestId('mosques-nearest-column').props.style).toMatchObject({ alignSelf: 'center', maxWidth: 560 });
  });

  it('opens the mosque from the name and the list from the count', async () => {
    const onPress = jest.fn();
    const onCountPress = jest.fn();
    await renderUi(<MosquesNearestCard count={8} mosque={mosque} onCountPress={onCountPress} onPress={onPress} />);

    await fireEvent.press(screen.getByTestId('mosques-nearest'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onCountPress).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('mosques-nearest-count'));
    expect(onCountPress).toHaveBeenCalledTimes(1);
  });
});
