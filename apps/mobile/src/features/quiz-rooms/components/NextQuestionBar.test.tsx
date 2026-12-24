import { act, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { NextQuestionBar } from './NextQuestionBar';

describe('NextQuestionBar', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('says what comes next and fills as the pause runs', async () => {
    let clock = 0;
    await renderUi(<NextQuestionBar endsMs={4_000} label="السؤال التالي بعد لحظات" now={() => clock} startsMs={0} />);
    expect(screen.getByText('السؤال التالي بعد لحظات')).toBeTruthy();
    expect(screen.getByTestId('next-question-bar-bar').props.accessibilityValue.now).toBe(0);
    clock = 2_000;
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    expect(screen.getByTestId('next-question-bar-bar').props.accessibilityValue.now).toBe(50);
  });

  it('stays at zero with no end time', async () => {
    await renderUi(<NextQuestionBar endsMs={null} label="next" now={() => 0} startsMs={0} />);
    expect(screen.getByTestId('next-question-bar-bar').props.accessibilityValue.now).toBe(0);
  });

  it('is labelled the same in English', async () => {
    await renderUi(<NextQuestionBar endsMs={4_000} label="Next question soon" now={() => 4_000} startsMs={0} />, { locale: 'en' });
    expect(screen.getByText('Next question soon')).toBeTruthy();
    expect(screen.getByTestId('next-question-bar-bar').props.accessibilityValue.now).toBe(100);
  });
});
