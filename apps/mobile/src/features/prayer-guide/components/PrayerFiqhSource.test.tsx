import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PrayerFiqhSource } from './PrayerFiqhSource';

describe('PrayerFiqhSource', () => {
  it('names only Dr Saad al-Khathlan in Arabic', async () => {
    await renderUi(<PrayerFiqhSource testID="source" />, { locale: 'ar' });
    expect(screen.getByTestId('source')).toHaveTextContent('المصدر: محاضرات فقه الصلاة / د سعد الخثلان');
  });

  it('names only Dr Saad al-Khathlan in English', async () => {
    await renderUi(<PrayerFiqhSource testID="source" />, { locale: 'en' });
    expect(screen.getByTestId('source')).toHaveTextContent('Source: Fiqh of Prayer lectures, Dr Saad al-Khathlan');
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerFiqhSource.tsx')).toEqual([]);
  });
});
