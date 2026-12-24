import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { NAME_MAX_LENGTH, NameField } from './NameField';

describe('NameField', () => {
  it('is a labelled field of at most 20 characters, with its helper line', async () => {
    await renderUi(<NameField helper="يراه من في الغرفة فقط" label="اسمك" onChangeText={() => undefined} value="" />);
    const field = screen.getByLabelText('اسمك');
    expect(field.props.maxLength).toBe(NAME_MAX_LENGTH);
    expect(NAME_MAX_LENGTH).toBe(20);
    expect(screen.getByText('يراه من في الغرفة فقط')).toBeTruthy();
  });

  it('reports the typed text', async () => {
    const onChangeText = jest.fn();
    await renderUi(<NameField label="اسمك" onChangeText={onChangeText} value="" />);
    fireEvent.changeText(screen.getByLabelText('اسمك'), 'سارة');
    expect(onChangeText).toHaveBeenCalledWith('سارة');
  });
});
