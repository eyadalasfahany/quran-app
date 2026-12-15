import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { PlayerChipRow } from './PlayerChipRow';

const chips = [
  { value: 0.75, label: '×٠٫٧٥' },
  { value: 1, label: '×١' },
  { value: 1.25, label: '×١٫٢٥' },
];

describe('PlayerChipRow', () => {
  it('renders each chip as a radio, with the selected one checked', async () => {
    const view = await renderUi(<PlayerChipRow chips={chips} onSelect={() => undefined} selected={1} />, { theme: 'dark' });

    expect((view.getByRole('radio', { name: '×١' })).props.accessibilityState).toMatchObject({ checked: true });
    expect((view.getByRole('radio', { name: '×٠٫٧٥' })).props.accessibilityState).toMatchObject({ checked: false });
  });

  it('washes only the checked chip in its accent at the selectedWash opacity (frame PlayerV2More)', async () => {
    const view = await renderUi(<PlayerChipRow chips={chips} onSelect={() => undefined} selected={1} testID="row" />, { theme: 'dark' });
    const wash = view.getByTestId('row-1-wash', { includeHiddenElements: true });

    expect(wash.props.style).toMatchObject({ backgroundColor: themes.dark.colors.playerAccent, opacity: 0.14, position: 'absolute' });
    expect(view.queryByTestId('row-0.75-wash', { includeHiddenElements: true })).toBeNull();
  });

  it('passes the chosen value to onSelect', async () => {
    const onSelect = jest.fn();
    const view = await renderUi(<PlayerChipRow chips={chips} onSelect={onSelect} selected={1} />, { theme: 'dark' });

    fireEvent.press(view.getByRole('radio', { name: '×١٫٢٥' }));

    expect(onSelect).toHaveBeenCalledWith(1.25);
  });

  it('ignores presses while disabled', async () => {
    const onSelect = jest.fn();
    const view = await renderUi(<PlayerChipRow chips={chips} disabled onSelect={onSelect} selected={null} />, { theme: 'dark' });

    expect(view.getByRole('radio', { name: '×١' })).toBeDisabled();
    fireEvent.press(view.getByRole('radio', { name: '×١' }));

    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each(locales)('keeps every chip in the row for %s', async (locale) => {
    const view = await renderUi(<PlayerChipRow chips={chips} onSelect={() => undefined} selected={null} />, { locale, theme: 'dark' });

    expect(view.getAllByRole('radio')).toHaveLength(3);
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerChipRow.tsx')).toEqual([]);
  });
});
