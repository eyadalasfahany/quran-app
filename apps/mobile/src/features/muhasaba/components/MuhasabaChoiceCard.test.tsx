import { fireEvent } from '@testing-library/react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { MUHASABA_ITEMS } from '../data/items';
import { MuhasabaChoiceCard } from './MuhasabaChoiceCard';

describe('MuhasabaChoiceCard', () => {
  const items = MUHASABA_ITEMS.filter((item) => item.choice === 'night');

  it('turns the whole group off, and shows its deeds one by one', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MuhasabaChoiceCard choice="night" items={items} off={['witr-prayer']} onChange={onChange} table="men" />);
    expect(view.getByText('عملان')).toBeOnTheScreen();
    await fireEvent(view.getByTestId('muhasaba-choice-night'), 'valueChange', false as never);
    expect(onChange).toHaveBeenLastCalledWith(['night-prayer', 'wird-night-prayer', 'witr-prayer'], false);
    await fireEvent.press(view.getByTestId('muhasaba-choice-night-more'));
    expect(view.getByRole('checkbox', { name: 'الوتر' }).props.accessibilityState).toEqual({ checked: false });
    await fireEvent.press(view.getByRole('checkbox', { name: 'الوتر' }));
    expect(onChange).toHaveBeenLastCalledWith(['witr-prayer'], true);
  });

  it('gives each prayer a panel of its own', async () => {
    const prayers = MUHASABA_ITEMS.filter((item) => item.choice === 'prayers');
    const view = await renderUi(<MuhasabaChoiceCard choice="prayers" items={prayers} off={[]} onChange={jest.fn()} table="women" />);
    await fireEvent.press(view.getByRole('button', { name: /^الصلوات الخمس/ }));
    expect(view.getAllByRole('header').map((title) => title.props.children)).toEqual(['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء']);
    expect(view.getAllByRole('checkbox')).toHaveLength(prayers.length);
  });

  it('does not open a group of one deed', async () => {
    const fasting = MUHASABA_ITEMS.filter((item) => item.choice === 'fasting');
    const view = await renderUi(<MuhasabaChoiceCard choice="fasting" items={fasting} off={[]} onChange={jest.fn()} table="men" />);
    await fireEvent.press(view.getByTestId('muhasaba-choice-fasting-more'));
    expect(view.queryByRole('checkbox')).toBeNull();
  });

  it('is off when every deed is', async () => {
    const view = await renderUi(<MuhasabaChoiceCard choice="night" items={items} off={items.map((item) => item.key)} onChange={jest.fn()} table="men" />, { locale: 'en' });
    expect(view.getByTestId('muhasaba-choice-night').props.value).toBe(false);
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaChoiceCard.tsx')).toEqual([]);
  });
});
