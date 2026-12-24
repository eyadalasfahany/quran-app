import { act, screen } from '@testing-library/react-native';
import { AccessibilityInfo, AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { themes } from '@/core/theme';

import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { resetTimerAnnouncements, TimerRing } from './TimerRing';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return { ...actual, __esModule: true, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

const HIDDEN = { includeHiddenElements: true };
const DANGER = themes.light.colors.danger;
const spokenLeft = (seconds: number) => `بقي ${seconds} ثوانٍ`;

describe('TimerRing', () => {
  let clock = 0;
  const now = () => clock;

  beforeEach(() => {
    jest.useFakeTimers();
    clock = 0;
    resetTimerAnnouncements();
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  async function tickBy(ms: number) {
    clock += ms;
    await act(async () => {
      jest.advanceTimersByTime(ms);
    });
  }

  it.each([
    [104, 44],
    [132, 55],
    [84, 35],
    [72, 30],
    [56, 24],
  ])('draws the ring at %i points with a number of 42 %% of it (%i)', async (size, numberSize) => {
    await renderUi(<TimerRing closesAtMs={10_000} now={now} size={size} spokenLeft={spokenLeft} startsAtMs={0} testID="ring" />);
    expect(flatStyle(screen.getByTestId('ring', HIDDEN).props.style)).toEqual(expect.objectContaining({ height: size, width: size }));
    expect(flatStyle(screen.getByTestId('ring-number', HIDDEN).props.style).fontSize).toBe(numberSize);
  });

  it('shows the seconds left, and changes the number once a second', async () => {
    await renderUi(<TimerRing closesAtMs={10_000} now={now} spokenLeft={spokenLeft} startsAtMs={0} testID="ring" />);
    expect(screen.getByText('١٠', HIDDEN)).toBeTruthy();
    await tickBy(1_000);
    expect(screen.getByText('٩', HIDDEN)).toBeTruthy();
  });

  it('before the start, shows the whole duration and never more (mounted 3.5 s early)', async () => {
    clock = 0;
    await renderUi(<TimerRing closesAtMs={13_500} now={now} spokenLeft={spokenLeft} startsAtMs={3_500} testID="ring" />);
    expect(screen.getByTestId('ring-ring', HIDDEN)).toBeTruthy();
    expect(screen.getByText('١٠', HIDDEN)).toBeTruthy();
    expect(screen.queryByText('١٣', HIDDEN)).toBeNull();
    expect(screen.queryByText('١٤', HIDDEN)).toBeNull();
  });

  it('announces at the real start, not before it', async () => {
    const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);
    await renderUi(<TimerRing closesAtMs={13_500} now={now} spokenLeft={spokenLeft} startsAtMs={3_500} testID="ring" />);
    await tickBy(3_000);
    expect(announce).not.toHaveBeenCalled();
    await tickBy(1_000);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('بقي 10 ثوانٍ');
  });

  it('turns the number to the danger colour in the last three seconds', async () => {
    await renderUi(<TimerRing closesAtMs={10_000} now={now} spokenLeft={spokenLeft} startsAtMs={0} testID="ring" />);
    expect(flatStyle(screen.getByTestId('ring-number', HIDDEN).props.style).color).not.toBe(DANGER);
    await tickBy(7_500);
    expect(flatStyle(screen.getByTestId('ring-number', HIDDEN).props.style).color).toBe(DANGER);
  });

  it('tells a screen reader the time at the start and at three seconds, once each', async () => {
    const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);
    await renderUi(<TimerRing closesAtMs={10_000} now={now} spokenLeft={spokenLeft} startsAtMs={0} testID="ring" />);
    expect(announce).toHaveBeenCalledWith('بقي 10 ثوانٍ');
    expect(announce).toHaveBeenCalledTimes(1);
    await tickBy(7_000);
    expect(announce).toHaveBeenCalledWith('بقي 3 ثوانٍ');
    expect(announce).toHaveBeenCalledTimes(2);
    await tickBy(1_000);
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('never announces when announce is off (the pinned copy)', async () => {
    const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);
    await renderUi(
      <TimerRing announce={false} closesAtMs={10_000} now={now} spokenLeft={spokenLeft} startsAtMs={0} testID="ring" />,
    );
    await tickBy(8_000);
    expect(announce).not.toHaveBeenCalled();
  });

  it('draws the ring under Reduce Motion too, and steps it once a second with the number', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await renderUi(<TimerRing closesAtMs={10_000} now={now} spokenLeft={spokenLeft} startsAtMs={0} testID="ring" />);
    expect(screen.getByTestId('ring-ring', HIDDEN)).toBeTruthy();
    expect(screen.getByText('١٠', HIDDEN)).toBeTruthy();
    await tickBy(1_000);
    expect(screen.getByText('٩', HIDDEN)).toBeTruthy();
  });

  it('re-reads the clock when the app comes back to the front', async () => {
    let onChange: ((state: string) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      onChange = listener as (state: string) => void;
      return { remove: () => undefined };
    });
    await renderUi(<TimerRing closesAtMs={10_000} now={now} spokenLeft={spokenLeft} startsAtMs={0} testID="ring" />);
    // Timers stop in the background: the clock moves on without a tick.
    clock = 6_000;
    await act(async () => {
      onChange?.('active');
    });
    expect(screen.getByText('٤', HIDDEN)).toBeTruthy();
  });

  it('is hidden from accessibility (the announcements carry the time)', async () => {
    await renderUi(<TimerRing closesAtMs={10_000} now={now} spokenLeft={spokenLeft} startsAtMs={0} testID="ring" />);
    expect(screen.getByTestId('ring', HIDDEN).props.accessibilityElementsHidden).toBe(true);
  });
});
