import { act } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Dimensions, Text } from 'react-native';

import { ThemeProvider, themes } from '@/core/theme';
import { MINI_PLAYER_METRICS, MINI_PLAYER_READER_BOTTOM } from '@/features/audio/mini-player-metrics';
import { usePlayerStore } from '@/features/audio/playerStore';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { useReaderMiniCollapse } from '../mini-bar-collapse';
import { AdaptiveReaderLayout } from './AdaptiveReaderLayout';

function setWindowWidth(width: number) {
  Dimensions.set({
    screen: { fontScale: 1, height: 844, scale: 1, width },
    window: { fontScale: 1, height: 844, scale: 1, width },
  });
}

// Loads a surah and starts it, so the mini player bar shows.
function startPlayback() {
  const store = usePlayerStore.getState();
  store.beginLoad({ reciterId: 30, chapterId: 1, positionMs: 0, durationMs: 48_000 });
  store.markPlaying();
}

// The bar's top edge measured up from the content area's bottom: 28 above the safe area plus its 68 height.
const barTop = MINI_PLAYER_READER_BOTTOM + MINI_PLAYER_METRICS.reader.height;

beforeEach(() => {
  setWindowWidth(390);
  usePlayerStore.getState().reset();
});

function themed(node: ReactElement) {
  return <ThemeProvider name="light">{node}</ThemeProvider>;
}

function layout(extra: Partial<Parameters<typeof AdaptiveReaderLayout>[0]> = {}) {
  return (
    <AdaptiveReaderLayout
      {...extra}
    >
      <></>
    </AdaptiveReaderLayout>
  );
}

describe('AdaptiveReaderLayout', () => {
  it.each(locales)('floats the resume slot centred at the bottom of the stage in %s', async (locale) => {
    const view = await renderUi(layout({ resume: <Text>resume</Text> }), { locale });
    const slot = view.getByTestId('reader-resume-slot');

    expect(flatStyle(slot.props.style)).toMatchObject({
      alignItems: 'center',
      bottom: themes.light.space[4],
      left: 0,
      position: 'absolute',
      right: 0,
    });
    expect(slot.props.pointerEvents).toBe('box-none');
    expect(view.getByText('resume')).toBeOnTheScreen();
  });

  it('lifts the resume pill 8 above the mini bar while the bar shows (28 + 68 + 8)', async () => {
    startPlayback();
    const view = await renderUi(layout({ miniPlayer: <Text>mini</Text>, resume: <Text>resume</Text> }));

    expect(barTop + themes.light.space[2]).toBe(104);
    expect(flatStyle(view.getByTestId('reader-resume-slot').props.style).bottom).toBe(104);
  });

  it('keeps the resume pill at space[4] when the mini bar is not showing', async () => {
    const view = await renderUi(layout({ miniPlayer: <Text>mini</Text>, resume: <Text>resume</Text> }));

    expect(flatStyle(view.getByTestId('reader-resume-slot').props.style).bottom).toBe(themes.light.space[4]);
  });

  it('keeps the resume pill at space[4] on an expanded window, where the bar is hidden', async () => {
    setWindowWidth(1000);
    startPlayback();
    const view = await renderUi(layout({ miniPlayer: <Text>mini</Text>, resume: <Text>resume</Text> }));

    expect(flatStyle(view.getByTestId('reader-resume-slot').props.style).bottom).toBe(themes.light.space[4]);
  });

  it('keeps the resume pill at space[4] when the bar is not passed, even while playing', async () => {
    startPlayback();
    const view = await renderUi(layout({ resume: <Text>resume</Text> }));

    expect(flatStyle(view.getByTestId('reader-resume-slot').props.style).bottom).toBe(themes.light.space[4]);
  });

  it.each(locales)('draws the mini player 28 above the bottom safe area, 16 in from each side (%s)', async (locale) => {
    startPlayback();
    const view = await renderUi(layout({ bottomInset: 34, miniPlayer: <Text>mini</Text> }), { locale });
    const dock = view.getByTestId('reader-mini-player-dock');

    expect(view.getByText('mini')).toBeOnTheScreen();
    expect(dock.parent?.props.testID).toBe('reader-mini-player-slot');
    expect(flatStyle(dock.props.style)).toMatchObject({
      bottom: 34 + MINI_PLAYER_READER_BOTTOM,
      end: 16,
      position: 'absolute',
      start: 16,
    });
    expect(dock.props.pointerEvents).toBe('box-none');
  });

  it('drops the dock to the capsule (18 above the safe area) and lifts the resume pill over it (18 + 44 + 8) while collapsed', async () => {
    startPlayback();
    useReaderMiniCollapse.getState().setCollapsed(true);
    try {
      const view = await renderUi(layout({ bottomInset: 34, miniPlayer: <Text>mini</Text>, resume: <Text>resume</Text> }));

      expect(flatStyle(view.getByTestId('reader-mini-player-dock').props.style).bottom).toBe(34 + 18);
      expect(flatStyle(view.getByTestId('reader-resume-slot').props.style).bottom).toBe(18 + 44 + themes.light.space[2]);
    } finally {
      useReaderMiniCollapse.getState().setCollapsed(false);
    }
  });

  it('with the Mushaf controls hidden, draws neither the toolbar nor the bar and drops the resume pill to space[4]', async () => {
    startPlayback();
    const view = await renderUi(
      layout({ controlsHidden: true, miniPlayer: <Text>mini</Text>, resume: <Text>resume</Text>, toolbar: <Text>toolbar</Text> }),
    );

    expect(view.queryByText('mini')).toBeNull();
    expect(view.queryByText('toolbar')).toBeNull();
    expect(flatStyle(view.getByTestId('reader-resume-slot').props.style).bottom).toBe(themes.light.space[4]);
  });

  it('slides the toolbar out of the top and the bar out of the bottom when the controls hide', async () => {
    startPlayback();
    const props = { bottomInset: 34, miniPlayer: <Text>mini</Text>, toolbar: <Text>toolbar</Text> };
    const view = await renderUi(layout(props));
    expect(view.getByText('toolbar')).toBeOnTheScreen();
    expect(view.getByText('mini')).toBeOnTheScreen();

    await act(async () => {
      view.rerender(themed(layout({ ...props, controlsHidden: true })));
    });

    for (const id of ['reader-toolbar-slide', 'reader-mini-player-slide']) {
      expect(view.getByTestId(id, { includeHiddenElements: true }).props.pointerEvents).toBe('none');
    }
  });

  it('draws no mini player dock when none is given', async () => {
    const view = await renderUi(layout());

    expect(view.queryByTestId('reader-mini-player-dock')).toBeNull();
    expect(view.getByTestId('reader-mini-player-slot')).toBeOnTheScreen();
  });

  it('leaves out the resume slot when there is nothing to resume', async () => {
    const view = await renderUi(layout());

    expect(view.queryByTestId('reader-resume-slot')).toBeNull();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/components/AdaptiveReaderLayout.tsx')).toEqual([]);
  });
});
