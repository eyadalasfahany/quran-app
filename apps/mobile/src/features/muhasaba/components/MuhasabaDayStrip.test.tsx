import { fireEvent } from '@testing-library/react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { buildDay } from '../data/day';
import { weekKeys } from '../data/day-key';
import { DEFAULT_MUHASABA_SETTINGS } from '../data/settings';
import { MuhasabaDayStrip } from './MuhasabaDayStrip';

const days = weekKeys('2026-12-19').map((date) =>
  buildDay({ date, settings: DEFAULT_MUHASABA_SETTINGS, hijri: null, marks: new Map([['night-prayer', true]]), known: new Set() }),
);

describe('MuhasabaDayStrip', () => {
  it('runs from Saturday to Friday, opens a day, and keeps the days to come shut', async () => {
    const onSelect = jest.fn();
    const view = await renderUi(<MuhasabaDayStrip days={days} onSelect={onSelect} selected="2026-12-22" today="2026-12-22" />);
    const tabs = view.getAllByRole('tab');
    expect(tabs.map((tab) => tab.props.accessibilityState)).toEqual([
      ...Array(3).fill({ disabled: false, selected: false }),
      { disabled: false, selected: true },
      ...Array(3).fill({ disabled: true, selected: false }),
    ]);
    expect(tabs[0]!.props.accessibilityLabel).toMatch(/^السبت، ٦٪$/);
    expect(tabs[6]!.props.accessibilityLabel).toBe('الجمعة، لم يأتِ بعد');
    await fireEvent.press(tabs[1]!);
    await fireEvent.press(tabs[6]!);
    expect(onSelect.mock.calls).toEqual([['2026-12-20']]);
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaDayStrip.tsx')).toEqual([]);
  });
});
