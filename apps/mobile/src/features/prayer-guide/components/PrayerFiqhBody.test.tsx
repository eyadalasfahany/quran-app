import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PrayerFiqhBody } from './PrayerFiqhBody';

describe('PrayerFiqhBody', () => {
  it.each(locales)('renders paragraphs, numbered rows and examples (%s)', async (locale) => {
    await renderUi(
      <PrayerFiqhBody body={'FIXTURE intro\n١. FIXTURE one\n٢. FIXTURE two\nمثال: FIXTURE example'} testID="body" />,
      { locale },
    );
    expect(screen.getByText('FIXTURE intro')).toBeOnTheScreen();
    expect(screen.getByTestId('body-list-1')).toBeOnTheScreen();
    expect(screen.getByLabelText('١. FIXTURE one')).toBeOnTheScreen();
    expect(screen.getByLabelText('٢. FIXTURE two')).toBeOnTheScreen();
    expect(screen.getByText('١')).toBeOnTheScreen();
    expect(screen.getByTestId('body-example-2')).toHaveTextContent('مثال: FIXTURE example');
  });

  it('renders a body with no markers as one paragraph and no list or example', async () => {
    await renderUi(<PrayerFiqhBody body="FIXTURE plain only" testID="body" />, { locale: 'ar' });
    expect(screen.getByText('FIXTURE plain only')).toBeOnTheScreen();
    expect(screen.queryByTestId('body-list-0')).toBeNull();
    expect(screen.queryByTestId('body-example-0')).toBeNull();
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerFiqhBody.tsx')).toEqual([]);
  });
});
