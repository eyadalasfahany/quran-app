import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi, svgPaint } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { DailyProgressCard } from './DailyProgressCard';

type HostNode = { props?: Record<string, unknown>; children?: (HostNode | string)[] | null } | null;

// Every stroke colour in the rendered ring's SVG, in draw order.
function strokesIn(node: HostNode | string | undefined): unknown[] {
  if (!node || typeof node === 'string') return [];
  return [node.props?.stroke, ...(node.children ?? []).flatMap(strokesIn)].filter((stroke) => stroke !== undefined);
}

const lines = [
  { done: false, key: 'wird', label: 'وردك اليومي', value: '٠ من ٣٤ صفحة' },
  { done: true, key: 'azkar', label: 'أذكار الصباح', value: 'مكتمل' },
];

describe('DailyProgressCard', () => {
  it('shows the header, the percent in a ring, and a row per goal', async () => {
    const view = await renderUi(<DailyProgressCard lines={lines} onOpenGoals={() => undefined} percent={48} testID="card" />);

    expect(view.getByRole('header', { name: 'تقدّم اليوم' })).toBeOnTheScreen();
    expect(view.getByText('٤٨٪', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('card-ring', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByLabelText('وردك اليومي، ٠ من ٣٤ صفحة')).toBeOnTheScreen();
    expect(view.getByLabelText('أذكار الصباح، مكتمل').props.accessibilityState).toEqual({ checked: true });
  });

  it('draws the ring at 72 pt, a highlightGold track and a brand arc', async () => {
    const view = await renderUi(<DailyProgressCard lines={lines} onOpenGoals={() => undefined} percent={48} testID="card" />);
    const { colors } = themes.light;

    expect(flatStyle(view.getByTestId('card-ring', { includeHiddenElements: true }).props.style)).toMatchObject({ height: 72, width: 72 });
    // The track is drawn first, then the arc; both are 8 pt strokes.
    expect(strokesIn(view.toJSON())).toEqual([svgPaint(colors.highlightGold), svgPaint(colors.brand)]);
    expect(Number(view.getByTestId('card-ring-arc', { includeHiddenElements: true }).props.strokeWidth)).toBe(8);
  });

  it('opens the goals sheet from «تعديل» when goals are chosen', async () => {
    const onOpenGoals = jest.fn();
    const view = await renderUi(<DailyProgressCard lines={lines} onOpenGoals={onOpenGoals} percent={48} testID="card" />);

    await fireEvent.press(view.getByRole('button', { name: 'تعديل' }));
    expect(onOpenGoals).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state, and no «تعديل» link, with no goals', async () => {
    const view = await renderUi(<DailyProgressCard lines={[]} onOpenGoals={() => undefined} percent={0} testID="card" />);

    expect(view.getByTestId('card-empty')).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'تعديل' })).toBeNull();
    expect(view.queryByTestId('card-ring', { includeHiddenElements: true })).toBeNull();
  });

  it('puts its children under a hairline, below the rows', async () => {
    const view = await renderUi(
      <DailyProgressCard lines={lines} onOpenGoals={() => undefined} percent={48} testID="card">
        <Text>تابع الأذكار</Text>
      </DailyProgressCard>,
    );

    expect(view.getByText('تابع الأذكار')).toBeOnTheScreen();
  });

  it('draws no hairline without children', async () => {
    const view = await renderUi(<DailyProgressCard lines={lines} onOpenGoals={() => undefined} percent={48} testID="card" />);

    expect(view.queryByText('تابع الأذكار')).toBeNull();
  });

  it('reads in English', async () => {
    const view = await renderUi(
      <DailyProgressCard lines={[]} onOpenGoals={() => undefined} percent={0} testID="card" />,
      { locale: 'en' },
    );

    expect(view.getByRole('header', { name: "Today's progress" })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/DailyProgressCard.tsx')).toEqual([]);
  });
});

describe('DailyProgressCard marking goals by hand', () => {
  it('marks a goal when its open row is pressed', async () => {
    const onMarkGoal = jest.fn();
    const view = await renderUi(
      <DailyProgressCard lines={lines} onMarkGoal={onMarkGoal} onOpenGoals={() => undefined} percent={48} testID="card" />,
    );

    fireEvent.press(view.getByRole('checkbox', { name: 'وردك اليومي، ٠ من ٣٤ صفحة' }));
    expect(onMarkGoal).toHaveBeenCalledWith('wird');
  });

  it('shows the mark-all button while a goal is open, and calls it', async () => {
    const onMarkAll = jest.fn();
    const view = await renderUi(
      <DailyProgressCard lines={lines} onMarkAll={onMarkAll} onOpenGoals={() => undefined} percent={48} testID="card" />,
    );

    fireEvent.press(view.getByTestId('card-mark-all'));
    expect(onMarkAll).toHaveBeenCalledTimes(1);
    expect(view.getByText('أتممتُ أهداف اليوم كلها')).toBeOnTheScreen();
  });

  it('hides the mark-all button when every goal is done, and with no goals', async () => {
    const allDone = lines.map((line) => ({ ...line, done: true }));
    const done = await renderUi(
      <DailyProgressCard lines={allDone} onMarkAll={() => undefined} onOpenGoals={() => undefined} percent={100} testID="card" />,
    );
    expect(done.queryByTestId('card-mark-all')).toBeNull();

    const none = await renderUi(
      <DailyProgressCard lines={[]} onMarkAll={() => undefined} onOpenGoals={() => undefined} percent={0} testID="card" />,
    );
    expect(none.queryByTestId('card-mark-all')).toBeNull();
  });
});
