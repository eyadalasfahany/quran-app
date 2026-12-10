import { act } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { themes } from '@/core/theme';
import { maxFontScale } from '@/shared/ui';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { DIVISION_TOAST_HOLD_MS, DivisionStartToast } from './DivisionStartToast';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { ...actual, __esModule: true, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

describe('DivisionStartToast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ['ar', 'juz', 2, 'بداية الجزء ٢'],
    ['en', 'juz', 2, 'Start of Juz 2'],
    ['ar', 'hizb', 5, 'بداية الحزب ٥'],
    ['en', 'hizb', 5, 'Start of Hizb 5'],
    ['ar', 'rub', 3, 'بداية الربع ٣'],
    ['en', 'rub', 3, "Start of Rub' 3"],
  ] as const)('announces %s %s as %s', async (locale, kind, n, label) => {
    const view = await renderUi(
      <DivisionStartToast onDone={jest.fn()} start={{ kind, n }} topInset={0} />,
      { locale },
    );
    expect(view.getByLabelText(label)).toBeOnTheScreen();
    expect(view.getByTestId('division-start-toast').props.accessibilityLiveRegion).toBe('polite');
  });

  it('sits in a top overlay slot and does not take touches', async () => {
    const view = await renderUi(
      <DivisionStartToast onDone={jest.fn()} start={{ kind: 'hizb', n: 1 }} topInset={12} />,
    );
    expect(view.getByTestId('division-start-toast-slot').props.pointerEvents).toBe('none');
    expect(flatStyle(view.getByTestId('division-start-toast-slot').props.style)).toMatchObject({
      position: 'absolute',
      top: 12 + themes.light.space[3],
      zIndex: 30,
    });
  });

  it('uses a glass pill with bar typography', async () => {
    const view = await renderUi(
      <DivisionStartToast onDone={jest.fn()} start={{ kind: 'juz', n: 1 }} topInset={0} />,
    );
    expect(view.getByTestId('division-start-toast-surface')).toBeOnTheScreen();
    const label = view.getByText('بداية الجزء ١');
    expect(label.props.maxFontSizeMultiplier).toBe(maxFontScale.bar);
    expect(flatStyle(label.props.style)).toMatchObject({
      color: themes.light.colors.ink,
      fontSize: themes.light.text.subhead.fontSize,
    });
  });

  it('calls onDone after the hold under Reduce Motion', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const onDone = jest.fn();
    await renderUi(<DivisionStartToast onDone={onDone} start={{ kind: 'juz', n: 1 }} topInset={0} />);
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(DIVISION_TOAST_HOLD_MS);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('uses theme tokens only', () => {
    expect(featureComponentLiterals('features/reader/components/DivisionStartToast.tsx')).toEqual([]);
  });
});
