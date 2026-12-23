import { act, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';
import type { SvgMushafPackReader, SvgMushafTajweedReader } from '@/core/mushaf-pack';
import { renderUi } from '../../../../jest/render-ui';
import { resetSkiaCalls, skiaCalls } from '../../../../jest/skia-mock';
import { tqpBlobFor } from './__fixtures__/tqp/blob';
import { IDLE_LOAD_TIMEOUT_MS, useMushafPageLoader, type MushafPageLoader } from './useMushafPageLoader';

jest.mock('@shopify/react-native-skia', () => jest.requireActual('../../../../jest/skia-mock'));

// A fake pack: placeholder pages (one moveto and a close each) and regions, no artwork.
const pageBlob = (page: number) => tqpBlobFor([0, 4], [page, 0]);

function fakeReader(missing: number[] = []): SvgMushafPackReader & { getPage: jest.Mock } {
  const getPage = jest.fn((page: number) => ({
    blob: missing.includes(page) ? new Uint8Array([1, 2, 3]) : pageBlob(page),
    origin: { x: 0, y: 0 },
  }));
  return {
    getPage,
    regionsForPage: (page: number) => [{ ayah: 1, labelX: 1, labelY: 1, polygon: `M 0 0 L ${page} 0 L ${page} 1 Z`, surah: 1 }],
    wordBoxesForPage: () => [],
  } as unknown as SvgMushafPackReader & { getPage: jest.Mock };
}

// Runs the queued idle tasks one at a time, the way the run loop would.
let tasks: (() => void)[] = [];
function runNextTask(): boolean {
  const task = tasks.shift();
  task?.();
  return task !== undefined;
}

let loader: MushafPageLoader | null = null;
function Probe({ reader, tajweedReader = null }: { reader: SvgMushafPackReader; tajweedReader?: SvgMushafTajweedReader | null }) {
  const value = useMushafPageLoader(reader, 'hafs', tajweedReader);
  useEffect(() => {
    loader = value;
  });
  return <Text>loader</Text>;
}

beforeEach(() => {
  tasks = [];
  loader = null;
  // The idle slots are queued here and run by the test, one task at a time.
  globalThis.requestIdleCallback = ((task: () => void) => {
    tasks.push(task);
    return 0;
  }) as unknown as typeof requestIdleCallback;
  resetSkiaCalls();
});

const recordings = () => skiaCalls.filter((call) => call.op === 'beginRecording').length;

describe('useMushafPageLoader', () => {
  it('loads one page per idle task, nearest first, and never twice', async () => {
    const reader = fakeReader();
    await renderUi(<Probe reader={reader} />);
    await act(async () => loader!.prefetch([50, 49, 51]));
    expect(tasks).toHaveLength(1);
    await act(async () => {
      runNextTask();
    });
    expect(loader!.model(50)).not.toBeNull();
    expect(loader!.model(49)).toBeNull();
    await act(async () => {
      runNextTask();
    });
    expect(loader!.model(49)).not.toBeNull();
    await act(async () => {
      runNextTask();
    });
    expect(loader!.model(51)).not.toBeNull();
    expect(reader.getPage).toHaveBeenCalledTimes(3);
    await act(async () => loader!.prefetch([50]));
    expect(tasks).toHaveLength(0);
  });

  it('asks for the idle slots with a timeout, so loads still run while the list scrolls', async () => {
    const spy = jest.spyOn(globalThis, 'requestIdleCallback');
    await renderUi(<Probe reader={fakeReader()} />);
    await act(async () => loader!.prefetch([50]));
    expect(spy).toHaveBeenLastCalledWith(expect.any(Function), { timeout: IDLE_LOAD_TIMEOUT_MS });
    await act(async () => loader!.prefetchLayouts([50], 2));
    expect(spy).toHaveBeenLastCalledWith(expect.any(Function), { timeout: IDLE_LOAD_TIMEOUT_MS });
  });

  it('gives a row the regions of a page without inflating it, and the idle load repaints that row alone', async () => {
    const reader = fakeReader();
    await renderUi(<Probe reader={reader} />);
    // A row renders before its page is loaded: its regions come from the pack, the page stays for the idle load.
    expect(loader!.regions(50)).toHaveLength(1);
    expect(loader!.model(50)).toBeNull();
    const row50 = jest.fn();
    const row51 = jest.fn();
    loader!.subscribe(50, row50);
    loader!.subscribe(51, row51);
    const before = loader!.revision(50);
    await act(async () => loader!.prefetch([50]));
    await act(async () => {
      runNextTask();
    });
    expect(loader!.model(50)).not.toBeNull();
    expect(row50).toHaveBeenCalledTimes(1);
    expect(loader!.revision(50)).not.toBe(before);
    // Page 51's row is not repainted by page 50's load.
    expect(row51).not.toHaveBeenCalled();
  });

  it('loads a mounted page first, with no prefetch asking for it', async () => {
    const reader = fakeReader();
    await renderUi(<Probe reader={reader} />);
    await act(async () => loader!.prefetch([50, 51]));
    // A row mounts page 70 (a fling past the prefetched pages): its load goes ahead of theirs.
    loader!.subscribe(70, jest.fn());
    await act(async () => {
      runNextTask();
    });
    expect(loader!.model(70)).not.toBeNull();
    expect(loader!.model(50)).toBeNull();
  });

  it('records the ink picture in the idle load; reading it never records', async () => {
    await renderUi(<Probe reader={fakeReader()} />);
    loader!.configure({ ink: 'ink', light: 'light', spreadHeight: 0, zoom: 1, tajweed: null });
    await act(async () => loader!.prefetch([50]));
    expect(loader!.picture(50, 'ink')).toBeNull();
    expect(recordings()).toBe(0);
    await act(async () => {
      runNextTask();
    });
    expect(recordings()).toBe(1);
    const ink = loader!.picture(50, 'ink');
    expect(ink).not.toBeNull();
    // A row reading the light word before its idle task gets none, and nothing is recorded for it.
    expect(loader!.picture(50, 'light')).toBeNull();
    expect(recordings()).toBe(1);
  });

  it('records the light word of the recited pages in idle, after their ink', async () => {
    await renderUi(<Probe reader={fakeReader()} />);
    loader!.configure({ ink: 'ink', light: 'light', spreadHeight: 0, zoom: 1, tajweed: null });
    const row = jest.fn();
    loader!.subscribe(50, row);
    await act(async () => {
      runNextTask();
    });
    await act(async () => loader!.setLightPages([50]));
    expect(tasks).toHaveLength(1);
    await act(async () => {
      runNextTask();
    });
    expect(loader!.picture(50, 'light')).not.toBeNull();
    expect(row).toHaveBeenCalledTimes(2);
  });

  it('loads a page again when its picture is gone (a theme change), without inflating it again', async () => {
    const reader = fakeReader();
    await renderUi(<Probe reader={reader} />);
    loader!.configure({ ink: 'ink', light: null, spreadHeight: 0, zoom: 1, tajweed: null });
    loader!.subscribe(50, jest.fn());
    await act(async () => {
      runNextTask();
    });
    expect(loader!.picture(50, 'ink')).not.toBeNull();
    loader!.clearPictures();
    loader!.configure({ ink: 'dark-ink', light: null, spreadHeight: 0, zoom: 1, tajweed: null });
    expect(loader!.picture(50, 'dark-ink')).toBeNull();
    // The row, still not drawn, asks again after its paint.
    await act(async () => loader!.want());
    expect(tasks).toHaveLength(1);
    await act(async () => {
      runNextTask();
    });
    expect(loader!.picture(50, 'dark-ink')).not.toBeNull();
    expect(reader.getPage).toHaveBeenCalledTimes(1);
  });

  it('records a page that cannot be read as an error, and retry clears it', async () => {
    const reader = fakeReader([7]);
    await renderUi(<Probe reader={reader} />);
    await act(async () => loader!.prefetch([7]));
    await act(async () => {
      runNextTask();
    });
    expect(loader!.error(7)).toBe(true);
    expect(loader!.model(7)).toBeNull();
    reader.getPage.mockImplementation((page: number) => ({ blob: pageBlob(page), origin: { x: 0, y: 0 } }));
    await act(async () => loader!.retry(7));
    expect(loader!.error(7)).toBe(false);
    expect(loader!.model(7)).not.toBeNull();
  });

  it('shifts the regions and word boxes of a page by the pack origin, so they follow the baked artwork', async () => {
    const reader = {
      getPage: jest.fn(() => ({ blob: tqpBlobFor([0, 4], [0, 0]), origin: { x: -10.5, y: -20.25 } })),
      regionsForPage: () => [{ ayah: 1, labelX: 15, labelY: 25, polygon: 'M 10 20 L 14 20 L 14 22 Z', surah: 1 }],
      wordBoxesForPage: () => [{ ayah: 1, line: 1, position: 1, surah: 1, x0: 10, x1: 14, y0: 20, y1: 22 }],
    } as unknown as SvgMushafPackReader;
    await renderUi(<Probe reader={reader} />);
    expect(loader!.regions(1)[0]!.bounds).toEqual({ x0: 20.5, x1: 24.5, y0: 40.25, y1: 42.25 });
    expect(loader!.wordBoxes(1)).toEqual([{ ayah: 1, line: 1, position: 1, surah: 1, x0: 20.5, x1: 24.5, y0: 40.25, y1: 42.25 }]);
  });

  it('gives the regions and word boxes of a page, read once', async () => {
    const reader = fakeReader();
    const spy = jest.spyOn(reader, 'regionsForPage');
    await renderUi(<Probe reader={reader} />);
    expect(loader!.regions(3)).toHaveLength(1);
    expect(loader!.regions(3)).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/loader/)).toBeTruthy();
  });
});

