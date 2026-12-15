import { fire } from '../../../../jest/azkar-ui-fixtures';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PlayerProgress } from './PlayerProgress';


function renderProgress(props: Partial<React.ComponentProps<typeof PlayerProgress>> = {}, options: { locale?: 'ar' | 'en' } = {}) {
  const onSeek = jest.fn();
  const element = <PlayerProgress durationMs={48_000} onSeek={onSeek} positionMs={24_000} {...props} />;
  return { onSeek, view: renderUi(element, { theme: 'dark', ...options }) };
}

describe('PlayerProgress', () => {
  it('shows elapsed at the start and remaining time at the end, in Arabic digits', async () => {
    const { view } = renderProgress({}, { locale: 'ar' });
    const awaited = await view;

    expect(awaited.getByTestId('player-elapsed')).toHaveTextContent('٠:٢٤');
    expect(awaited.getByTestId('player-remaining')).toHaveTextContent('-٠:٢٤');
  });

  it('shows elapsed as 0:00 and remaining as -0:00 while the duration is unknown', async () => {
    const { view } = renderProgress({ durationMs: 0, positionMs: 0 }, { locale: 'en' });
    const awaited = await view;

    expect(awaited.getByTestId('player-elapsed')).toHaveTextContent('0:00');
    expect(awaited.getByTestId('player-remaining')).toHaveTextContent('-0:00');
  });

  it('shows full remaining at the start of a file when the duration is known', async () => {
    const { view } = renderProgress({ positionMs: 0 }, { locale: 'en' });
    const awaited = await view;

    expect(awaited.getByTestId('player-elapsed')).toHaveTextContent('0:00');
    expect(awaited.getByTestId('player-remaining')).toHaveTextContent('-0:48');
  });

  it('fills the played share from the start edge with the gold gradient', async () => {
    const { view } = renderProgress();
    const awaited = await view;
    const fill = flatStyle(awaited.getByTestId('player-progress-fill').props.style);

    expect(fill.width).toBe('50%');
    expect(awaited.getByTestId('player-progress-fill').children.length).toBeGreaterThan(0);
    expect(awaited.getByTestId('player-progress-thumb', { includeHiddenElements: true })).toBeTruthy();
  });

  it('draws the gradient at the whole track width from the start edge, so the fill clips it and never falls short', async () => {
    const { view } = renderProgress();
    const awaited = await view;
    await fire(awaited.getByTestId('player-progress'), 'layout', { nativeEvent: { layout: { width: 200, height: 44, x: 0, y: 0 } } });

    expect(flatStyle(awaited.getByTestId('player-progress-gradient').props.style)).toMatchObject({ position: 'absolute', start: 0, width: 200 });
  });

  it('lays out the times and the track in a plain row, so RTL mirrors them, with elapsed first', async () => {
    const { view } = renderProgress({}, { locale: 'en' });
    const awaited = await view;
    const elapsed = awaited.getByTestId('player-elapsed');
    const remaining = awaited.getByTestId('player-remaining');
    const row = awaited.getByTestId('player-remaining').parent;

    expect(flatStyle(row?.props.style).flexDirection).toBe('row');
    expect(flatStyle(row?.props.style).justifyContent).toBe('space-between');
    expect(elapsed.props.children).toBe('0:24');
    expect(remaining.props.children).toBe('-0:24');
  });

  it('is an adjustable control whose value is the played percentage and the elapsed time', async () => {
    const { view } = renderProgress({}, { locale: 'en' });
    const awaited = await view;
    const track = awaited.getByRole('adjustable', { name: 'Progress' });

    expect(track.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 50, text: '0:24' });
    expect(track.props.accessibilityState).toEqual({ disabled: false });
  });

  it('steps forward and back by 10 seconds through the adjustable actions', async () => {
    const { view, onSeek } = renderProgress({ positionMs: 20_000 }, { locale: 'en' });
    const awaited = await view;
    const track = awaited.getByRole('adjustable', { name: 'Progress' });

    track.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } });
    expect(onSeek).toHaveBeenLastCalledWith(30_000);
    track.props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } });
    expect(onSeek).toHaveBeenLastCalledWith(10_000);
  });

  it('clamps an adjustable step to the start and to the end of the file', async () => {
    const { view, onSeek } = renderProgress({ positionMs: 45_000 }, { locale: 'en' });
    const awaited = await view;
    const track = awaited.getByRole('adjustable', { name: 'Progress' });

    track.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } });
    expect(onSeek).toHaveBeenLastCalledWith(48_000);
  });

  it('does not seek, and reports disabled, while the duration is unknown', async () => {
    const { view, onSeek } = renderProgress({ durationMs: 0, positionMs: 0 }, { locale: 'en' });
    const awaited = await view;
    const track = awaited.getByRole('adjustable', { name: 'Progress' });

    expect(track.props.accessibilityState).toEqual({ disabled: true });
    track.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } });
    track.props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } });
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('drags the same fraction in Arabic (leftward) and English (rightward), and seeks once on release', async () => {
    const arabic = renderProgress({ durationMs: 100_000, positionMs: 0 }, { locale: 'ar' });
    const awaitedAr = await arabic.view;
    await fire(awaitedAr.getByTestId('player-progress'), 'layout', { nativeEvent: { layout: { width: 200, height: 44, x: 0, y: 0 } } });
    await fire(awaitedAr.getByTestId('player-progress'), 'responderGrant', { nativeEvent: { locationX: 100, pageX: 100 } });
    await fire(awaitedAr.getByTestId('player-progress'), 'responderMove', { nativeEvent: { locationX: 50, pageX: 50 } });
    expect(arabic.onSeek).not.toHaveBeenCalled();
    await fire(awaitedAr.getByTestId('player-progress'), 'responderRelease');
    expect(arabic.onSeek).toHaveBeenCalledTimes(1);
    expect(arabic.onSeek).toHaveBeenCalledWith(25_000);

    const english = renderProgress({ durationMs: 100_000, positionMs: 0 }, { locale: 'en' });
    const awaitedEn = await english.view;
    await fire(awaitedEn.getByTestId('player-progress'), 'layout', { nativeEvent: { layout: { width: 200, height: 44, x: 0, y: 0 } } });
    await fire(awaitedEn.getByTestId('player-progress'), 'responderGrant', { nativeEvent: { locationX: 100, pageX: 100 } });
    await fire(awaitedEn.getByTestId('player-progress'), 'responderMove', { nativeEvent: { locationX: 150, pageX: 150 } });
    await fire(awaitedEn.getByTestId('player-progress'), 'responderRelease');
    expect(english.onSeek).toHaveBeenCalledTimes(1);
    expect(english.onSeek).toHaveBeenCalledWith(25_000);
  });

  it('the fill and the elapsed label follow the finger during a drag', async () => {
    const { view } = renderProgress({ durationMs: 100_000, positionMs: 0 }, { locale: 'en' });
    const awaited = await view;
    await fire(awaited.getByTestId('player-progress'), 'layout', { nativeEvent: { layout: { width: 200, height: 44, x: 0, y: 0 } } });
    await fire(awaited.getByTestId('player-progress'), 'responderGrant', { nativeEvent: { locationX: 100, pageX: 100 } });
    await fire(awaited.getByTestId('player-progress'), 'responderMove', { nativeEvent: { locationX: 150, pageX: 150 } });

    expect(flatStyle(awaited.getByTestId('player-progress-fill').props.style).width).toBe('25%');
    expect(awaited.getByTestId('player-elapsed')).toHaveTextContent('0:25');
  });

  it('a tap without a drag does not seek, as before (only the Azkar bar seeks on tap)', async () => {
    const { view, onSeek } = renderProgress({ durationMs: 100_000, positionMs: 40_000 }, { locale: 'en' });
    const awaited = await view;
    await fire(awaited.getByTestId('player-progress'), 'responderGrant', { nativeEvent: { locationX: 10, pageX: 10 } });
    await fire(awaited.getByTestId('player-progress'), 'responderRelease');
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('never seeks on a drag while the duration is unknown', async () => {
    const { view, onSeek } = renderProgress({ durationMs: 0, positionMs: 0 }, { locale: 'en' });
    const awaited = await view;
    await fire(awaited.getByTestId('player-progress'), 'responderGrant', { nativeEvent: { locationX: 10, pageX: 10 } });
    await fire(awaited.getByTestId('player-progress'), 'responderMove', { nativeEvent: { locationX: 90, pageX: 90 } });
    await fire(awaited.getByTestId('player-progress'), 'responderRelease');
    expect(onSeek).not.toHaveBeenCalled();
  });

  it.each(locales)('renders in %s without a forced direction', async (locale) => {
    const { view } = renderProgress({}, { locale });
    const awaited = await view;

    expect(awaited.getByRole('adjustable')).toBeOnTheScreen();
    expect(flatStyle(awaited.getByTestId('player-progress').props.style).height).toBe(44);
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/audio/components/PlayerProgress.tsx')).toEqual([]);
  });
});
