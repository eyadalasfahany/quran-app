import { act, screen } from '@testing-library/react-native';
import { GestureHandlerRootView, usePanGesture, usePinchGesture, useTapGesture } from 'react-native-gesture-handler';
import { setUpTests, useReducedMotion } from 'react-native-reanimated';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderGesture } from '../../../../jest/seerah-ui';

import { ThemeProvider } from '@/core/theme';

import { ZoomablePage } from './ZoomablePage';

setUpTests();

jest.mock('react-native-gesture-handler', () => {
  const actual = jest.requireActual<typeof import('react-native-gesture-handler')>('react-native-gesture-handler');
  return {
    ...actual,
    usePanGesture: jest.fn(actual.usePanGesture),
    usePinchGesture: jest.fn(actual.usePinchGesture),
    useTapGesture: jest.fn(actual.useTapGesture),
  };
});

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => true) };
});

type Event = Record<string, number>;
type Callbacks = { enabled?: boolean; onUpdate?: (event: Event) => void; onActivate?: (event: Event) => void; onDeactivate?: (event: Event) => void };
const lastCallbacks = (hook: unknown): Callbacks => ((hook as jest.Mock).mock.lastCall?.[0] ?? {}) as Callbacks;
const fire = (hook: unknown, name: 'onUpdate' | 'onActivate' | 'onDeactivate', event: Event = {}) => lastCallbacks(hook)[name]?.(event);

const frame = { height: 500, width: 360 };
const uri = 'file:///fixture/page-01.webp';

function renderPage(onZoomChange = jest.fn(), resetKey: string | number = 1) {
  return renderGesture(<ZoomablePage height={frame.height} label="FIXTURE page 1 of 3" onZoomChange={onZoomChange} resetKey={resetKey} uri={uri} width={frame.width} />);
}

beforeEach(() => {
  jest.mocked(useReducedMotion).mockReturnValue(true);
});

describe('ZoomablePage', () => {
  it('draws the picture as an image with its label', async () => {
    await renderPage();

    expect(screen.getByRole('image', { name: 'FIXTURE page 1 of 3' })).toBeOnTheScreen();
    expect(screen.getByTestId('worship-book-zoomable-page-image')).toHaveProp('source', { uri });
    expect(screen.getByTestId('worship-book-zoomable-page-image')).toHaveProp('resizeMode', 'contain');
  });

  it('keeps its frame left to right, so the picture\'s left offset is not mirrored under RTL', async () => {
    await renderPage();

    expect(screen.getByRole('image', { name: 'FIXTURE page 1 of 3' })).toHaveStyle({ direction: 'ltr' });
  });

  it('lets the pager swipe while fitted: the drag is off until the picture is zoomed', async () => {
    await renderPage();

    expect(lastCallbacks(usePanGesture).enabled).toBe(false);
  });

  it('pinches to a zoom, reports it, and turns the drag on', async () => {
    const onZoomChange = jest.fn();
    await renderPage(onZoomChange);

    await act(async () => {
      fire(usePinchGesture, 'onUpdate', { focalX: 120, focalY: 160, scaleChange: 2 });
      fire(usePinchGesture, 'onDeactivate');
    });

    expect(onZoomChange).toHaveBeenLastCalledWith(true);
    expect(lastCallbacks(usePanGesture).enabled).toBe(true);
  });

  it('does not report a pinch that stays fitted', async () => {
    const onZoomChange = jest.fn();
    await renderPage(onZoomChange);

    await act(async () => {
      fire(usePinchGesture, 'onUpdate', { focalX: 10, focalY: 10, scaleChange: 0.5 });
      fire(usePinchGesture, 'onDeactivate');
    });

    expect(onZoomChange).not.toHaveBeenCalledWith(true);
  });

  it('double tap zooms in and back out, reporting each change', async () => {
    const onZoomChange = jest.fn();
    await renderPage(onZoomChange);

    await act(async () => {
      fire(useTapGesture, 'onActivate', { x: 100, y: 100 });
    });
    expect(onZoomChange).toHaveBeenLastCalledWith(true);

    await act(async () => {
      fire(useTapGesture, 'onActivate', { x: 100, y: 100 });
    });
    expect(onZoomChange).toHaveBeenLastCalledWith(false);
  });

  it('puts the picture back to fitted when the reset key changes', async () => {
    const onZoomChange = jest.fn();
    const view = await renderPage(onZoomChange, 1);

    await act(async () => {
      fire(useTapGesture, 'onActivate', { x: 100, y: 100 });
    });
    expect(onZoomChange).toHaveBeenLastCalledWith(true);

    await act(async () => {
      // The same tree as renderUi (theme provider, gesture root), so the page updates and is not remounted.
      view.rerender(
        <ThemeProvider name="light">
          <GestureHandlerRootView>
            <ZoomablePage height={frame.height} label="FIXTURE page 1 of 3" onZoomChange={onZoomChange} resetKey={2} uri={uri} width={frame.width} />
          </GestureHandlerRootView>
        </ThemeProvider>,
      );
    });
    expect(onZoomChange).toHaveBeenLastCalledWith(false);
    expect(lastCallbacks(usePanGesture).enabled).toBe(false);
  });

  it('zooms with a transform and never changes the picture\'s size, which would decode it again on every frame', async () => {
    await renderPage();
    const picture = () => screen.getByTestId('worship-book-zoomable-page-image').parent;

    await act(async () => {
      fire(useTapGesture, 'onActivate', { x: 0, y: 0 });
    });

    expect(picture()).toHaveStyle({ height: frame.height, width: frame.width });
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/ZoomablePage.tsx')).toEqual([]);
  });
});
