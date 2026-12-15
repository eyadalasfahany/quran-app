import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { PlayerChipGroup } from './PlayerChipGroup';

const chips = [
  { value: 1, label: 'مرة' },
  { value: 3, label: '×٣' },
];

describe('PlayerChipGroup', () => {
  it.each(locales)('shows the title, its value and the chips for %s', async (locale) => {
    const view = await renderUi(
      <PlayerChipGroup chips={chips} onSelect={() => undefined} selected={3} title="تكرار النطاق" value="×٣" />,
      { locale, theme: 'dark' },
    );

    expect(view.getByText('تكرار النطاق')).toBeOnTheScreen();
    expect(view.getAllByText('×٣').length).toBeGreaterThan(0);
    expect((view.getByRole('radio', { name: '×٣' })).props.accessibilityState).toMatchObject({ checked: true });
  });

  it('passes the chosen value up', async () => {
    const onSelect = jest.fn();
    const view = await renderUi(<PlayerChipGroup chips={chips} onSelect={onSelect} selected={null} title="t" value="v" />, {
      theme: 'dark',
    });

    fireEvent.press(view.getByRole('radio', { name: 'مرة' }));

    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('disables its chips', async () => {
    const view = await renderUi(
      <PlayerChipGroup chips={chips} disabled onSelect={() => undefined} selected={null} title="t" value="v" />,
      { theme: 'dark' },
    );

    expect(view.getByRole('radio', { name: 'مرة' })).toBeDisabled();
  });
});
