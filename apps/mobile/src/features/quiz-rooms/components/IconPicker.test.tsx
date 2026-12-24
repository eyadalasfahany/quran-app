import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { IconPicker, type IconPickerItem } from './IconPicker';

const ITEMS: IconPickerItem[] = [
  { icon: 'crescent', label: 'الهلال', takenLabel: 'محجوزة' },
  { icon: 'star', label: 'النجمة' },
  { icon: 'lantern', label: 'الفانوس' },
];

describe('IconPicker', () => {
  it('is a radio group, with taken icons disabled and saying why', async () => {
    await renderUi(<IconPicker items={ITEMS} label="أيقونتك" onChange={() => undefined} value={null} />);
    expect(screen.getByLabelText('أيقونتك')).toBeTruthy();
    const taken = screen.getByRole('radio', { name: 'الهلال، محجوزة' });
    expect(taken.props.accessibilityState.disabled).toBe(true);
  });

  it('picks a free icon and marks it checked', async () => {
    const onChange = jest.fn();
    await renderUi(<IconPicker items={ITEMS} label="أيقونتك" onChange={onChange} value="star" />);
    expect(screen.getByRole('radio', { name: 'النجمة' }).props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByRole('radio', { name: 'الفانوس' }));
    expect(onChange).toHaveBeenCalledWith('lantern');
  });

  it('does not call back for a taken icon', async () => {
    const onChange = jest.fn();
    await renderUi(<IconPicker items={ITEMS} label="أيقونتك" onChange={onChange} value={null} />);
    fireEvent.press(screen.getByRole('radio', { name: 'الهلال، محجوزة' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
