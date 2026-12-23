import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { ContinueAzkarHomeCard } from './ContinueAzkarHomeCard';

const resume = { caption: 'تابع الأذكار', preview: '٢ من ٣', progress: 0.5, title: 'أذكار الصباح' };

describe('ContinueAzkarHomeCard', () => {
  it('shows the caption, the title, the count and a progress bar', async () => {
    const view = await renderUi(<ContinueAzkarHomeCard onPress={() => undefined} resume={resume} testID="card" />);

    expect(view.getByText('تابع الأذكار')).toBeOnTheScreen();
    expect(view.getByText('أذكار الصباح')).toBeOnTheScreen();
    expect(view.getByText('٢ من ٣')).toBeOnTheScreen();
    expect(view.getByTestId('card-progress').props.accessibilityRole).toBe('progressbar');
    expect(flatStyle(view.getByTestId('card-progress-fill').props.style)).toMatchObject({ width: '50%' });
  });

  it('resumes Azkar when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<ContinueAzkarHomeCard onPress={onPress} resume={resume} />);

    fireEvent.press(view.getByRole('button', { name: 'تابع الأذكار، أذكار الصباح، ٢ من ٣' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws nothing without a resume', async () => {
    const view = await renderUi(<ContinueAzkarHomeCard onPress={() => undefined} resume={null} testID="card" />);

    expect(view.queryByTestId('card')).toBeNull();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/ContinueAzkarHomeCard.tsx')).toEqual([]);
  });
});
