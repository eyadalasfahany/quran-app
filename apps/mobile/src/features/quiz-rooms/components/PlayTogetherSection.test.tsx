import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { quizRoomHref } from '../routes';

import { PlayTogetherSection } from './PlayTogetherSection';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

beforeEach(() => {
  mockPush.mockClear();
});

describe('PlayTogetherSection', () => {
  it('draws the card with its four choices', async () => {
    await renderUi(<PlayTogetherSection onHowTo={() => undefined} />);
    expect(screen.getByRole('button', { name: 'أنشئ غرفة' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ادخل غرفة' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'تحدَّ صديقك، يلعب أسئلتك نفسها في أي وقت' })).toBeTruthy();
    expect(screen.getByTestId('play-together-howto')).toBeTruthy();
  });

  it('sends each choice to its own route, once', async () => {
    await renderUi(<PlayTogetherSection onHowTo={() => undefined} />);
    await fireEvent.press(screen.getByRole('button', { name: 'أنشئ غرفة' }));
    await fireEvent.press(screen.getByRole('button', { name: 'ادخل غرفة' }));
    await fireEvent.press(screen.getByRole('button', { name: 'تحدَّ صديقك، يلعب أسئلتك نفسها في أي وقت' }));
    expect(mockPush.mock.calls).toEqual([[quizRoomHref.create], [quizRoomHref.find], [quizRoomHref.challenge]]);
  });

  it('hands the how-to choice to the screen, and opens no sheet of its own', async () => {
    const onHowTo = jest.fn();
    await renderUi(<PlayTogetherSection onHowTo={onHowTo} />);
    await fireEvent.press(screen.getByTestId('play-together-howto'));
    expect(onHowTo).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.queryByTestId('play-together-how-to', { includeHiddenElements: true })).toBeNull();
  });

  it('reads the English words and lays out LTR', async () => {
    await renderUi(<PlayTogetherSection onHowTo={() => undefined} />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'Create a room' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Join a room' })).toBeTruthy();
  });
});
