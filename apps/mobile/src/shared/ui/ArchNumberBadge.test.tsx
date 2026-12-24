import { locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { ARCH_BADGE_LENGTH, ArchNumberBadge } from './ArchNumberBadge';

const hidden = { includeHiddenElements: true } as const;

describe('ArchNumberBadge', () => {
  it.each([
    ['ar', '١١٤'],
    ['en', '114'],
  ] as const)('writes the number in %s digits', async (locale, digits) => {
    const view = await renderUi(<ArchNumberBadge number={114} testID="badge" />, { locale });

    expect(view.getByText(digits, hidden)).toBeTruthy();
  });

  it.each(locales)('is hidden from screen readers in %s (the card names it)', async (locale) => {
    const view = await renderUi(<ArchNumberBadge number={2} testID="badge" />, { locale });

    expect(view.queryByTestId('badge')).toBeNull();
    expect(view.getByTestId('badge', hidden).props.accessibilityElementsHidden).toBe(true);
  });

  it('keeps the 40 by 50 arch size', async () => {
    const view = await renderUi(<ArchNumberBadge number={1} testID="badge" />);

    expect(view.getByTestId('badge', hidden).props.style).toMatchObject({ height: 50, width: 40 });
  });

  it('draws the label instead of the number, as given', async () => {
    const view = await renderUi(<ArchNumberBadge label="12a" number={12} testID="badge" />);

    expect(view.getByText('12a', hidden)).toBeTruthy();
    expect(view.queryByText('١٢', hidden)).toBeNull();
  });

  it('draws only the label when there is no number', async () => {
    const view = await renderUi(<ArchNumberBadge label="7" testID="badge" />, { locale: 'en' });

    expect(view.getByText('7', hidden)).toBeTruthy();
  });

  it('draws no text when given neither a number nor a label', async () => {
    const view = await renderUi(<ArchNumberBadge testID="badge" />);

    expect(view.getByTestId('badge', hidden)).toBeTruthy();
    expect(view.queryByText(/\d/, hidden)).toBeNull();
  });

  it('shrinks a long label to fit one line', async () => {
    const view = await renderUi(<ArchNumberBadge label="123456" testID="badge" />);
    const text = view.getByText('123456', hidden);

    expect(text.props.numberOfLines).toBe(1);
    expect(text.props.adjustsFontSizeToFit).toBe(true);
    expect(text.props.minimumFontScale).toBe(0.6);
  });

  it('draws the progress arc over the track, at the progress fraction', async () => {
    const view = await renderUi(<ArchNumberBadge number={3} progress={0.25} testID="badge" />);
    const arc = view.getByTestId('badge-arc', hidden);

    // react-native-svg passes a single dash length as a dash and a gap of that length.
    expect(arc.props.strokeDasharray).toEqual([ARCH_BADGE_LENGTH, ARCH_BADGE_LENGTH]);
    expect(arc.props.strokeDashoffset).toBeCloseTo(ARCH_BADGE_LENGTH * 0.75);
  });

  it('clamps the progress to 0 to 1', async () => {
    const over = await renderUi(<ArchNumberBadge progress={3} testID="badge" />);
    const under = await renderUi(<ArchNumberBadge progress={-1} testID="badge" />);

    expect(over.getByTestId('badge-arc', hidden).props.strokeDashoffset ?? 0).toBeCloseTo(0);
    // Nothing done draws no arc: the round cap alone would show as a dot.
    expect(under.queryByTestId('badge-arc', hidden)).toBeNull();
  });

  it('draws no arc and keeps the art when there is no progress', async () => {
    const view = await renderUi(<ArchNumberBadge number={3} testID="badge" />);

    expect(view.queryByTestId('badge-arc', hidden)).toBeNull();
  });

  it('shows a check in place of the number when done', async () => {
    const view = await renderUi(<ArchNumberBadge done number={5} testID="badge" />);
    const arc = view.getByTestId('badge-arc', hidden);

    expect(view.queryByText('٥', hidden)).toBeNull();
    expect(view.getByTestId('badge-check', hidden)).toBeTruthy();
    expect(arc.props.strokeDashoffset ?? 0).toBeCloseTo(0);
  });

  it('uses the dark track and arch art in the dark theme', async () => {
    const light = await renderUi(<ArchNumberBadge progress={0.5} testID="badge" />);
    const dark = await renderUi(<ArchNumberBadge progress={0.5} testID="badge" />, { theme: 'dark' });

    expect(dark.getByTestId('badge-arc', hidden).props.stroke).not.toBe(light.getByTestId('badge-arc', hidden).props.stroke);
  });

  it.each(locales)('keeps the badge size in %s', async (locale) => {
    const view = await renderUi(<ArchNumberBadge done number={5} testID="badge" />, { locale });

    expect(view.getByTestId('badge', hidden).props.style).toMatchObject({ height: 50, width: 40 });
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('ArchNumberBadge.tsx')).toEqual([]);
  });
});