// A pack with word contours: one word and one title block, the page's origin set (FIXTURE — not artwork).
function contourReader(origin: { x: number; y: number }): SvgMushafPackReader {
  return {
    contourBlocksForPage: () => [{ ayah: 0, count: 1, first: 0, kind: 1, ord: 0, page: 1, surah: 0, x0: 0, x1: 40, y0: 0, y1: 10 }],
    getPage: () => ({ blob: tqpBlobFor([0, 1, 1, 4], [10, 10, 20, 0, 0, 20]), origin }),
    hasWordContours: true,
    regionsForPage: () => [{ ayah: 1, labelX: 1, labelY: 1, polygon: 'M 0 0 L 1 0 L 1 1 Z', surah: 1 }],
    wordBoxesForPage: () => [{ ayah: 1, line: 1, position: 1, surah: 1, x0: 0, x1: 40, y0: 20, y1: 56.3 }],
    wordContoursForPage: () => [{ ayah: 1, count: 1, first: 0, loose: false, position: 1, surah: 1 }],
  } as unknown as SvgMushafPackReader;
}

describe('useMushafPageLoader zoom', () => {
  it('lays a page out at a zoom above 1 and never at 1', async () => {
    await renderUi(<Probe reader={contourReader({ x: 0, y: 0 })} />);
    expect(loader!.layout(1, 1)).toBeNull();
    expect(loader!.layout(1, 2)).not.toBeNull();
    expect(loader!.layout(1, 2)!.unitsWidth).toBeCloseTo(172.5, 6);
  });

  it('shifts a block by the page origin, so it lands where the artwork draws it', async () => {
    await renderUi(<Probe reader={contourReader({ x: -10, y: -20 })} />);
    const layout = loader!.layout(1, 2)!;
    const block = layout.placed.find((item) => !('box' in item.unit) && !('surah' in item.unit))!;
    expect((block.unit as { bounds: unknown }).bounds).toEqual({ x0: 10, x1: 50, y0: 20, y1: 30 });
  });

  it('gives a pack without contour data no layout and no zoomed picture (the page stays at 100%)', async () => {
    await renderUi(<Probe reader={fakeReader()} />);
    expect(loader!.layout(1, 2)).toBeNull();
    expect(loader!.zoomedPicture(1, 2, 'ink')).toBeNull();
  });

  it('draws the zoomed picture of a page in one colour, cached per zoom', async () => {
    await renderUi(<Probe reader={contourReader({ x: 0, y: 0 })} />);
    const first = loader!.zoomedPicture(1, 2, 'ink');
    expect(first).not.toBeNull();
    expect(loader!.zoomedPicture(1, 2, 'ink')).toBe(first);
  });
});

