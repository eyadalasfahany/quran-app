import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { FiqhComposer } from './FiqhComposer';

describe('FiqhComposer', () => {
  const onChangeText = jest.fn();
  const onSend = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows placeholder', async () => {
    const view = await renderUi(
      <FiqhComposer
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value=""
      />
    );

    expect(view.getByPlaceholderText('اكتب سؤالك')).toBeOnTheScreen();
  });

  it('calls onChangeText when typing', async () => {
    const view = await renderUi(
      <FiqhComposer
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value=""
      />
    );

    const input = view.getByPlaceholderText('اكتب سؤالك');
    fireEvent.changeText(input, 'سؤال');

    expect(onChangeText).toHaveBeenCalledWith('سؤال');
  });

  it('enables send button when text is not empty and canSend undefined', async () => {
    const view = await renderUi(
      <FiqhComposer
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value="سؤال"
      />
    );

    const sendBtn = view.getByLabelText('أرسل');
    expect(sendBtn).not.toBeDisabled();
  });

  it('disables send button when text is empty', async () => {
    const view = await renderUi(
      <FiqhComposer
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value=""
      />
    );

    const sendBtn = view.getByLabelText('أرسل');
    expect(sendBtn).toBeDisabled();
  });

  it('disables send button when canSend is false even with text', async () => {
    const view = await renderUi(
      <FiqhComposer
        canSend={false}
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value="سؤال"
      />
    );

    const sendBtn = view.getByLabelText('أرسل');
    expect(sendBtn).toBeDisabled();
  });

  it('enables send button when canSend is true', async () => {
    const view = await renderUi(
      <FiqhComposer
        canSend={true}
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value=""
      />
    );

    const sendBtn = view.getByLabelText('أرسل');
    expect(sendBtn).not.toBeDisabled();
  });

  it('calls onSend when button is pressed', async () => {
    const view = await renderUi(
      <FiqhComposer
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value="سؤال"
      />
    );

    const sendBtn = view.getByLabelText('أرسل');
    fireEvent.press(sendBtn);

    expect(onSend).toHaveBeenCalled();
  });

  it('disables input when disabled prop is true', async () => {
    const view = await renderUi(
      <FiqhComposer
        disabled
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value=""
      />
    );

    const input = view.getByPlaceholderText('اكتب سؤالك');
    expect(input.props.editable).toBe(false);
  });

  it('disables send button when disabled prop is true', async () => {
    const view = await renderUi(
      <FiqhComposer
        disabled
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value="سؤال"
      />
    );

    const sendBtn = view.getByLabelText('أرسل');
    expect(sendBtn).toBeDisabled();
  });

  it('shows notice text', async () => {
    const view = await renderUi(
      <FiqhComposer
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value=""
      />
    );

    expect(view.getByText(/تنبيه/)).toBeOnTheScreen();
  });

  it('has field a11y label سؤالك', async () => {
    const view = await renderUi(
      <FiqhComposer
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value=""
      />
    );

    expect(view.getByLabelText('سؤالك')).toBeOnTheScreen();
  });

  it('send button has role and disabled state', async () => {
    const view = await renderUi(
      <FiqhComposer
        onChangeText={onChangeText}
        onSend={onSend}
        placeholder="اكتب سؤالك"
        value="سؤال"
      />
    );

    const sendBtn = view.getByRole('button', { name: 'أرسل' });
    expect(sendBtn.props.accessibilityState.disabled).toBe(false);
  });

  describe('RTL and LTR', () => {
    it('renders in Arabic', async () => {
      const view = await renderUi(
        <FiqhComposer
          onChangeText={onChangeText}
          onSend={onSend}
          placeholder="اكتب سؤالك"
          value=""
        />,
        { locale: 'ar' },
      );

      expect(view.getByPlaceholderText('اكتب سؤالك')).toBeOnTheScreen();
      expect(view.getByRole('button', { name: 'أرسل' })).toBeOnTheScreen();
    });

    it('renders in English', async () => {
      const view = await renderUi(
        <FiqhComposer
          onChangeText={onChangeText}
          onSend={onSend}
          placeholder="اكتب سؤالك"
          value=""
        />,
        { locale: 'en' },
      );

      expect(view.getByPlaceholderText('اكتب سؤالك')).toBeOnTheScreen();
      expect(view.getByRole('button', { name: 'Send' })).toBeOnTheScreen();
    });
  });
});
