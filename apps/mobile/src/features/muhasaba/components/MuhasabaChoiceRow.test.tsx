import { fireEvent } from '@testing-library/react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { MUHASABA_ITEMS } from '../data/items';
import { MuhasabaChoiceRow } from './MuhasabaChoiceRow';

describe('MuhasabaChoiceRow', () => {
  const items = MUHASABA_ITEMS.filter((item) => item.choice === 'night');

  it('turns the whole group off, and shows its deeds one by one', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MuhasabaChoiceRow choice="night" items={items} off={['witr-prayer']} onChange={onChange} table="men" />);
    expect(view.getByText('عملان')).toBeOnTheScreen();
    await fireEvent(view.getByTestId('muhasaba-choice-night'), 'valueChange', false as never);
    expect(onChange).toHaveBeenLastCalledWith(['night-prayer', 'wird-night-prayer', 'witr-prayer'], false);
    await fireEvent.press(view.getByTestId('muhasaba-choice-night-more'));
    expect(view.getByTestId('muhasaba-choice-night-witr-prayer').props.value).toBe(false);
    await fireEvent(view.getByTestId('muhasaba-choice-night-witr-prayer'), 'valueChange', true as never);
    expect(onChange).toHaveBeenLastCalledWith(['witr-prayer'], true);
  });

  it('is off when every deed is', async () => {
    const view = await renderUi(<MuhasabaChoiceRow choice="night" items={items} off={items.map((item) => item.key)} onChange={jest.fn()} table="men" />, { locale: 'en' });
    expect(view.getByTestId('muhasaba-choice-night').props.value).toBe(false);
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaChoiceRow.tsx')).toEqual([]);
  });
});
