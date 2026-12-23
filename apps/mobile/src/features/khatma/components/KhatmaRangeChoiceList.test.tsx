import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { KhatmaRangeChoiceList } from './KhatmaRangeChoiceList';

const items = [
  { id: 1, label: 'الفاتحة' },
  { id: 2, label: 'البقرة' },
  { id: 3, label: 'آل عمران' },
];

describe('KhatmaRangeChoiceList', () => {
  it.each(locales)('lists every choice and marks the selected one (%s)', async (locale) => {
    const view = await renderUi(<KhatmaRangeChoiceList items={items} onPick={jest.fn()} selected={2} />, { locale });

    expect(view.getAllByRole('button')).toHaveLength(3);
    expect(view.getByRole('button', { name: 'البقرة' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(view.getByRole('button', { name: 'الفاتحة' }).props.accessibilityState).toMatchObject({ selected: false });
  });

  it('picks the tapped id', async () => {
    const onPick = jest.fn();
    const view = await renderUi(<KhatmaRangeChoiceList items={items} onPick={onPick} selected={1} />);

    await fireEvent.press(view.getByRole('button', { name: 'آل عمران' }));

    expect(onPick).toHaveBeenCalledWith(3);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaRangeChoiceList.tsx')).toEqual([]);
  });
});
