import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { SheetContext, type SheetContextValue } from './sheet-context';
import { SheetGrabberButton } from './SheetGrabberButton';

const BAR = { width: 36 };

describe('SheetGrabberButton', () => {
  it.each(locales)('expands and collapses its sheet for a screen reader, and says so (%s)', async (locale) => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const sheet = { collapse: jest.fn(), expand: jest.fn() } as unknown as SheetContextValue;
    await renderUi(
      <SheetContext.Provider value={sheet}>
        <SheetGrabberButton barStyle={BAR} style={{}} testID="g" />
      </SheetContext.Provider>,
      { locale },
    );
    const grabber = screen.getByRole('button');
    expect(grabber.props.accessibilityLabel).toBeTruthy();
    await act(async () => {
      fireEvent(grabber, 'accessibilityAction', { nativeEvent: { actionName: 'expand' } });
      fireEvent(grabber, 'accessibilityAction', { nativeEvent: { actionName: 'collapse' } });
    });
    expect(sheet.expand).toHaveBeenCalledTimes(1);
    expect(sheet.collapse).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledTimes(2);
    announce.mockRestore();
  });

  it('is decoration outside a sheet', async () => {
    await renderUi(<SheetGrabberButton barStyle={BAR} style={{}} testID="g" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(rawColorLiteralsInFeature('src/features/reader/components/SheetGrabberButton.tsx')).toEqual([]);
  });
});
