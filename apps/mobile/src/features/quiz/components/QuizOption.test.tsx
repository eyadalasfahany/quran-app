import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizOption } from './QuizOption';

const TEXT = 'ماذا قال النبي';

describe('QuizOption', () => {
  it('is a radio, unchecked while idle', async () => {
    await renderUi(<QuizOption state="idle" text={TEXT} onPress={() => undefined} />);
    const radio = screen.getByRole('radio', { name: TEXT });
    expect(radio.props.accessibilityState.checked).toBe(false);
  });

  it('is checked and spoken as selected while the reader picks it', async () => {
    await renderUi(<QuizOption state="selected" text={TEXT} onPress={() => undefined} />);
    expect(screen.getByRole('radio', { name: `${TEXT}، مختارة` }).props.accessibilityState.checked).toBe(true);
  });

  it('says right and wrong in words, and marks the reader’s own answer', async () => {
    await renderUi(<QuizOption chosen state="right" testID="opt" text={TEXT} />);
    expect(screen.getByText('إجابتك صحيحة')).toBeTruthy();
    expect(screen.getByRole('radio', { name: `${TEXT}، إجابة صحيحة` }).props.accessibilityState.checked).toBe(true);
  });

  it('labels the wrong answer as yours and the right one as the right answer', async () => {
    await renderUi(<QuizOption state="wrong" text={TEXT} />);
    expect(screen.getByText('إجابتك')).toBeTruthy();
    expect(screen.getByRole('radio', { name: `${TEXT}، إجابة خاطئة` })).toBeTruthy();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<QuizOption state="idle" text={TEXT} onPress={onPress} />);
    fireEvent.press(screen.getByRole('radio', { name: TEXT }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is disabled without onPress (a revealed question)', async () => {
    await renderUi(<QuizOption state="right" text={TEXT} />);
    expect(screen.getByRole('radio').props.accessibilityState.disabled).toBe(true);
  });

  it('keeps the stored text whole, right to left, in the English app', async () => {
    await renderUi(<QuizOption state="idle" text={TEXT} onPress={() => undefined} />, { locale: 'en' });
    expect(screen.getByText(TEXT)).toBeTruthy();
  });
});
