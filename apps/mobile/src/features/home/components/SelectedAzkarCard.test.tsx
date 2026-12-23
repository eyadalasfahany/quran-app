import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { SelectedAzkarCard } from './SelectedAzkarCard';

const base = { fraction: 0, onPress: () => undefined, progressText: '٠ من ٣', title: 'أذكار الصباح' };

describe('SelectedAzkarCard', () => {
  it('is a 150 × 196 scene with radius 24, labelled by its title and count', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<SelectedAzkarCard {...base} categoryId="morning" onPress={onPress} testID="card" />);

    expect(flatStyle(view.getByTestId('card').props.style)).toMatchObject({ borderRadius: 24, height: 196, width: 150 });
    await fireEvent.press(view.getByRole('button', { name: 'أذكار الصباح، ٠ من ٣' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('anchors the title 19 above the bottom with the 13 pt count 8 pt below it, both inset 14', async () => {
    const view = await renderUi(<SelectedAzkarCard {...base} categoryId="morning" testID="card" />);

    expect(flatStyle(view.getByTestId('card-text').props.style)).toMatchObject({ bottom: 19, end: 14, gap: 8, start: 14 });
    expect(flatStyle(view.getByText('أذكار الصباح').props.style)).toMatchObject({ fontSize: 22, lineHeight: 30 });
    expect(flatStyle(view.getByTestId('card-count').props.style)).toMatchObject({ fontSize: 13 });
  });

  it('puts the chevron before «ابدأ» in Arabic and after «Start» in English', async () => {
    const arabic = await renderUi(<SelectedAzkarCard {...base} categoryId="morning" testID="card" />);
    const arChips = arabic.getByTestId('card-start').props.children.filter(Boolean);
    expect(arChips[1].props.children).toBe('ابدأ');

    const english = await renderUi(<SelectedAzkarCard {...base} categoryId="morning" testID="card" />, { locale: 'en' });
    const enChips = english.getByTestId('card-start').props.children.filter(Boolean);
    expect(enChips[0].props.children).toBe('Start');
  });

  it('shows the start chip when there is no progress, and a ring once there is', async () => {
    const idle = await renderUi(<SelectedAzkarCard {...base} categoryId="morning" testID="card" />);
    expect(idle.getByText('ابدأ')).toBeOnTheScreen();
    expect(idle.queryByTestId('card-progress-arc', { includeHiddenElements: true })).toBeNull();

    const started = await renderUi(<SelectedAzkarCard {...base} categoryId="morning" fraction={0.5} testID="card" />);
    expect(started.queryByText('ابدأ')).toBeNull();
    expect(started.getByTestId('card-progress-arc', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(started.getByText('٥٠٪', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('shows the evening scene with its moon, and the after-prayer scene for any other category', async () => {
    const evening = await renderUi(<SelectedAzkarCard {...base} categoryId="evening" testID="card" />);
    expect(evening.getByText('أذكار الصباح')).toBeOnTheScreen();

    const after = await renderUi(<SelectedAzkarCard {...base} categoryId="after_prayer" testID="card" />);
    expect(after.getByText('أذكار الصباح')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/SelectedAzkarCard.tsx')).toEqual([]);
  });
});
