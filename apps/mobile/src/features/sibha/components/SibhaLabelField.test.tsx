import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { SIBHA_LABEL_MAX } from '../data/model';
import { SibhaLabelField } from './SibhaLabelField';

describe('SibhaLabelField', () => {
  it('shows the placeholder when empty, and the typed label when there is one', async () => {
    const empty = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="" />);
    expect(empty.getByLabelText('تسمية اختيارية').props.placeholder).toBe('تسمية اختيارية');
    expect(empty.getByLabelText('تسمية اختيارية').props.value).toBe('');

    const typed = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="تسمية تجريبية" />);
    expect(typed.getByLabelText('تسمية اختيارية').props.value).toBe('تسمية تجريبية');
  });

  it('reports each change of the text', async () => {
    const onChangeText = jest.fn();
    const view = await renderUi(<SibhaLabelField onChangeText={onChangeText} value="" />);

    await fireEvent.changeText(view.getByLabelText('تسمية اختيارية'), 'نص تجريبي ١');

    expect(onChangeText).toHaveBeenCalledWith('نص تجريبي ١');
  });

  it('reports submit from the keyboard', async () => {
    const onSubmitEditing = jest.fn();
    const view = await renderUi(<SibhaLabelField onChangeText={jest.fn()} onSubmitEditing={onSubmitEditing} value="x" />);

    await fireEvent(view.getByLabelText('تسمية اختيارية'), 'submitEditing');

    expect(onSubmitEditing).toHaveBeenCalledTimes(1);
  });

  it('hides the clear button when empty, and shows it once there is text', async () => {
    const empty = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="" />);
    expect(empty.queryByRole('button', { name: 'مسح التسمية' })).toBeNull();

    const typed = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="تسمية" />);
    expect(typed.getByRole('button', { name: 'مسح التسمية' })).toBeOnTheScreen();
  });

  it('empties the field when the clear button is pressed', async () => {
    const onChangeText = jest.fn();
    const view = await renderUi(<SibhaLabelField onChangeText={onChangeText} value="تسمية" />);

    await fireEvent.press(view.getByRole('button', { name: 'مسح التسمية' }));

    expect(onChangeText).toHaveBeenCalledWith('');
  });

  it('limits the label length', async () => {
    const view = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="" />);

    expect(view.getByLabelText('تسمية اختيارية').props.maxLength).toBe(SIBHA_LABEL_MAX);
  });

  it('uses the English placeholder and clear label in English', async () => {
    const view = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="x" />, { locale: 'en' });

    expect(view.getByLabelText('Optional label').props.placeholder).toBe('Optional label');
    expect(view.getByRole('button', { name: 'Clear label' })).toBeOnTheScreen();
  });

  it('is set in Amiri Bold at 20 pt', async () => {
    const view = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="" />);

    expect(flatStyle(view.getByLabelText('تسمية اختيارية').props.style)).toMatchObject({
      fontFamily: 'Amiri-Bold',
      fontSize: 20,
    });
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaLabelField.tsx')).toEqual([]);
  });
});