describe('useMushafPageLoader spread', () => {
  it('gives a pack without contour data no spread layout and no spread picture', async () => {
    await renderUi(<Probe reader={fakeReader()} />);
    expect(loader!.spread(3, 700)).toBeNull();
    expect(loader!.spreadPicture(3, 700, 'ink')).toBeNull();
  });

  it('caches a spread page for one height and rebuilds it for another', async () => {
    await renderUi(<Probe reader={contourReader({ x: 0, y: 0 })} />);
    const first = loader!.spread(3, 700)!;
    expect(first.unitsHeight).toBe(700);
    expect(loader!.spread(3, 700)).toBe(first);
    const other = loader!.spread(3, 650)!;
    expect(other).not.toBe(first);
    expect(other.unitsHeight).toBe(650);
    expect(loader!.spread(3, 700)).not.toBe(first);
  });

  it('repaints a recorded spread page without decoding it again', async () => {
    const reader = contourReader({ x: 0, y: 0 });
    const getPage = jest.spyOn(reader, 'getPage');
    await renderUi(<Probe reader={reader} />);
    // Five pages recorded: more than the decoded pages kept, so page 1's decode is gone.
    for (const page of [1, 2, 3, 4, 5]) {
      expect(loader!.spreadPicture(page, 700, 'ink')).not.toBeNull();
    }
    getPage.mockClear();
    expect(loader!.spreadPicture(1, 700, 'ink')).not.toBeNull();
    expect(getPage).not.toHaveBeenCalled();
  });

  it('records a tall page\'s spread picture in the idle load, so its row only reads it', async () => {
    await renderUi(<Probe reader={contourReader({ x: 0, y: 0 })} />);
    loader!.configure({ ink: 'ink', light: null, spreadHeight: 700, zoom: 1, tajweed: null });
    loader!.subscribe(3, jest.fn());
    expect(loader!.picture(3, 'ink')).toBeNull();
    expect(recordings()).toBe(0);
    await act(async () => {
      runNextTask();
    });
    expect(recordings()).toBe(1);
    expect(loader!.picture(3, 'ink')).toBe(loader!.spreadPicture(3, 700, 'ink'));
    expect(recordings()).toBe(1);
  });

  it('records a zoomed page\'s picture in the idle load too', async () => {
    await renderUi(<Probe reader={contourReader({ x: 0, y: 0 })} />);
    loader!.configure({ ink: 'ink', light: null, spreadHeight: 0, zoom: 2, tajweed: null });
    loader!.subscribe(3, jest.fn());
    expect(loader!.picture(3, 'ink')).toBeNull();
    await act(async () => {
      runNextTask();
    });
    expect(loader!.picture(3, 'ink')).toBe(loader!.zoomedPicture(3, 2, 'ink'));
  });

  it('draws the spread picture apart from the zoomed one, cached per height', async () => {
    await renderUi(<Probe reader={contourReader({ x: 0, y: 0 })} />);
    const spread = loader!.spreadPicture(3, 2, 'ink');
    expect(spread).not.toBeNull();
    expect(loader!.spreadPicture(3, 2, 'ink')).toBe(spread);
    expect(loader!.zoomedPicture(3, 2, 'ink')).not.toBe(spread);
  });
});

