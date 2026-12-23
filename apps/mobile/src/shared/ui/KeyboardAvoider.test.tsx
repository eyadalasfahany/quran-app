import { Platform, StyleSheet, Text } from 'react-native';

import { useKeyboardCover } from '@/core/layout/useKeyboardCover';

import { renderUi } from '../../../jest/render-ui';

import { KeyboardAvoider } from './KeyboardAvoider';

const mockKeyboardAvoiding = jest.fn();
jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: (props: object) => {
      mockKeyboardAvoiding(props);
      return createElement(View, props);
    },
  };
});
jest.mock('@/core/layout/useKeyboardCover', () => ({ useKeyboardCover: jest.fn(() => ({ covered: 0, measure: jest.fn() })) }));

describe('KeyboardAvoider', () => {
  let platform: { restore: () => void } | undefined;
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => platform?.restore());

  const ui = (ios?: 'padding' | 'none') => (
    <KeyboardAvoider ios={ios} style={{ flex: 1 }} testID="avoider">
      <Text>field</Text>
    </KeyboardAvoider>
  );

  it('pads by what the keyboard covers on Android, and draws its children', async () => {
    platform = jest.replaceProperty(Platform, 'OS', 'android');
    jest.mocked(useKeyboardCover).mockReturnValue({ covered: 300, measure: jest.fn() });
    const view = await renderUi(ui());
    expect(StyleSheet.flatten(view.getByTestId('avoider').props.style)).toMatchObject({ flex: 1, paddingBottom: 300 });
    expect(view.getByText('field')).toBeOnTheScreen();
    expect(mockKeyboardAvoiding).not.toHaveBeenCalled();
  });

  it('adds no padding on Android while nothing is covered', async () => {
    platform = jest.replaceProperty(Platform, 'OS', 'android');
    jest.mocked(useKeyboardCover).mockReturnValue({ covered: 0, measure: jest.fn() });
    const view = await renderUi(ui());
    expect(StyleSheet.flatten(view.getByTestId('avoider').props.style).paddingBottom).toBeUndefined();
  });

  it('pads with the keyboard on iOS, unless the content insets itself', async () => {
    platform = jest.replaceProperty(Platform, 'OS', 'ios');
    await renderUi(ui());
    expect(mockKeyboardAvoiding).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'padding' }));

    mockKeyboardAvoiding.mockClear();
    const view = await renderUi(ui('none'));
    expect(mockKeyboardAvoiding).not.toHaveBeenCalled();
    expect(view.getByTestId('avoider')).toBeOnTheScreen();
  });
});
