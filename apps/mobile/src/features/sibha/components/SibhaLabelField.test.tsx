import { fireEvent } from '@testing-library/react-native';
import { createRef } from 'react';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { SIBHA_LABEL_MAX } from '../data/model';
import { SibhaLabelField, type SibhaLabelInput } from './SibhaLabelField';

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

  it('reports when editing starts and ends', async () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const view = await renderUi(<SibhaLabelField onBlur={onBlur} onChangeText={jest.fn()} onFocus={onFocus} value="" />);

    await fireEvent(view.getByLabelText('تسمية اختيارية'), 'focus');
    expect(onFocus).toHaveBeenCalledTimes(1);

    await fireEvent(view.getByLabelText('تسمية اختيارية'), 'blur');
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('limits the label length', async () => {
    const view = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="" />);

    expect(view.getByLabelText('تسمية اختيارية').props.maxLength).toBe(SIBHA_LABEL_MAX);
  });

  it('uses the English placeholder in English', async () => {
    const view = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="" />, { locale: 'en' });

    expect(view.getByLabelText('Optional label').props.placeholder).toBe('Optional label');
  });

  it('is set in Amiri Bold, 30 pt on a 56 pt line, centred', async () => {
    const view = await renderUi(<SibhaLabelField onChangeText={jest.fn()} value="" />);

    expect(flatStyle(view.getByLabelText('تسمية اختيارية').props.style)).toMatchObject({
      fontFamily: 'Amiri-Bold',
      fontSize: 30,
      lineHeight: 56,
      textAlign: 'center',
    });
  });

  it('forwards its ref to the text field, so the edit button can focus it', async () => {
    const ref = createRef<SibhaLabelInput>();
    await renderUi(<SibhaLabelField onChangeText={jest.fn()} ref={ref} value="" />);

    expect(ref.current).not.toBeNull();
    expect(typeof ref.current?.focus).toBe('function');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaLabelField.tsx')).toEqual([]);
  });
});
