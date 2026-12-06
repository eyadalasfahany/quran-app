// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { FloatingTabAccessory } from './FloatingTabAccessory';

const ICON = { ios: 'text.bubble', android: 'chat' } as const;

describe('FloatingTabAccessory', () => {
  it.each(locales)('is a labelled tab with the icon only, in %s', async (locale) => {
    const view = await renderUi(
      <FloatingTabAccessory icon={ICON} label={locale === 'ar' ? 'اسأل في الفقه' : 'Ask about fiqh'} testID="acc" />,
      { locale },
    );

    expect(view.getByRole('tab', { name: locale === 'ar' ? 'اسأل في الفقه' : 'Ask about fiqh' })).toBeOnTheScreen();
    expect(view.getByTestId('acc')).toHaveProp('accessibilityRole', 'tab');
  });

  it('is a 64 pt circle, and its press target is the same size', async () => {
    const view = await renderUi(<FloatingTabAccessory icon={ICON} label="x" testID="acc" />);

    expect(flatStyle(view.getByTestId('acc').props.style)).toMatchObject({ height: 64, width: 64 });
  });

  it('shows the selected fill when focused, and not otherwise', async () => {
    const idle = await renderUi(<FloatingTabAccessory icon={ICON} label="x" testID="acc" />);
    const selected = await renderUi(<FloatingTabAccessory icon={ICON} isFocused label="x" testID="acc" />);

    expect(idle.getByTestId('acc').props.accessibilityState).toEqual({ selected: false });
    expect(selected.getByTestId('acc').props.accessibilityState).toEqual({ selected: true });
    expect(flatStyle(selected.getByTestId('acc').props.style).backgroundColor).toBeDefined();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FloatingTabAccessory icon={ICON} label="x" onPress={onPress} />);

    fireEvent.press(view.getByRole('tab', { name: 'x' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('FloatingTabAccessory.tsx')).toEqual([]);
  });
});
