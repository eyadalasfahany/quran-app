import { act, fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { monthCells } from '../streak-month';


import { StreakLegend } from './StreakLegend';
import { StreakMonthCalendar } from './StreakMonthCalendar';

// The real icon draws a symbol the host tree cannot show. This stub keeps its name and mirror flag in the tree, so the
// test reads the chevron each button asks for (the mirroring itself is Icon's own test).
jest.mock('@/shared/ui/Icon', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    ...jest.requireActual('@/shared/ui/Icon'),
    Icon: (props: { name: unknown; mirrorInRtl?: boolean; testID?: string }) =>
      createElement('IconStub', { name: props.name, mirrorInRtl: props.mirrorInRtl ?? false, testID: props.testID }),
  };
});


const cells = monthCells(2026, 12, 6, new Map([['2026-12-05', 'read' as const]]), '2026-12-22');
const weekdays = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];

function calendar(overrides: Partial<Parameters<typeof StreakMonthCalendar>[0]> = {}) {
  return (
    <StreakMonthCalendar
      canGoNext={false}
      cells={cells}
      legend={<StreakLegend streak="reading" testID="legend" />}
      locale="ar"
      monthTitle="ديسمبر ٢٠٢٦"
      onNext={jest.fn()}
      onPrevious={jest.fn()}
      streak="reading"
      testID="calendar"
      weekdays={weekdays}
      {...overrides}
    />
  );
}

type HostNode = { props?: Record<string, unknown>; children?: (HostNode | string | null)[] | null };

/** Walks the rendered host tree in order and collects each chevron's name and whether its box is mirrored. */
function chevronsIn(node: HostNode | string | null | undefined, into: { name: unknown; mirrored: boolean }[] = []): { name: unknown; mirrored: boolean }[] {
  if (node === null || node === undefined || typeof node === 'string') {
    return into;
  }
  const name = node.props?.name;
  if (name !== undefined && typeof name === 'object') {
    into.push({ name, mirrored: node.props?.mirrorInRtl === true });
  }
  for (const child of node.children ?? []) {
    chevronsIn(child, into);
  }
  return into;
}

type Screen = Awaited<ReturnType<typeof renderUi>>;

function chevrons(screen: Screen) {
  const previous = screen.getByTestId('streak-month-previous');
  const next = screen.getByTestId('streak-month-next');
  const found = chevronsIn(screen.toJSON() as HostNode | null);
  return { previous, next, names: found.map((icon) => icon.name), mirrored: found.map((icon) => icon.mirrored) };
}

const BACK = { ios: 'chevron.left', android: 'chevron_left' };
const FORWARD = { ios: 'chevron.right', android: 'chevron_right' };

describe('StreakMonthCalendar', () => {
  it('shows the month title, the weekdays, every day of the month and the legend inside the card', async () => {
    const screen = await renderUi(calendar());
    expect(screen.getByText('ديسمبر ٢٠٢٦')).toBeTruthy();
    expect(screen.getByText('ح')).toBeTruthy();
    expect(screen.getByTestId('streak-day-2026-12-31')).toBeTruthy();
    expect(screen.getByRole('text', { name: '٥ ديسمبر ٢٠٢٦، قرأت' })).toBeTruthy();
    expect(screen.getByTestId('legend')).toBeTruthy();
  });

  it('moves to the previous and the next month', async () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    const screen = await renderUi(calendar({ canGoNext: true, onNext, onPrevious }));
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'الشهر السابق' }));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'الشهر التالي' }));
    });
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('does not move past the current month', async () => {
    const onNext = jest.fn();
    const screen = await renderUi(calendar({ onNext }));
    const [next] = screen.queryAllByTestId('streak-month-next');
    if (next === undefined) {
      throw new Error('the next-month button is missing');
    }
    await act(async () => {
      fireEvent.press(next);
    });
    expect(onNext).not.toHaveBeenCalled();
  });

  it('points the previous chevron back and the next chevron forward, mirrored, in Arabic', async () => {
    const screen = await renderUi(calendar({ canGoNext: true }));
    const { previous, next, names, mirrored } = chevrons(screen);
    expect(previous).toBeTruthy();
    expect(next).toBeTruthy();
    expect(names).toEqual([BACK, FORWARD]);
    expect(mirrored).toEqual([true, true]);
  });

  it('keeps the same chevron pairing in English, so the arrows point the same way as the Hijri header', async () => {
    const screen = await renderUi(calendar({ canGoNext: true, locale: 'en' }), { locale: 'en' });
    const { names, mirrored } = chevrons(screen);
    expect(names).toEqual([BACK, FORWARD]);
    expect(mirrored).toEqual([true, true]);
  });

  it('labels the month in English with Western digits', async () => {
    const screen = await renderUi(
      calendar({ locale: 'en', monthTitle: 'December 2026', weekdays: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] }),
      { locale: 'en' },
    );
    expect(screen.getByRole('text', { name: '5 December 2026, Read' })).toBeTruthy();
  });
});