// A fake tajweed pack: each page's blob is one subpath, and page 50's run takes colour index 2 (FIXTURE, not artwork).
const PALETTE = ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666', '#777777', '#888888'];
const TAJWEED_RUN = { ayah: 1, colour: 2, count: 1, first: 0, position: 1, surah: 1 };

function fakeTajweedReader(options: { failing?: boolean } = {}): SvgMushafTajweedReader & { getPage: jest.Mock } {
  const getPage = jest.fn((page: number) => {
    if (options.failing === true) {
      throw new Error('FIXTURE unreadable colours');
    }
    return { blob: pageBlob(page), origin: { x: 0, y: 0 } };
  });
  return { getPage, runsForPage: () => [TAJWEED_RUN] } as unknown as SvgMushafTajweedReader & { getPage: jest.Mock };
}

describe('useMushafPageLoader: tajweed colours', () => {
  it('records the colour picture right after the ink in the idle load, and reading it never records', async () => {
    await renderUi(<Probe reader={fakeReader()} tajweedReader={fakeTajweedReader()} />);
    await act(async () => loader!.configure({ ink: 'ink', light: null, spreadHeight: 0, zoom: 1, tajweed: PALETTE }));
    expect(loader!.tajweedPicture(50)).toBeNull();

    await act(async () => loader!.prefetch([50]));
    await act(async () => {
      runNextTask();
    });

    expect(loader!.tajweedPicture(50)).not.toBeNull();
    // The ink and the colours: two recordings, the ink first.
    expect(recordings()).toBe(2);
    const finished = skiaCalls.filter((call) => call.op === 'finishRecording').map((call) => call.picture);
    expect(finished[1]).toBe((loader!.tajweedPicture(50) as unknown as { id: number }).id);
    // The colour paints use the palette colour of run's colour index.
    expect(skiaCalls.filter((call) => call.op === 'drawPath').at(-1)!.color).toBe(PALETTE[2]);
    const before = recordings();
    loader!.tajweedPicture(50);
    expect(recordings()).toBe(before);
  });

  it('records no colours when they are off in the view, or when there is no tajweed pack', async () => {
    await renderUi(<Probe reader={fakeReader()} tajweedReader={fakeTajweedReader()} />);
    await act(async () => loader!.configure({ ink: 'ink', light: null, spreadHeight: 0, zoom: 1, tajweed: null }));
    await act(async () => loader!.prefetch([50]));
    await act(async () => {
      runNextTask();
    });
    expect(loader!.model(50)).not.toBeNull();
    expect(loader!.tajweedPicture(50)).toBeNull();
    expect(recordings()).toBe(1);
  });

  it('draws without colours when there is no tajweed pack, even with a palette in the view', async () => {
    await renderUi(<Probe reader={fakeReader()} />);
    await act(async () => loader!.configure({ ink: 'ink', light: null, spreadHeight: 0, zoom: 1, tajweed: PALETTE }));
    await act(async () => loader!.prefetch([50]));
    await act(async () => {
      runNextTask();
    });

    expect(loader!.model(50)).not.toBeNull();
    expect(loader!.tajweedPicture(50)).toBeNull();
    expect(recordings()).toBe(1);
  });

  it('keeps the page drawn without colours when they cannot be read, and does not retry them in idle', async () => {
    const tajweedReader = fakeTajweedReader({ failing: true });
    await renderUi(<Probe reader={fakeReader()} tajweedReader={tajweedReader} />);
    await act(async () => loader!.configure({ ink: 'ink', light: null, spreadHeight: 0, zoom: 1, tajweed: PALETTE }));
    await act(async () => loader!.prefetch([50]));
    await act(async () => {
      runNextTask();
    });

    expect(loader!.model(50)).not.toBeNull();
    expect(loader!.error(50)).toBe(false);
    expect(loader!.tajweedPicture(50)).toBeNull();
    expect(tasks).toHaveLength(0);
    expect(tajweedReader.getPage).toHaveBeenCalledTimes(1);
  });

  it('drops the colour pictures on clearPictures and records them again in the next idle load', async () => {
    await renderUi(<Probe reader={fakeReader()} tajweedReader={fakeTajweedReader()} />);
    await act(async () => loader!.configure({ ink: 'ink', light: null, spreadHeight: 0, zoom: 1, tajweed: PALETTE }));
    await act(async () => loader!.prefetch([50]));
    await act(async () => {
      runNextTask();
    });
    expect(loader!.tajweedPicture(50)).not.toBeNull();

    await act(async () => loader!.clearPictures());

    expect(loader!.tajweedPicture(50)).toBeNull();
    await act(async () => loader!.prefetch([50]));
    await act(async () => {
      runNextTask();
    });
    expect(loader!.tajweedPicture(50)).not.toBeNull();
  });
});

