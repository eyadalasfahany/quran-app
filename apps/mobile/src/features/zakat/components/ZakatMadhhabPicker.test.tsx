import { act, fireEvent, screen, within } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatMadhhabPicker } from './ZakatMadhhabPicker';

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));

describe('ZakatMadhhabPicker', () => {
  it('shows the five madhhabs as tabs in a labelled list, with none selected at first', async () => {
    await renderUi(<ZakatMadhhabPicker onChange={jest.fn()} value={null} />);
    expect(screen.getByLabelText('المذهب')).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    screen.getAllByRole('tab').forEach((tab) => expect(tab.props.accessibilityState.selected).toBe(false));
  });

  it('puts the Egyptian option first', async () => {
    await renderUi(<ZakatMadhhabPicker onChange={jest.fn()} value={null} />);
    const [first] = screen.getAllByRole('tab');
    expect(within(first!).getByText('الإفتاء المصرية')).toBeTruthy();
  });

  it('reports the madhhab that was pressed', async () => {
    const onChange = jest.fn();
    await renderUi(<ZakatMadhhabPicker onChange={onChange} value={null} />);
    await act(async () => { fireEvent.press(screen.getByRole('tab', { name: 'شافعي' })); });
    expect(onChange).toHaveBeenCalledWith('shafii');
  });

  it('marks the chosen madhhab as selected', async () => {
    await renderUi(<ZakatMadhhabPicker onChange={jest.fn()} value="hanafi" />);
    expect(screen.getByRole('tab', { name: 'حنفي' }).props.accessibilityState.selected).toBe(true);
  });

  it.each(locales)('labels its options in %s', async (locale) => {
    await renderUi(<ZakatMadhhabPicker onChange={jest.fn()} value={null} />, { locale });
    expect(screen.getAllByRole('tab')).toHaveLength(5);
  });
});
