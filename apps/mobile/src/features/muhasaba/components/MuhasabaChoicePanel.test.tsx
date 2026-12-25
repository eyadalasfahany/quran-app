import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MuhasabaChoicePanel } from './MuhasabaChoicePanel';

const DEEDS = [
  { key: 'a', label: 'السنة القبلية', on: true },
  { key: 'b', label: 'الجماعة الأولى', on: false },
];

describe('MuhasabaChoicePanel', () => {
  it.each(locales)('names its deeds and gives the one changed (%s)', async (locale) => {
    const onChange = jest.fn();
    const view = await renderUi(<MuhasabaChoicePanel deeds={DEEDS} onChange={onChange} testID="panel" title="الفجر" />, { locale });
    expect(view.getByRole('header', { name: 'الفجر' })).toBeOnTheScreen();
    await fireEvent.press(view.getByRole('checkbox', { name: 'الجماعة الأولى' }));
    expect(onChange).toHaveBeenCalledWith('b', true);
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaChoicePanel.tsx')).toEqual([]);
  });
});
