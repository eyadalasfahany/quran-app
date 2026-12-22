import { fireEvent, waitFor } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { SIBHA_LABEL_MAX } from '../data/model';
import { SibhaLabelSheet } from './SibhaLabelSheet';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

function renderSheet(props: Partial<Parameters<typeof SibhaLabelSheet>[0]> = {}, locale: 'ar' | 'en' = 'ar') {
  const onSave = jest.fn();
  const onClose = jest.fn();
  const view = renderUi(<SibhaLabelSheet initialValue="" onClose={onClose} onSave={onSave} visible {...props} />, { locale });
  return { onClose, onSave, view };
}

describe('SibhaLabelSheet', () => {
  it('shows the title, the note and the field, opened with the initial label', async () => {
    const { view } = renderSheet({ initialValue: 'تسمية تجريبية' });
    const rendered = await view;

    expect(rendered.getByRole('header', { name: 'التسمية' })).toBeOnTheScreen();
    expect(rendered.getByText('تظهر فوق المسبحة. اتركها فارغة إن شئت.')).toBeOnTheScreen();
    expect(rendered.getByLabelText('تسمية اختيارية').props.value).toBe('تسمية تجريبية');
    expect(rendered.getByTestId('sibha-label-sheet-counter')).toHaveTextContent('١٣ / ٤٠');
  });

  it('updates the counter as the user types', async () => {
    const { view } = renderSheet();
    const rendered = await view;

    await fireEvent.changeText(rendered.getByLabelText('تسمية اختيارية'), 'نص');

    expect(rendered.getByTestId('sibha-label-sheet-counter')).toHaveTextContent('٢ / ٤٠');
  });

  it('counts in Western digits in English', async () => {
    const { view } = renderSheet({ initialValue: 'abc' }, 'en');
    const rendered = await view;

    expect(rendered.getByTestId('sibha-label-sheet-counter')).toHaveTextContent(`3 / ${SIBHA_LABEL_MAX}`);
  });

  it('saves the trimmed text when Save is pressed', async () => {
    const { view, onSave } = renderSheet();
    const rendered = await view;

    await fireEvent.changeText(rendered.getByLabelText('تسمية اختيارية'), '  تسمية  ');
    await fireEvent.press(rendered.getByRole('button', { name: 'حفظ' }));

    expect(onSave).toHaveBeenCalledWith('تسمية');
  });

  it('saves when the keyboard submits', async () => {
    const { view, onSave } = renderSheet({ initialValue: 'تسمية' });
    const rendered = await view;

    await fireEvent(rendered.getByLabelText('تسمية اختيارية'), 'submitEditing');

    expect(onSave).toHaveBeenCalledWith('تسمية');
  });

  it('keeps Save on, so an empty label removes the label', async () => {
    const { view, onSave } = renderSheet({ initialValue: 'تسمية' });
    const rendered = await view;

    await fireEvent.press(rendered.getByRole('button', { name: 'مسح التسمية' }));
    await fireEvent.press(rendered.getByRole('button', { name: 'حفظ' }));

    expect(rendered.getByRole('button', { name: 'حفظ' }).props.accessibilityState?.disabled ?? false).toBe(false);
    expect(onSave).toHaveBeenCalledWith('');
  });

  it.each(['cancel', 'scrim'])('closes without saving from %s', async (control) => {
    const { view, onClose, onSave } = renderSheet({ initialValue: 'تسمية' });
    const rendered = await view;

    await fireEvent.press(
      control === 'cancel'
        ? rendered.getByRole('button', { name: 'إلغاء' })
        : rendered.getByTestId('sheet-backdrop', { includeHiddenElements: true }),
    );

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('starts again from the saved label when it is reopened', async () => {
    const onSave = jest.fn();
    const onClose = jest.fn();
    const view = await renderUi(<SibhaLabelSheet initialValue="تسمية" onClose={onClose} onSave={onSave} visible />);

    await fireEvent.changeText(view.getByLabelText('تسمية اختيارية'), 'تعديل مؤقت');
    await view.rerender(<SibhaLabelSheet initialValue="تسمية" onClose={onClose} onSave={onSave} visible={false} />);
    await view.rerender(<SibhaLabelSheet initialValue="تسمية" onClose={onClose} onSave={onSave} visible />);

    expect(view.getByLabelText('تسمية اختيارية').props.value).toBe('تسمية');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaLabelSheet.tsx')).toEqual([]);
  });
});
