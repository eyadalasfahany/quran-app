import { act, fireEvent } from '@testing-library/react-native';
import { I18nManager, ScrollView } from 'react-native';

import { renderUi } from '../../../jest/render-ui';
import { rtlStartOffset, useStartAlignedScroll } from './useStartAlignedScroll';

function Row() {
  const startAligned = useStartAlignedScroll();
  return <ScrollView horizontal testID="row" {...startAligned} />;
}

describe('useStartAlignedScroll', () => {
  const wasRtl = I18nManager.isRTL;
  afterEach(() => {
    I18nManager.isRTL = wasRtl;
  });

  it('scrolls an overflowing right-to-left iOS track to its far end, where the first item is', () => {
    expect(rtlStartOffset(500, 390, true, 'ios')).toBe(110);
  });

  it.each([
    [500, 390, false, 'ios'],
    [500, 390, true, 'android'],
    [300, 390, true, 'ios'],
  ] as const)('leaves a track alone that already starts at its first item (%s, %s, %s, %s)', (content, viewport, rtl, os) => {
    expect(rtlStartOffset(content, viewport, rtl, os)).toBeNull();
  });

  it('takes layout and content sizes in any order without failing', async () => {
    I18nManager.isRTL = true;
    const view = await renderUi(<Row />);
    await act(async () => {
      fireEvent(view.getByTestId('row'), 'contentSizeChange', 500, 44);
      fireEvent(view.getByTestId('row'), 'layout', { nativeEvent: { layout: { width: 390 } } });
    });
    expect(view.getByTestId('row')).toBeOnTheScreen();
  });
});
