import { Text } from 'react-native';

import { renderUi } from '../../../jest/render-ui';

import { KeyboardAwareScrollView } from './KeyboardAwareScrollView';

describe('KeyboardAwareScrollView', () => {
  it('renders its children inside a scroll view with the keyboard props set', async () => {
    const view = await renderUi(
      <KeyboardAwareScrollView testID="scroll">
        <Text>child</Text>
      </KeyboardAwareScrollView>,
    );
    const scroll = view.getByTestId('scroll');

    expect(view.getByText('child')).toBeTruthy();
    expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(true);
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('interactive');
  });

  it('lets a passed prop override a default', async () => {
    const view = await renderUi(<KeyboardAwareScrollView keyboardDismissMode="on-drag" testID="scroll" />);

    expect(view.getByTestId('scroll').props.keyboardDismissMode).toBe('on-drag');
  });
});
