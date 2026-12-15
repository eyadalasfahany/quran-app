import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { AyahOfTheDayButton } from './AyahOfTheDayButton';

const icon = { ios: 'bookmark', android: 'bookmark' } as const;

describe('AyahOfTheDayButton', () => {
  it('renders a button labelled for screen readers', async () => {
    const view = await renderUi(<AyahOfTheDayButton icon={icon} label="حفظ الآية" onPress={() => undefined} />);

    expect(view.getByRole('button', { name: 'حفظ الآية' })).toBeOnTheScreen();
  });

  it('reports its selected state', async () => {
    const view = await renderUi(<AyahOfTheDayButton icon={icon} label="حفظ الآية" onPress={() => undefined} selected />);

    expect(view.getByRole('button', { name: 'حفظ الآية' })).toBeSelected();
  });

  it('is not selected by default', async () => {
    const view = await renderUi(<AyahOfTheDayButton icon={icon} label="حفظ الآية" onPress={() => undefined} />);

    expect(view.getByRole('button', { name: 'حفظ الآية' })).not.toBeSelected();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<AyahOfTheDayButton icon={icon} label="حفظ الآية" onPress={onPress} testID="btn" />);

    await fireEvent.press(view.getByTestId('btn'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reads in English', async () => {
    const view = await renderUi(<AyahOfTheDayButton icon={icon} label="Save ayah" onPress={() => undefined} />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Save ayah' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/AyahOfTheDayButton.tsx')).toEqual([]);
  });
});
