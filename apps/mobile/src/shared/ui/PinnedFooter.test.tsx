import { fireEvent } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { PinnedFooter } from './PinnedFooter';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0, top: 0 }),
}));

describe('PinnedFooter', () => {
  it.each(locales)('keeps its buttons pressable under %s', async (locale) => {
    const onPress = jest.fn();
    const view = await renderUi(
      <PinnedFooter>
        <Pressable accessibilityRole="button" onPress={onPress}>
          <Text>Go</Text>
        </Pressable>
      </PinnedFooter>,
      { locale },
    );

    await fireEvent.press(view.getByRole('button', { name: 'Go' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(['light', 'dark'] as const)('fades the list above it and takes no touches there in the %s theme', async (theme) => {
    const view = await renderUi(<PinnedFooter>{null}</PinnedFooter>, { theme });
    const fade = view.getByTestId('pinned-footer-fade');
    const style = flatStyle(fade.props.style);

    expect(fade.props.pointerEvents).toBe('none');
    expect(style.position).toBe('absolute');
    expect(style.top).toBe(-(style.height as number));
  });

  it('clears the home indicator', async () => {
    const view = await renderUi(<PinnedFooter>{null}</PinnedFooter>);

    expect(flatStyle(view.getByTestId('pinned-footer').props.style).paddingBottom).toBeGreaterThan(34);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('PinnedFooter.tsx')).toEqual([]);
  });
});
