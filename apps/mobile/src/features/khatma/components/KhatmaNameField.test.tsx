import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { KhatmaNameField } from './KhatmaNameField';

describe('KhatmaNameField', () => {
  it.each(locales)('shows the placeholder when empty and is labelled by the name (%s)', async (locale) => {
    const view = await renderUi(
      <KhatmaNameField onChangeText={jest.fn()} placeholder="ختمة ٣٠ يومًا" value="" />,
      { locale },
    );

    const input = view.getByLabelText(locale === 'ar' ? 'الاسم' : 'Name');
    expect(input.props.placeholder).toBe('ختمة ٣٠ يومًا');
    expect(input.props.value).toBe('');
  });

  it('reports typed text and caps it at 60 characters', async () => {
    const onChangeText = jest.fn();
    const view = await renderUi(<KhatmaNameField onChangeText={onChangeText} placeholder="x" value="" />);

    const input = view.getByTestId('khatma-name-field');
    expect(input.props.maxLength).toBe(60);
    await fireEvent.changeText(input, 'ختمة رمضان');

    expect(onChangeText).toHaveBeenCalledWith('ختمة رمضان');
  });

  it('draws the 52 pt field at 17 pt, with no raw colours', async () => {
    const view = await renderUi(<KhatmaNameField onChangeText={jest.fn()} placeholder="x" value="a" />);

    const style = flatStyle(view.getByTestId('khatma-name-field').props.style);
    expect(style.height).toBe(52);
    expect(style.fontSize).toBe(17);
    expect(featureComponentLiterals('features/khatma/components/KhatmaNameField.tsx')).toEqual([]);
  });
});
