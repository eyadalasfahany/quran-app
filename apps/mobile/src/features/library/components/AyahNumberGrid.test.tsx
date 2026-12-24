import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { AyahNumberGrid } from './AyahNumberGrid';

describe('AyahNumberGrid', () => {
  it.each(locales)('draws one labelled button per ayah and picks the tapped one (%s)', async (locale) => {
    const onPick = jest.fn();
    const view = await renderUi(<AyahNumberGrid count={7} onPick={onPick} />, { locale });

    expect(view.getAllByRole('button')).toHaveLength(7);
    expect(view.getByTestId('ayah-grid-7')).toHaveTextContent(locale === 'ar' ? '٧' : '7');
    await fireEvent.press(view.getByTestId('ayah-grid-3'));
    expect(onPick).toHaveBeenCalledWith(3);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/library/components/AyahNumberGrid.tsx')).toEqual([]);
  });
});
