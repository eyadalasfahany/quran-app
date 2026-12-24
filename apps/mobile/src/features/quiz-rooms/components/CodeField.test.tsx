import { fireEvent, screen } from '@testing-library/react-native';

import { useState } from 'react';

import { renderUi } from '../../../../jest/render-ui';

import { CodeField } from './CodeField';

describe('CodeField', () => {
  it('is one number-pad input with the spoken label, and the boxes hidden', async () => {
    await renderUi(<CodeField label="رمز الغرفة، ٦ أرقام" onChangeText={() => undefined} testID="code" value="48" />);
    const input = screen.getByLabelText('رمز الغرفة، ٦ أرقام');
    expect(input.props.keyboardType).toBe('number-pad');
    expect(input.props.value).toBe('48');
    expect(screen.getByTestId('code').props.accessibilityLabel).toBe('رمز الغرفة، ٦ أرقام');
  });

  it('keeps only the digits of a paste, Arabic-Indic included, and up to six', async () => {
    const onChangeText = jest.fn();
    await renderUi(<CodeField label="رمز الغرفة، ٦ أرقام" onChangeText={onChangeText} testID="code" value="" />);
    await fireEvent.changeText(screen.getByTestId('code'), '٤٨٢ ٩١٦٧٧');
    expect(onChangeText).toHaveBeenCalledWith('482916');
  });

  it('calls back once, when the sixth digit arrives, and takes a sentence with the code in it', async () => {
    const onComplete = jest.fn();
    const Wrapper = () => {
      const [value, setValue] = useState('');
      return <CodeField label="رمز" onChangeText={setValue} onComplete={onComplete} value={value} />;
    };
    await renderUi(<Wrapper />);
    const input = screen.getByTestId('code-field');
    await fireEvent.changeText(input, '٤٨٢ ٩١٦');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('482916');
    await fireEvent.changeText(input, '482916');
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('takes the digits of a sentence that holds the code', async () => {
    const onChangeText = jest.fn();
    await renderUi(<CodeField label="رمز" onChangeText={onChangeText} value="" />);
    await fireEvent.changeText(screen.getByTestId('code-field'), 'رمز الغرفة هو 482916 فادخل');
    expect(onChangeText).toHaveBeenLastCalledWith('482916');
  });
});
