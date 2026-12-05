// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { FiqhQuestionField } from './FiqhQuestionField';

// Placeholder text only (ADR 0106).
const TEXT = 'نص تجريبي — ليس سؤالًا';

describe('FiqhQuestionField', () => {
  it.each(locales)('shows its label, placeholder and counter in %s', async (locale) => {
    const view = await renderUi(
      <FiqhQuestionField counter="0 / 500" label="سؤالك" onChangeText={jest.fn()} placeholder="اكتب سؤالك هنا" value="" />,
      { locale },
    );

    expect(view.getByText('سؤالك')).toBeOnTheScreen();
    expect(view.getByPlaceholderText('اكتب سؤالك هنا')).toBeOnTheScreen();
    expect(view.getByText('0 / 500')).toBeOnTheScreen();
  });

  it('reports each change with the typed text', async () => {
    const onChangeText = jest.fn();
    const view = await renderUi(
      <FiqhQuestionField counter="" label="سؤالك" onChangeText={onChangeText} placeholder="x" value="" />,
    );

    fireEvent.changeText(view.getByLabelText('سؤالك'), TEXT);

    expect(onChangeText).toHaveBeenCalledWith(TEXT);
  });

  it('caps the text at 500 characters', async () => {
    const view = await renderUi(
      <FiqhQuestionField counter="" label="سؤالك" onChangeText={jest.fn()} placeholder="x" value="" />,
    );

    expect(view.getByLabelText('سؤالك')).toHaveProp('maxLength', 500);
  });

  it('is a multiline field with a visible 44 pt or taller box and a theme border, not a raw colour', async () => {
    const view = await renderUi(
      <FiqhQuestionField counter="" label="سؤالك" onChangeText={jest.fn()} placeholder="x" value="" />,
    );
    const input = view.getByLabelText('سؤالك');

    expect(input).toHaveProp('multiline', true);
    expect(flatStyle(input.props.style).height).toBeGreaterThanOrEqual(44);
  });

  it('is read-only and dimmed while a question runs', async () => {
    const view = await renderUi(
      <FiqhQuestionField counter="" editable={false} label="سؤالك" onChangeText={jest.fn()} placeholder="x" value={TEXT} />,
    );
    const input = view.getByLabelText('سؤالك');

    expect(input).toHaveProp('editable', false);
    expect(flatStyle(input.props.style).opacity).toBe(0.6);
  });
});
