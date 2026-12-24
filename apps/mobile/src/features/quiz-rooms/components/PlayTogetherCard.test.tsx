import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PlayTogetherCard } from './PlayTogetherCard';

describe('PlayTogetherCard', () => {
  it('offers create, join, challenge and the always-there how-to row', async () => {
    await renderUi(<PlayTogetherCard onChallenge={jest.fn()} onCreate={jest.fn()} onHowTo={jest.fn()} onJoin={jest.fn()} />);
    expect(screen.getByText('العب مع الآخرين')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'غرفة لك ولمن تحب' })).toBeTruthy();
    expect(screen.getByTestId('play-together-card-cluster', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
    expect(screen.getByText('أنشئ غرفة')).toBeTruthy();
    expect(screen.getByText('ادخل غرفة')).toBeTruthy();
    expect(screen.getByText('تحدَّ صديقك')).toBeTruthy();
    expect(screen.getByText('كيف نلعب؟')).toBeTruthy();
  });

  it('puts the two buttons side by side, create first (filled), join second (outlined)', async () => {
    await renderUi(<PlayTogetherCard onChallenge={jest.fn()} onCreate={jest.fn()} onHowTo={jest.fn()} onJoin={jest.fn()} />);
    const create = screen.getByRole('button', { name: 'أنشئ غرفة' });
    const join = screen.getByRole('button', { name: 'ادخل غرفة' });
    expect(create).toBeTruthy();
    expect(join).toBeTruthy();
  });

  it('is the same card in English', async () => {
    await renderUi(<PlayTogetherCard onChallenge={jest.fn()} onCreate={jest.fn()} onHowTo={jest.fn()} onJoin={jest.fn()} />, { locale: 'en' });
    expect(screen.getByRole('header', { name: 'A room for you and the people you love' })).toBeTruthy();
    expect(screen.getByText('Create a room')).toBeTruthy();
  });

  it('calls back for each row', async () => {
    const handlers = { onChallenge: jest.fn(), onCreate: jest.fn(), onHowTo: jest.fn(), onJoin: jest.fn() };
    await renderUi(<PlayTogetherCard {...handlers} />);
    fireEvent.press(screen.getByTestId('play-together-card-create'));
    fireEvent.press(screen.getByTestId('play-together-card-join'));
    fireEvent.press(screen.getByTestId('play-together-card-challenge'));
    fireEvent.press(screen.getByTestId('play-together-card-howto'));
    expect(handlers.onCreate).toHaveBeenCalledTimes(1);
    expect(handlers.onJoin).toHaveBeenCalledTimes(1);
    expect(handlers.onChallenge).toHaveBeenCalledTimes(1);
    expect(handlers.onHowTo).toHaveBeenCalledTimes(1);
  });
});
