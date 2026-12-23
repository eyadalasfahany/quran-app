import { Text } from 'react-native';

import { locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { V2Ring } from './V2Ring';

const hidden = { includeHiddenElements: true };

describe('V2Ring', () => {
  it('keeps the centre content on top of the ring', async () => {
    const view = await renderUi(
      <V2Ring progress={0.5} size={64} stroke={5}>
        <Text>مركز</Text>
      </V2Ring>,
    );

    // The ring is hidden from screen readers, so its centre is too: the query opts in.
    expect(view.getByText('مركز', hidden)).toBeOnTheScreen();
    expect(view.getByTestId('v2-ring', hidden).props.style).toEqual(expect.objectContaining({ height: 64, width: 64 }));
  });

  it('dashes the arc by progress: a full circle at 0, nothing left at 1', async () => {
    const empty = await renderUi(<V2Ring progress={0} size={64} stroke={5} />);
    const full = await renderUi(<V2Ring progress={1} size={64} stroke={5} />);
    const circumference = 2 * Math.PI * ((64 - 5) / 2);

    // react-native-svg reports a zero offset as null.
    expect(Number(empty.getByTestId('v2-ring-arc', hidden).props.strokeDashoffset)).toBeCloseTo(circumference, 5);
    expect(Number(full.getByTestId('v2-ring-arc', hidden).props.strokeDashoffset ?? 0)).toBe(0);
  });

  it('clamps progress outside 0 to 1', async () => {
    const view = await renderUi(<V2Ring progress={3} size={64} stroke={5} />);

    expect(Number(view.getByTestId('v2-ring-arc', hidden).props.strokeDashoffset ?? 0)).toBe(0);
  });

  it('is decorative: hidden from screen readers', async () => {
    const view = await renderUi(<V2Ring progress={0.5} size={64} stroke={5} />);
    const ring = view.getByTestId('v2-ring', hidden);

    expect(ring.props.accessibilityElementsHidden).toBe(true);
    expect(ring.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<V2Ring progress={0.5} size={64} stroke={5} />, { locale });

    expect(view.getByTestId('v2-ring', hidden)).toBeTruthy();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2Ring.tsx')).toEqual([]);
  });
});
