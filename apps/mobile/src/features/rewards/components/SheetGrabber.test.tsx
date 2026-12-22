import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { SheetGrabber } from './SheetGrabber';

describe('SheetGrabber', () => {
  it('draws a 36 by 5 pt bar in the stroke colour, centred', async () => {
    const screen = await renderUi(<SheetGrabber testID="grabber" />);
    const style = flatStyle(screen.getByTestId('grabber').props.style);
    expect(style.width).toBe(36);
    expect(style.height).toBe(5);
    expect(style.borderRadius).toBe(3);
    expect(style.alignSelf).toBe('center');
    expect(style.backgroundColor).toBe(themes.light.colors.cardStroke);
  });

  it('is decorative, so it is not announced', async () => {
    const screen = await renderUi(<SheetGrabber testID="grabber" />);
    expect(screen.getByTestId('grabber').props.accessible).toBe(false);
  });
});
