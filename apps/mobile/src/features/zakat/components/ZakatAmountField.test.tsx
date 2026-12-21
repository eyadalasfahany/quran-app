import { act, fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { ZakatAmountField } from './ZakatAmountField';

const props = { label: 'النقد', value: '١٠٠٠', unit: 'ج.م', testID: 'field' };

describe('ZakatAmountField', () => {
  it('shows its label, value and unit as an accessible text input', async () => {
    await renderUi(<ZakatAmountField {...props} onChangeText={jest.fn()} />);
    const input = screen.getByLabelText('النقد');
    expect(input.props.value).toBe('١٠٠٠');
    expect(screen.getByText('ج.م')).toBeTruthy();
  });

  it('reports typed text and focus changes', async () => {
    const onChangeText = jest.fn();
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    await renderUi(<ZakatAmountField {...props} onBlur={onBlur} onChangeText={onChangeText} onFocus={onFocus} />);
    const input = screen.getByTestId('field');
    await act(async () => {
      await act(async () => { fireEvent(input, 'focus'); });
      await act(async () => { fireEvent.changeText(input, '٢٥'); });
      await act(async () => { fireEvent(input, 'blur'); });
    });
    expect(onFocus).toHaveBeenCalled();
    expect(onChangeText).toHaveBeenCalledWith('٢٥');
    expect(onBlur).toHaveBeenCalled();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<ZakatAmountField {...props} onChangeText={jest.fn()} />, { locale });
    expect(screen.getByLabelText('النقد')).toBeTruthy();
  });

  it('uses no raw colour literals', () => {
    expect(featureComponentLiterals('features/zakat/components/ZakatAmountField.tsx')).toEqual([]);
  });
});
