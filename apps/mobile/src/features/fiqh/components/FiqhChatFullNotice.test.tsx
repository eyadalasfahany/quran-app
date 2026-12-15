import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { FiqhChatFullNotice } from './FiqhChatFullNotice';

const MESSAGE = {
  ar: 'طالت هذه المحادثة. ابدأ محادثة جديدة لتسأل سؤالًا آخر.',
  en: 'This chat is long. Start a new chat to ask another question.',
};
const BUTTON = { ar: 'محادثة جديدة', en: 'New chat' };

describe('FiqhChatFullNotice', () => {
  it.each(locales)('renders the message as an alert and the new-chat button in %s', async (locale) => {
    const view = await renderUi(<FiqhChatFullNotice onNewChat={jest.fn()} />, { locale });
    const lang = locale === 'ar' ? 'ar' : 'en';

    // the card is an alert labelled with its message; it is not one accessible element, so the button stays reachable
    const card = view.getByTestId('fiqh-chat-full');
    expect(card.props.accessibilityRole).toBe('alert');
    expect(card.props.accessibilityLabel).toBe(MESSAGE[lang]);
    expect(view.getByText(MESSAGE[lang])).toBeOnTheScreen();
    expect(view.getByRole('button', { name: BUTTON[lang] })).toBeOnTheScreen();
  });

  it('calls onNewChat when the button is pressed', async () => {
    const onNewChat = jest.fn();
    const view = await renderUi(<FiqhChatFullNotice onNewChat={onNewChat} />);

    fireEvent.press(view.getByRole('button', { name: BUTTON.ar }));

    expect(onNewChat).toHaveBeenCalledTimes(1);
  });

  it('keeps the button at least 44 pt tall with brand background', async () => {
    const view = await renderUi(<FiqhChatFullNotice onNewChat={jest.fn()} />);
    const style = flatStyle(view.getByRole('button', { name: BUTTON.ar }).props.style);

    // The v2 full-width pill is 52 pt (V2PillButton), which still meets the 44 pt minimum.
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(style.backgroundColor).toBe('#1f4d40'); // brand
  });
});
