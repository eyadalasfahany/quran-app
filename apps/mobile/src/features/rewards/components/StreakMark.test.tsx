import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import type { DayState } from '../data/streak';

import { StreakMark } from './StreakMark';

const states: DayState[] = ['read', 'makeup', 'paused', 'missed', 'today', 'none'];

describe('StreakMark', () => {
  it.each(states)('draws %s as a round mark of the given size', async (state) => {
    const screen = await renderUi(<StreakMark size={12} state={state} testID="mark" />);
    const style = flatStyle(screen.getByTestId('mark').props.style);
    expect(style.width).toBe(12);
    expect(style.height).toBe(12);
    expect(style.borderRadius).toBe(6);
  });

  it('draws a paused day as a dashed ring, so it never looks like a read day', async () => {
    const screen = await renderUi(<StreakMark state="paused" testID="mark" />);
    expect(flatStyle(screen.getByTestId('mark').props.style).borderStyle).toBe('dashed');
  });

  it('uses the brand colour for a read day', async () => {
    const screen = await renderUi(<StreakMark state="read" testID="mark" />);
    expect(flatStyle(screen.getByTestId('mark').props.style).backgroundColor).toBe(themes.light.colors.brand);
  });

  it('is decorative: the caller labels the day', async () => {
    const screen = await renderUi(<StreakMark state="read" testID="mark" />, { locale: 'en' });
    expect(screen.getByTestId('mark').props.accessible).toBe(false);
  });
});
